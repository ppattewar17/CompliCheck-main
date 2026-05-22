import os
from dotenv import load_dotenv
from groq import Groq

load_dotenv()
try:
    client = Groq(api_key=os.getenv("GROQ_API_KEY"))
    models = client.models.list().data
    print("Available Llama models:")
    for m in models:
        if 'llama' in m.id.lower() or 'vision' in m.id.lower():
            print(m.id)
except Exception as e:
    print(f"Error: {e}")
