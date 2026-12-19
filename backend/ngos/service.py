import uuid
import logging
from datetime import datetime, timezone

from botocore.exceptions import ClientError

from geo.geocoding import geocode_address
from geo.h3_index import latlng_to_h3
from db.dynamo import ngos_table
from db.serialize import to_dynamo

logger = logging.getLogger(__name__)

VALID_RESOURCES = ("blankets", "warm_clothes", "tarpaulin_sheets")


def create_ngo_profile(payload: dict, ngo_id: str) -> dict:
    """Create a new NGO profile.  Uses ConditionExpression to prevent
    overwriting an existing profile (A2).  Returns the created item."""
    geocoded = geocode_address(payload["address"])
    if not geocoded:
        raise ValueError("Could not geocode NGO delivery address.")

    lat = geocoded["latitude"]
    lon = geocoded["longitude"]
    now = datetime.now(timezone.utc).isoformat()
    item = {
        "ngo_id": ngo_id,
        "name": payload["name"],
        "address": geocoded["formatted_address"],
        "address_fields": dict(payload["address"]),
        "district": payload["address"].get("district", ""),
        "latitude": lat,
        "longitude": lon,
        "h3_cell": latlng_to_h3(lat, lon),
        "location_version": 1,
        "phone": payload.get("phone", ""),
        "active": True,
        "created_at": now,
    }

    try:
        ngos_table.put_item(
            Item=to_dynamo(item),
            ConditionExpression="attribute_not_exists(ngo_id)",
        )
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise ValueError(
                f"NGO profile for {ngo_id} already exists. Use PUT /ngos/me to update."
            ) from exc
        raise

    return item


def update_ngo_profile(payload: dict, ngo_id: str) -> dict:
    """Update an existing NGO profile (PUT /ngos/me)."""
    geocoded = geocode_address(payload["address"])
    if not geocoded:
        raise ValueError("Could not geocode NGO delivery address.")

    lat = geocoded["latitude"]
    lon = geocoded["longitude"]

    resp = ngos_table.update_item(
        Key={"ngo_id": ngo_id},
        UpdateExpression=(
            "SET #name = :n, address = :a, address_fields = :address_fields, "
            "district = :district, latitude = :lat, longitude = :lon, "
            "h3_cell = :h3, location_version = location_version + :one, phone = :ph, "
            "updated_at = :ts"
        ),
        ExpressionAttributeNames={"#name": "name"},
        ExpressionAttributeValues=to_dynamo({
            ":n": payload.get("name", ""),
            ":a": geocoded["formatted_address"],
            ":address_fields": payload["address"],
            ":district": payload["address"].get("district", ""),
            ":lat": lat,
            ":lon": lon,
            ":h3": latlng_to_h3(lat, lon),
            ":one": 1,
            ":ph": payload.get("phone", ""),
            ":ts": datetime.now(timezone.utc).isoformat(),
        }),
        ConditionExpression="attribute_exists(ngo_id)",
        ReturnValues="ALL_NEW",
    )
    return resp["Attributes"]


def prepare_ngo_request(payload: dict, ngo_id: str) -> dict:
    resource = payload.get("resource")
    if resource not in VALID_RESOURCES:
        raise ValueError(f"Invalid resource '{resource}'. Must be one of {VALID_RESOURCES}.")

    requested_qty = int(payload["requested_quantity"])
    current_stock = int(payload.get("current_stock", 0))
    if requested_qty < 0 or current_stock < 0:
        raise ValueError("Quantities must be non-negative integers.")

    return {
        "ngo_id": ngo_id,
        "resource": resource,
        "requested_quantity": requested_qty,
        "current_stock": current_stock,
        "approved_incoming_quantity": int(payload.get("approved_incoming_quantity", 0)),
    }
