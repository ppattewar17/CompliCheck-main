from curl_cffi import requests
from bs4 import BeautifulSoup
import urllib.parse

def search_amazon(query):
    url = f"https://www.amazon.in/s?k={urllib.parse.quote(query)}"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
        "Accept-Language": "en-US,en;q=0.9"
    }
    res = requests.get(url, headers=headers, impersonate="chrome", timeout=15)
    soup = BeautifulSoup(res.text, 'html.parser')
    results = []
    for a in soup.find_all('a', class_='a-link-normal s-no-outline', href=True):
        if '/dp/' in a['href']:
            results.append("https://www.amazon.in" + a['href'])
    return results

print("Amazon Results:", search_amazon("Daawat Rice"))
