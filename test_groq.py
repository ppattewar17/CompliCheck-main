# test_groq.py
import os
from dotenv import load_dotenv
load_dotenv()
from groq import Groq

api_key = os.getenv("GROQ_API_KEY")
print(f"Key loaded: {repr(api_key)}")  # Check if key is loading

if not api_key:
    print("❌ GROQ_API_KEY is None - .env not loading correctly!")
else:
    try:
        client = Groq(api_key=api_key)
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": "Say hello"}]
        )
        print("✅ Success:", response.choices[0].message.content)
    except Exception as e:
        print(f"❌ Error: {e}")