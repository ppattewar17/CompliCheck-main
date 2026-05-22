from backend.services.scraper import scrape_product_url
import re
from curl_cffi import requests

res = scrape_product_url("https://www.flipkart.com/fresco-leaf-juicy-peach-ice-tea-60-grams-green-tea-pouch/p/itmc512f46a2a613")
print("Image_url:", res.get("image_url"))
print("Gallery:", res.get("gallery"))

# Let's see what flipkart actually returns in text!
resp = requests.get("https://www.flipkart.com/fresco-leaf-juicy-peach-ice-tea-60-grams-green-tea-pouch/p/itmc512f46a2a613", impersonate="chrome")
matches = re.findall(r'http[A-Za-z0-9:/._-]+\.(?:jpeg|jpg|png|webp)', resp.text)
print("Any images?", len(matches), list(set(matches))[:3] if matches else [])
