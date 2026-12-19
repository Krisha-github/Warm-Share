"""Tests for DynamoDB float→Decimal serialization (B1)."""
from decimal import Decimal
from db.serialize import to_dynamo, from_dynamo


def test_float_converted_to_decimal():
    obj = {"latitude": 26.14, "longitude": 91.73, "score": 0.75}
    result = to_dynamo(obj)
    assert isinstance(result["latitude"], Decimal)
    assert isinstance(result["longitude"], Decimal)
    assert isinstance(result["score"], Decimal)


def test_nested_floats():
    obj = {"scores": {"blankets": 0.85, "warm_clothes": 1.0}}
    result = to_dynamo(obj)
    assert isinstance(result["scores"]["blankets"], Decimal)


def test_integers_untouched():
    obj = {"quantity": 50, "count": 0}
    result = to_dynamo(obj)
    # Integers remain integers (json round-trip keeps them as int)
    assert result["quantity"] == 50


def test_from_dynamo_decimal_to_int():
    obj = {"qty": Decimal("50"), "score": Decimal("0.75")}
    result = from_dynamo(obj)
    assert result["qty"] == 50
    assert isinstance(result["qty"], int)
    assert result["score"] == 0.75
    assert isinstance(result["score"], float)


def test_round_trip_idempotent():
    original = {"lat": 26.14, "qty": 50, "name": "test", "nested": {"score": 0.5}}
    dynamo_safe = to_dynamo(original)
    back = from_dynamo(dynamo_safe)
    assert abs(back["lat"] - 26.14) < 1e-10
    assert back["qty"] == 50
    assert back["name"] == "test"
