from curl_cffi import requests
import re

def test_flipkart():
    url = "https://www.flipkart.com/fresco-leaf-juicy-peach-ice-tea-60-grams-green-tea-pouch/p/itmc512f46a2a613"
    try:
        response = requests.get(url, impersonate="chrome", timeout=15)
        matches = re.findall(r'http\S+flixcart\.com\S+?\.jpeg', response.text)
        urls = list(set([m for m in matches]))
        print(f"Found {len(urls)} flipkart image urls. Here are some:")
        for u in urls[:10]:
            print(u)
    except Exception as e:
        print("Error:", e)

test_flipkart()
