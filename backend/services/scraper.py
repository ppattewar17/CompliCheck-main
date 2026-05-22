from curl_cffi import requests
from bs4 import BeautifulSoup
import re

def scrape_product_url(url: str) -> dict:
    try:
        response = requests.get(url, impersonate="chrome", timeout=20)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, 'html.parser')
        
        # very generic scraping
        title = soup.find('title').text if soup.find('title') else ''
        if not title:
            h1 = soup.find('h1')
            title = h1.text if h1 else 'Unknown Product'
            
        description_meta = soup.find('meta', {'name': 'description'})
        description = description_meta['content'] if description_meta else ''
        
        # get some basic visible text to pass to LLM
        body = soup.find('body')
        visible_text = body.get_text(separator=' ', strip=True)[:3000] if body else ''
        
        # Explicitly hunt for pricing outside the truncation boundary
        pricing_text = ""
        mrp_matches = re.findall(r'M\.R\.P\.:?\s*(?:₹|Rs\.?)?\s*[\d,]+(?:\.\d+)?', response.text)
        if mrp_matches:
            pricing_text += f"\n[CRITICAL PRICING INFO]: {mrp_matches[0]}"
        
        full_text = f"Title: {title}\nDescription Component: {description}{pricing_text}\nBody: {visible_text}"
        
        # image url extraction (try og:image)
        image_meta = soup.find('meta', property='og:image')
        image_url = image_meta['content'] if image_meta else ''
        
        # Amazon fallback
        if not image_url or 'amazon' in url.lower():
            amazon_img = soup.find('img', {'id': 'landingImage'}) or soup.find('img', {'data-old-hires': True})
            if amazon_img:
                image_url = amazon_img.get('src') or amazon_img.get('data-old-hires', '')
                
        # Generic fallback
        if not image_url:
            for img in soup.find_all('img'):
                src = img.get('src', '')
                if 'http' in src and ('1000' in src or '500' in src or 'large' in src.lower()):
                    image_url = src
                    break
        # Parse High-Res gallery block (Amazon specific string match)
        matches = re.findall(r'"hiRes":"(https://m\.media-amazon\.com/images/I/[^"]+\.jpg)"', response.text)
        gallery_images = list(dict.fromkeys(matches))

        # Generic gallery extraction for Flipkart & others
        if len(gallery_images) < 2:
            for img in soup.find_all('img'):
                src = img.get('src', '')
                if 'http' in src and ('1000' in src or '500' in src or 'image/' in src or '416' in src or '832' in src):
                    if src.startswith("http"):
                        if 'rukminim' in src:
                            src = re.sub(r'/(image|g|p)/\d+/\d+/', '/image/832/832/', src)
                        gallery_images.append(src)
            
            # If still missing, check raw JSON/text for CDN links (Flipkart fix)
            if len(gallery_images) < 2:
                raw_urls = re.findall(r'https?://(?:rukminim|m\.media-amazon)[^\s<>"\'=]+\.(?:jpeg|jpg|png|webp)', response.text)
                for src in raw_urls:
                    if 'rukminim' in src:
                        src = re.sub(r'/(image|g|p)/\d+/\d+/', '/image/832/832/', src)
                    gallery_images.append(src)
                    
            gallery_images = list(dict.fromkeys(gallery_images))[:10] # Deduplicate and cap to 10

        # Also ensure we add main image_url to gallery if empty
        if not gallery_images and image_url:
            gallery_images.append(image_url)

        return {
            "name": title.strip(),
            "description": full_text,
            "image_url": image_url,
            "gallery": gallery_images
        }
    except Exception as e:
        return {"error": str(e)}
