import pprint
from curl_cffi import requests
from bs4 import BeautifulSoup
import urllib.parse

def search_ddg_html(query):
    url = "https://html.duckduckgo.com/html/"
    data = {'q': query}
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"}
    res = requests.post(url, data=data, headers=headers, impersonate="chrome")
    soup = BeautifulSoup(res.text, 'html.parser')
    results = []
    for a in soup.find_all('a', class_='result__url'):
        href = a.get('href')
        if href and 'uddg=' in href:
            actual_url = urllib.parse.unquote(href.split('uddg=')[1].split('&')[0])
            results.append(actual_url)
    return results

print(search_ddg_html("Daawat Rice site:amazon.in"))
