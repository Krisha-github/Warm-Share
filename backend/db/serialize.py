"""
Helpers for DynamoDB serialization.

DynamoDB boto3 rejects Python float; convert to Decimal using the
json round-trip which preserves the exact decimal representation.
"""
import json
from decimal import Decimal


def to_dynamo(obj):
    """Recursively convert floats → Decimal for safe DynamoDB storage."""
    return json.loads(json.dumps(obj), parse_float=Decimal)


def from_dynamo(obj):
    """Recursively convert Decimal → int or float for JSON serialization."""
    if isinstance(obj, dict):
        return {k: from_dynamo(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [from_dynamo(v) for v in obj]
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    return obj
