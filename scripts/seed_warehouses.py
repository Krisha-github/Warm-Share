"""
Seed the Warehouses table with 4 Northeast India collection points.

Run once after creating the DynamoDB table:
  python scripts/seed_warehouses.py

Requires AWS credentials and the WAREHOUSES_TABLE env var (defaults to
"Warehouses"). Sets VITE_USE_MOCK=false in real mode — this script is for
the live backend only.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

import boto3
from decimal import Decimal
from db.serialize import to_dynamo

dynamodb = boto3.resource("dynamodb", region_name=os.environ.get("AWS_REGION", "ap-south-1"))
table = dynamodb.Table(os.environ.get("WAREHOUSES_TABLE", "Warehouses"))

WAREHOUSES = [
    {
        "warehouse_id": "WH-GUWAHATI",
        "name": "Guwahati Collection Centre",
        "latitude": 26.1445,
        "longitude": 91.7362,
        "h3_cell": "",  # populated on first real use
        "location_version": 1,
        "active": True,
        "accepted_resources": ["blankets", "warm_clothes", "tarpaulin_sheets"],
        "inventory": {
            "blankets":        {"physical_stock": 0, "reserved": 0},
            "warm_clothes":    {"physical_stock": 0, "reserved": 0},
            "tarpaulin_sheets":{"physical_stock": 0, "reserved": 0},
        },
    },
    {
        "warehouse_id": "WH-TEZPUR",
        "name": "Tezpur Distribution Hub",
        "latitude": 26.6333,
        "longitude": 92.8000,
        "h3_cell": "",
        "location_version": 1,
        "active": True,
        "accepted_resources": ["blankets", "warm_clothes", "tarpaulin_sheets"],
        "inventory": {
            "blankets":        {"physical_stock": 0, "reserved": 0},
            "warm_clothes":    {"physical_stock": 0, "reserved": 0},
            "tarpaulin_sheets":{"physical_stock": 0, "reserved": 0},
        },
    },
    {
        "warehouse_id": "WH-SILCHAR",
        "name": "Silchar Relief Store",
        "latitude": 24.8333,
        "longitude": 92.7789,
        "h3_cell": "",
        "location_version": 1,
        "active": True,
        "accepted_resources": ["blankets", "warm_clothes", "tarpaulin_sheets"],
        "inventory": {
            "blankets":        {"physical_stock": 0, "reserved": 0},
            "warm_clothes":    {"physical_stock": 0, "reserved": 0},
            "tarpaulin_sheets":{"physical_stock": 0, "reserved": 0},
        },
    },
    {
        "warehouse_id": "WH-JORHAT",
        "name": "Jorhat Upper Assam Point",
        "latitude": 26.7465,
        "longitude": 94.2026,
        "h3_cell": "",
        "location_version": 1,
        "active": True,
        "accepted_resources": ["blankets", "warm_clothes", "tarpaulin_sheets"],
        "inventory": {
            "blankets":        {"physical_stock": 0, "reserved": 0},
            "warm_clothes":    {"physical_stock": 0, "reserved": 0},
            "tarpaulin_sheets":{"physical_stock": 0, "reserved": 0},
        },
    },
]

if __name__ == "__main__":
    for wh in WAREHOUSES:
        table.put_item(Item=to_dynamo(wh))
        print(f"  Seeded {wh['warehouse_id']} — {wh['name']}")
    print("Done.")
