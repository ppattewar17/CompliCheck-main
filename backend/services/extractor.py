import os
import json
import asyncio
import urllib.request
import cv2
import numpy as np
from PIL import Image
from typing import Union, List, Dict, Any, Optional, Tuple
from dataclasses import dataclass

# Third-party imports
from paddleocr import PaddleOCR
from groq import Groq
from google.cloud import vision
from playwright.async_api import async_playwright

class ExtractionError(Exception):
    """Custom exception for extraction pipeline errors."""
    def __init__(self, stage: str, message: str, raw_error: Optional[Exception] = None):
        self.stage = stage
        self.message = message
        self.raw_error = raw_error
        super().__init__(f"[{stage}] {message}: {str(raw_error) if raw_error else ''}")

@dataclass
class ExtractionResult:
    extracted_fields: Dict[str, Any]
    raw_ocr_text: str
    avg_confidence: float
    fallback_used: bool
    source_type: str
    pipeline_log: List[str]

# --- Stage 1: OpenCV pre-processing ---
def _sync_preprocess_image(input_data: Union[str, bytes]) -> Tuple[np.ndarray, Image.Image]:
    try:
        if isinstance(input_data, str):
            if not os.path.exists(input_data):
                raise FileNotFoundError(f"Image not found at {input_data}")
            image = cv2.imread(input_data)
        else:
            nparr = np.frombuffer(input_data, np.uint8)
            image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if image is None:
            raise ValueError("Failed to decode image.")

        # Convert to grayscale
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        
        # Apply fastNlMeansDenoising
        denoised = cv2.fastNlMeansDenoising(gray, None, 10, 7, 21)
        
        # Apply Otsu binarization
        _, binarized = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        
        # Deskew using image moments
        coords = np.column_stack(np.where(binarized > 0))
        angle = cv2.minAreaRect(coords)[-1]
        
        # Adjust angle to be within -45 to 45
        if angle < -45:
            angle = -(90 + angle)
        else:
            angle = -angle
            
        if abs(angle) > 0.5:
            (h, w) = binarized.shape[:2]
            center = (w // 2, h // 2)
            M = cv2.getRotationMatrix2D(center, angle, 1.0)
            binarized = cv2.warpAffine(binarized, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            
        pil_img = Image.fromarray(binarized)
        return binarized, pil_img
    except Exception as e:
        raise ExtractionError("Stage 1 - Preprocessing", "Failed to preprocess image", e)

async def preprocess_image(input_data: Union[str, bytes]) -> Tuple[np.ndarray, Image.Image]:
    return await asyncio.to_thread(_sync_preprocess_image, input_data)


# --- Stage 2: PaddleOCR extraction ---
_ocr_en = None
_ocr_hi = None

def _get_ocr(lang: str) -> PaddleOCR:
    global _ocr_en, _ocr_hi
    if lang == 'en':
        if _ocr_en is None:
            _ocr_en = PaddleOCR(use_angle_cls=True, lang='en', show_log=False)
        return _ocr_en
    elif lang == 'hi':
        if _ocr_hi is None:
            _ocr_hi = PaddleOCR(use_angle_cls=True, lang='hi', show_log=False)
        return _ocr_hi
    raise ValueError(f"Unsupported OCR language: {lang}")

def _sync_extract_text_paddleocr(image: np.ndarray) -> Dict[str, Any]:
    try:
        ocr_en = _get_ocr('en')
        result_en = ocr_en.ocr(image, cls=True)
        
        def _parse_res(res):
            words = []
            if res and res[0]:
                for line in res[0]:
                    bbox = line[0]
                    text = line[1][0]
                    conf = line[1][1]
                    words.append({"text": text, "confidence": conf, "bbox": bbox})
            return words

        words_en = _parse_res(result_en)
        avg_conf_en = sum(w["confidence"] for w in words_en) / len(words_en) if words_en else 0.0

        hindi_detected = False
        final_words = words_en
        
        if avg_conf_en < 0.75:
            ocr_hi = _get_ocr('hi')
            result_hi = ocr_hi.ocr(image, cls=True)
            words_hi = _parse_res(result_hi)
            
            avg_conf_hi = sum(w["confidence"] for w in words_hi) / len(words_hi) if words_hi else 0.0
            if avg_conf_hi > avg_conf_en:
                hindi_detected = True
                
            # Merge and deduplicate
            seen_texts = set()
            combined_words = []
            
            # Prefer higher confidence words first
            for w in sorted(words_en + words_hi, key=lambda x: x["confidence"], reverse=True):
                if w["text"] not in seen_texts:
                    seen_texts.add(w["text"])
                    combined_words.append(w)
            
            # Sort approximately by reading order (y first, then x)
            combined_words.sort(key=lambda x: (x["bbox"][0][1], x["bbox"][0][0]))
            final_words = combined_words
            
        avg_confidence = sum(w["confidence"] for w in final_words) / len(final_words) if final_words else 0.0
        raw_text = " ".join(w["text"] for w in final_words)
        
        return {
            "raw_text": raw_text,
            "words": final_words,
            "avg_confidence": avg_confidence,
            "hindi_detected": hindi_detected
        }
    except Exception as e:
        raise ExtractionError("Stage 2 - PaddleOCR", "Failed to extract text", e)

async def extract_text_paddleocr(image: np.ndarray) -> Dict[str, Any]:
    return await asyncio.to_thread(_sync_extract_text_paddleocr, image)


# --- Stage 3: Groq LLM field extraction ---
def _sync_extract_fields_llm(raw_text: str, category_hint: Optional[str], avg_confidence: float, source_type: str) -> Dict[str, Any]:
    try:
        api_key = os.environ.get("GROQ_API_KEY")
        if not api_key:
            raise ValueError("GROQ_API_KEY environment variable is not set")
            
        client = Groq(api_key=api_key)
        
        system_prompt = """You are a compliance data extraction engine for Indian packaged products.
You receive raw OCR text scraped from a product label or e-commerce listing.
Your only job is to extract structured fields and return valid JSON.

Rules:
- Return ONLY a JSON object. No explanation, no markdown, no preamble.
- If a field is not found in the text, set its value to null.
- Never invent or guess values. Only extract what is explicitly present.
- For numeric fields (mrp, net_quantity_value), return numbers not strings.
- FSSAI license numbers are 14-digit numbers. Reject anything shorter.
- Expiry dates: normalise to DD/MM/YYYY format regardless of how written.
- If multiple MRP values appear, return the highest as mrp
  and set mrp_conflict: true."""

        user_prompt = f"""
Text: {raw_text}
Category: {category_hint or 'Unknown'}
OCR Confidence: {avg_confidence}
Source Type: {source_type}
"""

        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": system_prompt.strip()},
                {"role": "user", "content": user_prompt.strip()}
            ],
            temperature=0.0
        )
        
        content = response.choices[0].message.content.strip()
        
        # Strip potential markdown formatting from LLM output
        if content.startswith("```json"):
            content = content[7:-3]
        elif content.startswith("```"):
            content = content[3:-3]
            
        return json.loads(content.strip())
    except json.JSONDecodeError as e:
        raise ExtractionError("Stage 3 - LLM", "Failed to parse LLM JSON output", e)
    except Exception as e:
        raise ExtractionError("Stage 3 - LLM", "LLM API call failed", e)

async def extract_fields_llm(raw_text: str, category_hint: Optional[str], avg_confidence: float, source_type: str) -> Dict[str, Any]:
    return await asyncio.to_thread(_sync_extract_fields_llm, raw_text, category_hint, avg_confidence, source_type)


# --- Stage 4: Confidence fallback ---
def _sync_fallback_google_vision(image_bytes: bytes) -> Dict[str, Any]:
    try:
        if not os.environ.get("GOOGLE_APPLICATION_CREDENTIALS") and not os.environ.get("GOOGLE_VISION_API_KEY"):
            import logging
            logging.warning("Google Vision API key/credentials not set. Skipping fallback.")
            return {"raw_text": "", "words": [], "avg_confidence": 0.0}

        client = vision.ImageAnnotatorClient()
        image = vision.Image(content=image_bytes)
        
        response = client.document_text_detection(image=image)
        if response.error.message:
            raise Exception(response.error.message)
            
        full_text = response.full_text_annotation.text if response.full_text_annotation else ""
        
        return {
            "raw_text": full_text,
            "words": [], # Skipping detailed word geometry for fallback
            "avg_confidence": 0.95 # Assumed high confidence for Vision API text
        }
    except Exception as e:
        raise ExtractionError("Stage 4 - Google Vision Fallback", "Failed to run Vision API fallback", e)

async def fallback_google_vision(image_bytes: bytes) -> Dict[str, Any]:
    return await asyncio.to_thread(_sync_fallback_google_vision, image_bytes)


# --- Stage 5: URL scraping ---
async def scrape_url_playwright(url: str) -> Dict[str, Any]:
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            page = await browser.new_page(
                user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            )
            await page.goto(url, wait_until="networkidle")
            
            url_lower = url.lower()
            if "amazon" in url_lower:
                try:
                    await page.wait_for_selector('#productTitle', timeout=5000)
                except:
                    pass
            elif "flipkart" in url_lower:
                try:
                    await page.wait_for_selector('.B_NuCI', timeout=5000)
                except:
                    pass

            title = await page.title()
            description = await page.evaluate('''() => {
                const meta = document.querySelector("meta[name='description']");
                return meta ? meta.content : "";
            }''')
            body_text = await page.evaluate('() => document.body.innerText')
            
            images = await page.evaluate('''() => {
                const imgs = Array.from(document.querySelectorAll('img'));
                return imgs
                    .filter(img => img.naturalWidth > 300 || img.width > 300)
                    .map(img => img.src)
                    .filter(src => src && src.startsWith('http'));
            }''')

            await browser.close()
            
            # Dedup URLs while preserving order
            seen_urls = set()
            unique_images = []
            for img in images:
                if img not in seen_urls:
                    seen_urls.add(img)
                    unique_images.append(img)
            
            return {
                "title": title,
                "description": description,
                "body_text": body_text,
                "image_urls": unique_images,
                "source_domain": url.split("/")[2] if "//" in url else ""
            }
    except Exception as e:
        raise ExtractionError("Stage 5 - URL Scrape", "Failed to scrape URL with Playwright", e)


# --- Helper for downloading images ---
def _download_image_sync(url: str) -> Optional[bytes]:
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=10) as response:
            return response.read()
    except Exception:
        return None

async def _download_image(url: str) -> Optional[bytes]:
    return await asyncio.to_thread(_download_image_sync, url)


# --- Orchestrator ---
async def run_extraction_pipeline(input_data: Union[str, bytes], category_hint: Optional[str] = None) -> ExtractionResult:
    pipeline_log = []
    
    source_type = "url" if isinstance(input_data, str) and input_data.startswith("http") else "image"
    extracted_fields = {}
    raw_ocr_text = ""
    avg_confidence = 0.0
    fallback_used = False
    
    if source_type == "url":
        pipeline_log.append("Started Stage 5: URL Scraping")
        scrape_data = await scrape_url_playwright(input_data)
        
        raw_ocr_text = scrape_data["body_text"]
        avg_confidence = 1.0  # HTML text is deterministic
        
        pipeline_log.append("Started Stage 3: LLM Field Extraction (HTML body)")
        extracted_fields = await extract_fields_llm(
            raw_text=raw_ocr_text, 
            category_hint=category_hint, 
            avg_confidence=avg_confidence, 
            source_type="url_scrape"
        )
        
        # Process gallery images
        gallery_images = scrape_data["image_urls"][:3]
        if gallery_images:
            pipeline_log.append(f"Processing {len(gallery_images)} gallery images")
            
            async def _process_gallery_image(img_url: str) -> Dict[str, Any]:
                try:
                    img_bytes = await _download_image(img_url)
                    if not img_bytes:
                        return {}
                        
                    preproc_img, _ = await preprocess_image(img_bytes)
                    ocr_data = await extract_text_paddleocr(preproc_img)
                    
                    if ocr_data["avg_confidence"] < 0.60:
                        fb_data = await fallback_google_vision(img_bytes)
                        if fb_data["raw_text"]:
                            ocr_data["raw_text"] = fb_data["raw_text"]
                            ocr_data["avg_confidence"] = fb_data["avg_confidence"]
                            
                    fields = await extract_fields_llm(
                        raw_text=ocr_data["raw_text"],
                        category_hint=category_hint,
                        avg_confidence=ocr_data["avg_confidence"],
                        source_type="image"
                    )
                    return fields
                except Exception:
                    return {}

            image_tasks = [_process_gallery_image(url) for url in gallery_images]
            image_results = await asyncio.gather(*image_tasks)
            
            # Merge image fields into text fields (preferring image fields)
            for img_fields in image_results:
                for k, v in img_fields.items():
                    if v is not None and v != "" and v != []:
                        # Only overwrite if current is null, empty string, or we specifically want image precedence
                        if extracted_fields.get(k) in [None, "", []]:
                            extracted_fields[k] = v
                        else:
                            # Both have values, giving precedence to image extracted value per rules
                            extracted_fields[k] = v
                            
    else:
        if isinstance(input_data, str):
            if not os.path.exists(input_data):
                raise ValueError(f"File path does not exist: {input_data}")
            with open(input_data, "rb") as f:
                image_bytes = f.read()
        else:
            image_bytes = input_data
            
        pipeline_log.append("Started Stage 1: OpenCV Pre-processing")
        preproc_img, _ = await preprocess_image(image_bytes)
        
        pipeline_log.append("Started Stage 2: PaddleOCR Extraction")
        ocr_data = await extract_text_paddleocr(preproc_img)
        raw_ocr_text = ocr_data["raw_text"]
        avg_confidence = ocr_data["avg_confidence"]
        
        if avg_confidence < 0.60:
            pipeline_log.append("Started Stage 4: Confidence Fallback (Google Vision)")
            fallback_used = True
            fb_data = await fallback_google_vision(image_bytes)
            if fb_data["raw_text"]:
                raw_ocr_text = fb_data["raw_text"]
                avg_confidence = fb_data["avg_confidence"]
                
        pipeline_log.append("Started Stage 3: LLM Field Extraction")
        extracted_fields = await extract_fields_llm(
            raw_text=raw_ocr_text, 
            category_hint=category_hint, 
            avg_confidence=avg_confidence, 
            source_type="image"
        )
        
    return ExtractionResult(
        extracted_fields=extracted_fields,
        raw_ocr_text=raw_ocr_text,
        avg_confidence=avg_confidence,
        fallback_used=fallback_used,
        source_type=source_type,
        pipeline_log=pipeline_log
    )
