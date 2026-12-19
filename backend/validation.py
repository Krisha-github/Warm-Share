"""
Input validation for all POST/PATCH endpoints.

Raises ValueError with a dict of field-level messages on failure.
"""
import re

RESOURCES = ("blankets", "warm_clothes", "tarpaulin_sheets")
COLLECTION_MODES = ("DROP_OFF", "PICKUP")

_PHONE_RE = re.compile(r"^[6-9]\d{9}$")
_CTRL_RE = re.compile(r"[\x00-\x1f\x7f<>]")

MAX_QTY = 100_000
MAX_NAME = 80
MAX_ADDR_FIELD = 120


def _strip_dangerous(value: str) -> str:
    return _CTRL_RE.sub("", value).strip()


def _validate_phone(raw: str) -> str:
    """Strip spaces/+91 prefix and validate Indian mobile number format."""
    cleaned = raw.strip().replace(" ", "")
    if cleaned.startswith("+91"):
        cleaned = cleaned[3:]
    elif cleaned.startswith("91") and len(cleaned) == 12:
        cleaned = cleaned[2:]
    if not _PHONE_RE.match(cleaned):
        raise ValueError("phone must be a 10-digit Indian mobile number starting with 6-9")
    return cleaned


def _validate_qty(value, field: str) -> int:
    try:
        v = int(value)
    except (TypeError, ValueError):
        raise ValueError(f"{field} must be an integer")
    if not (0 <= v <= MAX_QTY):
        raise ValueError(f"{field} must be between 0 and {MAX_QTY}")
    return v


def validate_donation(body: dict) -> dict:
    """Validate POST /donations body.  Returns cleaned data or raises ValueError."""
    errors = {}

    if not isinstance(body, dict):
        raise ValueError("Request body must be a JSON object")

    allowed_keys = {"name", "phone", "address", "items", "collection_mode"}
    unknown = set(body) - allowed_keys
    if unknown:
        errors["_unknown_fields"] = f"Unexpected fields: {', '.join(sorted(unknown))}"

    # name
    name = _strip_dangerous(str(body.get("name", "")))
    if not (2 <= len(name) <= MAX_NAME):
        errors["name"] = f"name must be 2–{MAX_NAME} characters"

    # phone
    try:
        phone = _validate_phone(str(body.get("phone", "")))
    except ValueError as exc:
        errors["phone"] = str(exc)
        phone = ""

    # address
    address = body.get("address", {})
    if not isinstance(address, dict):
        errors["address"] = "address must be an object"
        address = {}
    else:
        address_errors = {}
        for field in ("street", "locality", "city", "district", "state", "pincode"):
            val = _strip_dangerous(str(address.get(field, "")))
            if not val:
                address_errors[field] = f"{field} is required"
            elif len(val) > MAX_ADDR_FIELD:
                address_errors[field] = f"{field} must be at most {MAX_ADDR_FIELD} characters"
            else:
                address[field] = val
        if address_errors:
            errors["address"] = address_errors

    # items
    items = body.get("items", {})
    if not isinstance(items, dict):
        errors["items"] = "items must be an object"
        items = {}
    else:
        item_errors = {}
        cleaned_items = {}
        unknown_resources = set(items) - set(RESOURCES)
        if unknown_resources:
            item_errors["_unknown_resources"] = "Unsupported resource names"
        for resource in RESOURCES:
            raw = items.get(resource, 0)
            try:
                cleaned_items[resource] = _validate_qty(raw, resource)
            except ValueError as exc:
                item_errors[resource] = str(exc)
        if not any(v > 0 for v in cleaned_items.values()):
            item_errors["_at_least_one"] = "At least one resource quantity must be > 0"
        if item_errors:
            errors["items"] = item_errors
        else:
            items = cleaned_items

    # collection_mode
    mode = str(body.get("collection_mode", "DROP_OFF")).upper()
    if mode not in COLLECTION_MODES:
        errors["collection_mode"] = f"Must be one of {COLLECTION_MODES}"

    if errors:
        raise ValueError(errors)

    return {
        "name": name,
        "phone": phone,
        "address": address,
        "items": items,
        "collection_mode": mode,
    }


def validate_request(body: dict) -> dict:
    """Validate POST /requests body."""
    errors = {}

    if not isinstance(body, dict):
        raise ValueError("Request body must be a JSON object")

    allowed_keys = {"items", "people_affected"}
    unknown = set(body) - allowed_keys
    if unknown:
        errors["_unknown_fields"] = f"Unexpected fields: {', '.join(sorted(unknown))}"

    items = body.get("items", {})
    if not isinstance(items, dict):
        errors["items"] = "items must be an object"
        items = {}
    else:
        item_errors = {}
        cleaned_items = {}
        unknown_resources = set(items) - set(RESOURCES)
        if unknown_resources:
            item_errors["_unknown_resources"] = "Unsupported resource names"
        for resource in RESOURCES:
            entry = items.get(resource, {})
            if not isinstance(entry, dict):
                item_errors[resource] = "must be {requested_quantity, current_stock}"
                continue
            try:
                rq = _validate_qty(entry.get("requested_quantity", 0), f"{resource}.requested_quantity")
                cs = _validate_qty(entry.get("current_stock", 0), f"{resource}.current_stock")
                cleaned_items[resource] = {"requested_quantity": rq, "current_stock": cs}
            except ValueError as exc:
                item_errors[resource] = str(exc)
        if not any(v.get("requested_quantity", 0) > 0 for v in cleaned_items.values()):
            item_errors["_at_least_one"] = "At least one resource must have requested_quantity > 0"
        if item_errors:
            errors["items"] = item_errors
        else:
            items = cleaned_items

    people = body.get("people_affected")
    if people is not None:
        try:
            people = _validate_qty(people, "people_affected")
        except ValueError as exc:
            errors["people_affected"] = str(exc)

    if errors:
        raise ValueError(errors)

    return {"items": items, "people_affected": people}
