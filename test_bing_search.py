from curl_cffi import requests
from bs4 import BeautifulSoup

def search_bing(query):
    url = f"https://www.bing.com/search?q={query.replace(' ', '+')}"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5"
    }
    # using requests
    res = requests.get(url, headers=headers, impersonate="chrome", timeout=15)
    soup = BeautifulSoup(res.text, 'html.parser')
    results = []
    for h2 in soup.find_all('h2'):
        a = h2.find('a')
        if a and a.get('href') and 'http' in a.get('href'):
            results.append(a.get('href'))
    return results

print("Bing:", search_bing("Daawat Rice site:amazon.in"))
