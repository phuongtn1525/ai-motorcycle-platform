# scripts/seed_db.py
import pandas as pd
import numpy as np
from pymongo import MongoClient
from dotenv import load_dotenv
import os
from datetime import datetime

load_dotenv()

# ── Connect MongoDB ──────────────────────────────────────────
client = MongoClient(os.getenv("MONGODB_URI"))
db = client[os.getenv("MONGODB_DB_NAME")]
collection = db["motorcycles"]

# ── Load CSV ─────────────────────────────────────────────────
df = pd.read_csv("data/raw/motorcycles_raw.csv")
print(f"Loaded {len(df)} motorcycles from CSV")

# ── Tính Derived Features ─────────────────────────────────────
def calculate_derived(row):
    """Tính các chỉ số phân tích từ specs thô."""
    
    # Power-to-weight: HP trên mỗi kg — càng cao càng mạnh
    power_to_weight = round(row["horsepower"] / row["wet_weight_kg"], 4)
    
    # Value score: HP trên mỗi triệu VND — performance per money
    value_score = round(row["horsepower"] / (row["price_vnd"] / 1_000_000), 4)
    
    # Urban score: phù hợp đi thành phố (0-100)
    # Xe nhẹ, yên thấp, engine nhỏ → điểm cao hơn
    weight_score   = max(0, (250 - row["wet_weight_kg"]) / 100)
    seat_score     = max(0, (900 - row["seat_height_mm"]) / 200)
    engine_score   = max(0, (700 - row["engine_cc"])     / 600)
    urban_score    = round(min(100, (weight_score + seat_score + engine_score) / 3 * 100), 1)
    
    # Touring score: phù hợp đi đường dài (0-100)
    # Tank lớn, engine mạnh, xe ổn định (nặng vừa phải) → điểm cao
    tank_score     = min(1, row["fuel_tank_l"] / 25)
    power_score    = min(1, row["horsepower"]  / 150)
    stability      = min(1, row["wet_weight_kg"] / 220)
    touring_score  = round((tank_score + power_score + stability) / 3 * 100, 1)
    
    # Experience level recommendation
    if row["horsepower"] <= 50 and row["wet_weight_kg"] <= 180:
        exp_level = "beginner"
    elif row["horsepower"] <= 100 and row["wet_weight_kg"] <= 210:
        exp_level = "intermediate"
    else:
        exp_level = "experienced"
    
    return {
        "power_to_weight": power_to_weight,
        "value_score":     value_score,
        "urban_score":     urban_score,
        "touring_score":   touring_score,
        "experience_level": exp_level
    }

# ── Build documents ───────────────────────────────────────────
documents = []
for _, row in df.iterrows():
    doc = {
        "brand":     row["brand"],
        "model":     row["model"],
        "full_name": f"{row['brand']} {row['model']}",
        "category":  row["category"],
        "price_vnd": int(row["price_vnd"]),
        "specs": {
            "engine_cc":       row["engine_cc"],
            "cylinders":       int(row["cylinders"]),
            "horsepower":      row["horsepower"],
            "torque_nm":       row["torque_nm"],
            "wet_weight_kg":   row["wet_weight_kg"],
            "seat_height_mm":  row["seat_height_mm"],
            "fuel_tank_l":     row["fuel_tank_l"],
            "abs":             bool(row["abs"]),
        },
        "derived":   calculate_derived(row),
        "embedding": None,  # Sẽ thêm ở Phase 3
        "meta": {
            "source_url":   row["source_url"],
            "last_updated": datetime.utcnow().isoformat(),
            "verified":     False  # False cho đến khi bạn verify thủ công
        }
    }
    documents.append(doc)

# ── Insert vào MongoDB ────────────────────────────────────────
# Xóa collection cũ nếu đang re-seed
collection.drop()
print("Dropped existing collection")

result = collection.insert_many(documents)
print(f"✅ Inserted {len(result.inserted_ids)} motorcycles into MongoDB")

# ── Tạo indexes ───────────────────────────────────────────────
collection.create_index("brand")
collection.create_index("category")
collection.create_index("price_vnd")
collection.create_index([("brand", 1), ("model", 1)], unique=True)
print("✅ Indexes created")

# ── Quick verification ────────────────────────────────────────
print("\n── Sample document ──────────────────────────────────")
import pprint
pprint.pprint(collection.find_one({"model": "CB500X"}))

print(f"\n── Category distribution ────────────────────────────")
pipeline = [{"$group": {"_id": "$category", "count": {"$sum": 1}}}]
for doc in collection.aggregate(pipeline):
    print(f"  {doc['_id']}: {doc['count']} xe")