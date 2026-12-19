"""Tests for the validation module."""
import pytest
from validation import validate_donation, validate_request

VALID_DONATION = {
    "name": "Rahul Sharma",
    "phone": "9876543210",
    "address": {
        "street": "12 MG Road",
        "locality": "Paltan Bazaar",
        "city": "Guwahati",
        "district": "Kamrup",
        "state": "Assam",
        "pincode": "781001",
    },
    "items": {"blankets": 10, "warm_clothes": 0, "tarpaulin_sheets": 0},
    "collection_mode": "DROP_OFF",
}


def test_valid_donation_passes():
    result = validate_donation(VALID_DONATION)
    assert result["name"] == "Rahul Sharma"
    assert result["phone"] == "9876543210"
    assert result["items"]["blankets"] == 10


def test_phone_with_plus91():
    d = {**VALID_DONATION, "phone": "+919876543210"}
    result = validate_donation(d)
    assert result["phone"] == "9876543210"


def test_phone_invalid():
    d = {**VALID_DONATION, "phone": "12345"}
    with pytest.raises(ValueError) as exc:
        validate_donation(d)
    assert "phone" in str(exc.value)


def test_all_items_zero():
    d = {**VALID_DONATION, "items": {"blankets": 0, "warm_clothes": 0, "tarpaulin_sheets": 0}}
    with pytest.raises(ValueError) as exc:
        validate_donation(d)
    assert "items" in str(exc.value)


def test_unknown_field_rejected():
    d = {**VALID_DONATION, "hacker_field": "bad"}
    with pytest.raises(ValueError) as exc:
        validate_donation(d)
    assert "_unknown_fields" in str(exc.value)


def test_name_too_short():
    d = {**VALID_DONATION, "name": "A"}
    with pytest.raises(ValueError):
        validate_donation(d)


def test_valid_request():
    body = {
        "items": {
            "blankets": {"requested_quantity": 100, "current_stock": 10},
            "warm_clothes": {"requested_quantity": 0, "current_stock": 0},
            "tarpaulin_sheets": {"requested_quantity": 0, "current_stock": 0},
        },
        "people_affected": 200,
    }
    result = validate_request(body)
    assert result["items"]["blankets"]["requested_quantity"] == 100


def test_request_all_zero():
    body = {
        "items": {
            "blankets": {"requested_quantity": 0, "current_stock": 0},
            "warm_clothes": {"requested_quantity": 0, "current_stock": 0},
            "tarpaulin_sheets": {"requested_quantity": 0, "current_stock": 0},
        }
    }
    with pytest.raises(ValueError):
        validate_request(body)


def test_negative_quantity_rejected():
    d = {**VALID_DONATION, "items": {"blankets": -5, "warm_clothes": 0, "tarpaulin_sheets": 0}}
    with pytest.raises(ValueError):
        validate_donation(d)
