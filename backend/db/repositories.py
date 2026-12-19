"""
DynamoDB repository layer.

Key safety properties:
- to_dynamo() converts all floats to Decimal before every put_item/update_item.
- scan_all() follows LastEvaluatedKey so results are never truncated at 1 MB.
- approve_batch() uses a ConditionExpression to become idempotent (B4).
- receive_donation() uses ConditionExpression status = PLEDGED (B6).
- Nested inventory paths are initialised with if_not_exists (B5).
"""
import time
import uuid
import logging
import hashlib
from datetime import datetime, timezone

from botocore.exceptions import ClientError

from db.dynamo import (
    warehouses_table,
    ngos_table,
    donations_table,
    requests_table,
    weather_table,
    distance_cache_table,
    batches_table,
    deliveries_table,
)
from db.serialize import to_dynamo
from geo.distance_cache import TTL_SECONDS

logger = logging.getLogger(__name__)


# ── Generic helpers ──────────────────────────────────────────────────────────

def scan_all(table) -> list[dict]:
    """Scan an entire table, following LastEvaluatedKey pagination (A8)."""
    items = []
    kwargs = {}
    while True:
        resp = table.scan(**kwargs)
        items.extend(resp.get("Items", []))
        last = resp.get("LastEvaluatedKey")
        if not last:
            break
        kwargs["ExclusiveStartKey"] = last
    return items


# ── Warehouses ───────────────────────────────────────────────────────────────

def list_warehouses() -> list[dict]:
    return scan_all(warehouses_table)


# ── NGOs ─────────────────────────────────────────────────────────────────────

def list_ngos() -> list[dict]:
    return scan_all(ngos_table)


# ── Donations ────────────────────────────────────────────────────────────────

def create_donation(item: dict) -> dict:
    item["donation_id"] = item.get("donation_id", f"DON-{uuid.uuid4().hex[:8].upper()}")
    item["status"] = "PLEDGED"
    item["received_quantity"] = 0
    item["remaining_quantity"] = 0
    item["created_at"] = datetime.now(timezone.utc).isoformat()
    donations_table.put_item(Item=to_dynamo(item))
    return item


def receive_donation(donation_id: str, received_qty: int) -> dict:
    """Receive a pledge once and add its stock only for the winning update."""
    if not isinstance(received_qty, int) or received_qty <= 0:
        raise ValueError("received_quantity must be a positive integer")

    now = datetime.now(timezone.utc).isoformat()
    try:
        resp = donations_table.update_item(
            Key={"donation_id": donation_id},
            UpdateExpression=(
                "SET #s = :s, received_quantity = :q, remaining_quantity = :q, "
                "received_at = :t"
            ),
            ConditionExpression="#s = :pledged",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={
                ":s": "RECEIVED",
                ":q": int(received_qty),
                ":t": now,
                ":pledged": "PLEDGED",
            },
            ReturnValues="ALL_NEW",
        )
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            existing = donations_table.get_item(
                Key={"donation_id": donation_id}
            ).get("Item")
            if existing and existing.get("status") == "RECEIVED":
                return existing
            raise ValueError("Donation is not available to receive") from exc
        raise

    donation = resp["Attributes"]
    wh_id = donation["assigned_warehouse_id"]
    resource = donation["resource"]

    # B5: initialise the nested map if it doesn't exist yet, then add stock
    _ensure_inventory_key(wh_id, resource)
    warehouses_table.update_item(
        Key={"warehouse_id": wh_id},
        UpdateExpression="ADD inventory.#r.physical_stock :q",
        ExpressionAttributeNames={"#r": resource},
        ExpressionAttributeValues={":q": int(received_qty)},
    )
    return donation


def _ensure_inventory_key(warehouse_id: str, resource: str) -> None:
    """Create the inventory sub-map for *resource* if it doesn't exist (B5)."""
    warehouses_table.update_item(
        Key={"warehouse_id": warehouse_id},
        UpdateExpression=(
            "SET inventory.#r = if_not_exists(inventory.#r, :zero)"
        ),
        ExpressionAttributeNames={"#r": resource},
        ExpressionAttributeValues={":zero": {"physical_stock": 0, "reserved": 0}},
    )


# ── NGO Requests ─────────────────────────────────────────────────────────────

def create_request(item: dict) -> dict:
    """Upsert the single OPEN request for a given NGO and resource."""
    now = datetime.now(timezone.utc).isoformat()
    existing = next(
        (
            request for request in scan_all(requests_table)
            if request.get("ngo_id") == item["ngo_id"]
            and request.get("resource") == item["resource"]
            and request.get("status") == "OPEN"
        ),
        None,
    )
    stable_id = hashlib.sha256(
        f"{item['ngo_id']}:{item['resource']}".encode("utf-8")
    ).hexdigest()[:16].upper()
    item["request_id"] = existing.get("request_id") if existing else f"REQ-{stable_id}"
    item["status"] = "OPEN"
    item["approved_incoming_quantity"] = int(item.get("approved_incoming_quantity", 0))
    item["created_at"] = existing.get("created_at", now) if existing else now
    item["updated_at"] = now
    requests_table.put_item(Item=to_dynamo(item))
    return item


def list_requests() -> list[dict]:
    return scan_all(requests_table)


# ── Weather ───────────────────────────────────────────────────────────────────

def save_weather(ngo_id: str, w_data: dict) -> None:
    forecast_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    item = {
        "ngo_id": ngo_id,
        "forecast_date": forecast_date,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        **w_data,
    }
    weather_table.put_item(Item=to_dynamo(item))


def get_weather_for_ngo(ngo_id: str) -> dict | None:
    """Return the most recent WeatherRecord for *ngo_id*, or None."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    item = weather_table.get_item(
        Key={"ngo_id": ngo_id, "forecast_date": today}
    ).get("Item")
    return item


# ── Allocation batches ────────────────────────────────────────────────────────

def save_batch(batch: dict) -> dict:
    batches_table.put_item(Item=to_dynamo(batch))
    return batch


def get_batch(batch_id: str) -> dict | None:
    return batches_table.get_item(Key={"batch_id": batch_id}).get("Item")


def approve_batch(batch_id: str, approved_by: str) -> dict:
    """
    Approve a batch atomically and idempotently (B3, B4).

    Uses a conditional update PENDING_ADMIN_APPROVAL → APPROVING so that a
    second concurrent click gets a 409 instead of creating duplicate
    deliveries.  After all writes succeed, the batch is set to APPROVED.
    On approval:
    - Reserves warehouse stock
    - Creates delivery records
    - Updates the matching NGO request to PARTIALLY_ALLOCATED or ALLOCATED
      and increments approved_incoming_quantity (B3)
    """
    batch = get_batch(batch_id)
    if not batch:
        raise ValueError(f"Batch {batch_id} not found")

    if batch["status"] == "APPROVED":
        raise ValueError("Batch already approved")

    # CAS: flip PENDING_ADMIN_APPROVAL → APPROVING so a second request 409s
    try:
        batches_table.update_item(
            Key={"batch_id": batch_id},
            UpdateExpression="SET #s = :approving",
            ConditionExpression="#s = :pending",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={
                ":approving": "APPROVING",
                ":pending": "PENDING_ADMIN_APPROVAL",
            },
        )
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise ValueError(
                f"Batch {batch_id} is already being approved (status: {batch['status']})"
            ) from exc
        raise

    now = datetime.now(timezone.utc).isoformat()
    ngo_map = {ngo["ngo_id"]: ngo for ngo in list_ngos()}

    for alloc in batch.get("allocations", []):
        qty = int(alloc["allocated_quantity"])
        resource = alloc["resource"]
        wh_id = alloc["warehouse_id"]
        ngo_id = alloc["ngo_id"]

        # Reserve warehouse stock (B5: ensure key exists first)
        _ensure_inventory_key(wh_id, resource)
        warehouses_table.update_item(
            Key={"warehouse_id": wh_id},
            UpdateExpression="ADD inventory.#r.reserved :q",
            ExpressionAttributeNames={"#r": resource},
            ExpressionAttributeValues={":q": qty},
        )

        # Create delivery record
        delivery = {
            "delivery_id": f"DEL-{uuid.uuid4().hex[:8].upper()}",
            "batch_id": batch_id,
            "warehouse_id": wh_id,
            "ngo_id": ngo_id,
            "resource": resource,
            "quantity": qty,
            "status": "READY_FOR_DISPATCH",
            "created_at": now,
        }
        deliveries_table.put_item(Item=to_dynamo(delivery))
        _attribute_donation_outcomes(
            warehouse_id=wh_id,
            resource=resource,
            quantity=qty,
            delivery=delivery,
            ngo=ngo_map.get(ngo_id, {}),
        )

        # B3: update NGO request so it doesn't get double-allocated
        _mark_request_allocated(ngo_id, resource, qty, now)

    # Mark batch APPROVED
    resp = batches_table.update_item(
        Key={"batch_id": batch_id},
        UpdateExpression="SET #s = :s, approved_by = :u, approved_at = :t",
        ExpressionAttributeNames={"#s": "status"},
        ExpressionAttributeValues={":s": "APPROVED", ":u": approved_by, ":t": now},
        ReturnValues="ALL_NEW",
    )
    return resp["Attributes"]


def _attribute_donation_outcomes(
    warehouse_id: str,
    resource: str,
    quantity: int,
    delivery: dict,
    ngo: dict,
) -> None:
    donations = [
        item for item in scan_all(donations_table)
        if item.get("status") == "RECEIVED"
        and item.get("assigned_warehouse_id") == warehouse_id
        and item.get("resource") == resource
        and int(item.get("remaining_quantity", item.get("received_quantity", 0))) > 0
    ]
    donations.sort(key=lambda item: (item.get("created_at", ""), item.get("donation_id", "")))

    left = quantity
    for donation in donations:
        if left <= 0:
            break
        current = donation
        while left > 0:
            available = int(
                current.get("remaining_quantity", current.get("received_quantity", 0))
            )
            consumed = min(left, available)
            if consumed <= 0:
                break
            outcome = {
                "ngo_id": delivery["ngo_id"],
                "ngo_name": ngo.get("name", ""),
                "district": ngo.get("district", ""),
                "quantity": consumed,
                "delivery_id": delivery["delivery_id"],
            }
            try:
                donations_table.update_item(
                    Key={"donation_id": current["donation_id"]},
                    UpdateExpression=(
                        "SET remaining_quantity = if_not_exists(remaining_quantity, received_quantity) - :q, "
                        "outcomes = list_append(if_not_exists(outcomes, :empty), :outcome)"
                    ),
                    ConditionExpression=(
                        "#s = :received AND "
                        "(remaining_quantity >= :q OR "
                        "(attribute_not_exists(remaining_quantity) AND received_quantity >= :q))"
                    ),
                    ExpressionAttributeNames={"#s": "status"},
                    ExpressionAttributeValues={
                        ":q": consumed,
                        ":received": "RECEIVED",
                        ":empty": [],
                        ":outcome": [outcome],
                    },
                )
            except ClientError as exc:
                if exc.response["Error"]["Code"] != "ConditionalCheckFailedException":
                    raise
                current = donations_table.get_item(
                    Key={"donation_id": current["donation_id"]},
                    ConsistentRead=True,
                ).get("Item")
                if not current or current.get("status") != "RECEIVED":
                    break
                continue
            left -= consumed
            break


def _mark_request_allocated(ngo_id: str, resource: str, qty: int, now: str) -> None:
    """Increment approved_incoming_quantity and transition request status (B3)."""
    items = [
        item for item in scan_all(requests_table)
        if item.get("ngo_id") == ngo_id
        and item.get("resource") == resource
        and item.get("status") == "OPEN"
    ]

    if not items:
        logger.warning(
            "No OPEN request found for ngo_id=%s resource=%s during batch approval",
            ngo_id, resource,
        )
        return

    req = items[0]
    new_incoming = int(req.get("approved_incoming_quantity", 0)) + qty
    total_needed = int(req.get("requested_quantity", 0))
    new_status = "ALLOCATED" if new_incoming >= total_needed else "PARTIALLY_ALLOCATED"

    requests_table.update_item(
        Key={"request_id": req["request_id"]},
        UpdateExpression=(
            "SET approved_incoming_quantity = :inc, #s = :st, updated_at = :t"
        ),
        ExpressionAttributeNames={"#s": "status"},
        ExpressionAttributeValues={":inc": new_incoming, ":st": new_status, ":t": now},
    )


# ── Distance cache ────────────────────────────────────────────────────────────

class DynamoDBDistanceCache:
    def get(self, route_key: str) -> dict | None:
        item = distance_cache_table.get_item(Key={"route_key": route_key}).get("Item")
        if not item or int(item.get("expires_at", 0)) < int(time.time()):
            return None
        return item

    def put(
        self,
        route_key: str,
        origin_id: str,
        dest_id: str,
        distance_meters: int | None,
        duration_seconds: int | None,
        status: str = "SUCCESS",
        estimated: bool = False,
    ) -> dict:
        item = to_dynamo({
            "route_key": route_key,
            "origin_id": origin_id,
            "destination_id": dest_id,
            "distance_meters": distance_meters,
            "duration_seconds": duration_seconds,
            "status": status,
            "estimated": estimated,
            "calculated_at": datetime.now(timezone.utc).isoformat(),
            "expires_at": int(time.time()) + TTL_SECONDS,
        })
        distance_cache_table.put_item(Item=item)
        return item
