from curl_cffi import requests
import re
from bs4 import BeautifulSoup

url = "https://www.amazon.in/dp/B09R82ZR1H"
response = requests.get(url, impersonate="chrome")
soup = BeautifulSoup(response.text, 'html.parser')

mrp_matches = re.findall(r'M\.R\.P\.:?\s*[^\s<]+', response.text)
print("Regex MRP matches:", mrp_matches)

mrp_elem = soup.find('span', {'class': 'a-text-price'})
if mrp_elem:
    print("Span MRP:", mrp_elem.get_text(strip=True))
    
price_elem = soup.find('span', {'class': 'a-price-whole'})
if price_elem:
    print("Whole Price:", price_elem.get_text(strip=True))

body = soup.find('body')
visible_text = body.get_text(separator=' ', strip=True)[:3000] if body else ''
print("Is M.R.P in first 3000 chars?", 'M.R.P' in visible_text)
