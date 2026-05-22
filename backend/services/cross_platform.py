from duckduckgo_search import DDGS
from .scraper import scrape_product_url
from .llm import extract_product_data_from_text
from urllib.parse import urlparse
import logging

def check_external_platforms(product_name: str, base_mrp: str):
    if not product_name or product_name == 'Unknown Product' or product_name == 'Uploaded Product':
        return []
        
    inconsistencies = []
    competitor_sites = []
    
    try:
        # Search for the product specifically on prominent e-commerce domains
        results = DDGS().text(f"{product_name} site:amazon.in OR site:flipkart.com", max_results=2)
        urls = [r.get("href") for r in results if r.get("href")]
        
        for url in urls:
            domain = urlparse(url).netloc
            competitor_sites.append(domain)
            
            # Scrape the competitor
            scraped = scrape_product_url(url)
            if "error" in scraped:
                continue
                
            # Extract basic data
            description = scraped.get("description", "")
            if len(description) < 10:
                continue
            
            extracted = extract_product_data_from_text(description)
            comp_mrp = extracted.get("mrp")
            
            # Clean MRP strings (e.g. ₹1000, 1000.00 to float for robust comparison if possible, or simple strip)
            def clean_mrp(val):
                if not val: return None
                return ''.join(c for c in val if c.isdigit() or c == '.')
                
            clean_base = clean_mrp(base_mrp)
            clean_comp = clean_mrp(comp_mrp)
            
            if clean_base and clean_comp and clean_base != clean_comp:
                inconsistencies.append({
                    "rule": "Cross-Platform Inconsistency",
                    "description": f"Found MRP ₹{clean_comp} on {domain} whereas this listing claims MRP ₹{clean_base}. (Compared against sites: {', '.join(set([domain]))})"
                })
                
        # If we have inconsistencies, update their description to include ALL sites scanned.
        if inconsistencies:
            unique_sites = ", ".join(set(competitor_sites))
            for inc in inconsistencies:
                inc["description"] = inc["description"].split("(Compared")[0] + f" (Compared against sites: {unique_sites})"
                
    except Exception as e:
        logging.error(f"Error checking cross platforms: {e}")
        
    return inconsistencies
