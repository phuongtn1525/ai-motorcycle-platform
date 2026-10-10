# scripts/test_mongodb.py
from pymongo import MongoClient
from dotenv import load_dotenv
import os

load_dotenv()
client = MongoClient(os.getenv("MONGODB_URI"))
db = client[os.getenv("MONGODB_DB_NAME")]

# Test ping
db.command("ping")
print("✅ MongoDB connected!")
print("Collections:", db.list_collection_names())