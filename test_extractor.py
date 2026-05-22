import asyncio
import os
import sys

# Add the project root to sys.path so we can import the backend module
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from backend.services.extractor import run_extraction_pipeline, ExtractionError

async def test_url():
    # Example Amazon or Flipkart URL (Feel free to change this to a real product URL)
    url = "https://www.amazon.in/dp/B08L5WHWSM" 
    
    print(f"\n🚀 Testing URL extraction for: {url}")
    print("This might take a minute as it launches a headless browser and processes images...\n")
    
    try:
        result = await run_extraction_pipeline(url, category_hint="Packaged Food")
        
        print("\n✅ Extraction Successful!")
        print("-" * 50)
        print("Pipeline Log:")
        for log in result.pipeline_log:
            print(f"  - {log}")
            
        print("\nSource Type:", result.source_type)
        print("OCR Confidence:", result.avg_confidence)
        print("Vision Fallback Used:", result.fallback_used)
        
        print("-" * 50)
        print("Extracted Fields:")
        import json
        print(json.dumps(result.extracted_fields, indent=2))
        
    except ExtractionError as e:
        print(f"\n❌ Pipeline Error at Stage: {e.stage}")
        print(f"Message: {e.message}")
        if e.raw_error:
            print(f"Raw error: {e.raw_error}")
    except Exception as e:
        print(f"\n❌ Unexpected Error: {e}")

if __name__ == "__main__":
    if "GROQ_API_KEY" not in os.environ:
        print("⚠️ WARNING: GROQ_API_KEY environment variable is not set!")
        print("Please set it in your terminal before running this script.")
        print("Example: set GROQ_API_KEY=your_key_here\n")
    
    asyncio.run(test_url())
