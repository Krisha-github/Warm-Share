import time
import uuid
from datetime import datetime, timezone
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
from geo.distance_cache import TTL_SECONDS


def list_warehouses() -> list[dict]:
    return warehouses_table.scan().get("Items", [])


def list_ngos() -> list[dict]:
    return ngos_table.scan().get("Items", [])


def create_donation(item: dict) -> dict:
    item["donation_id"] = item.get("donation_id", f"DON-{uuid.uuid4().hex[:8].upper()}")
    item["status"] = "PLEDGED"
    item["received_quantity"] = 0
    item["created_at"] = datetime.now(timezone.utc).isoformat()
    donations_table.put_item(Item=item)
    return item


def receive_donation(donation_id: str, received_qty: int) -> dict:
    now = datetime.now(timezone.utc).isoformat()
    resp = donations_table.update_item(
        Key={"donation_id": donation_id},
        UpdateExpression="SET #s = :s, received_quantity = :q, received_at = :t",
        ExpressionAttributeNames={"#s": "status"},
        ExpressionAttributeValues={":s": "RECEIVED", ":q": int(received_qty), ":t": now},
        ReturnValues="ALL_NEW",
    )
    donation = resp["Attributes"]
    wh_id = donation["assigned_warehouse_id"]
    resource = donation["resource"]
    warehouses_table.update_item(
        Key={"warehouse_id": wh_id},
        UpdateExpression="ADD inventory.#r.physical_stock :q",
        ExpressionAttributeNames={"#r": resource},
        ExpressionAttributeValues={":q": int(received_qty)},
    )
    return donation


def create_request(item: dict) -> dict:
    now = datetime.now(timezone.utc).isoformat()
    item["request_id"] = item.get("request_id", f"REQ-{uuid.uuid4().hex[:8].upper()}")
    item["status"] = "OPEN"
    item["approved_incoming_quantity"] = int(item.get("approved_incoming_quantity", 0))
    item["created_at"] = now
    item["updated_at"] = now
    requests_table.put_item(Item=item)
    return item


def list_requests() -> list[dict]:
    return requests_table.scan().get("Items", [])


def save_weather(ngo_id: str, w_data: dict) -> None:
    forecast_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    item = {
        "ngo_id": ngo_id,
        "forecast_date": forecast_date,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        **w_data,
    }
    weather_table.put_item(Item=item)


def save_batch(batch: dict) -> dict:
    batches_table.put_item(Item=batch)
    return batch


def get_batch(batch_id: str) -> dict | None:
    return batches_table.get_item(Key={"batch_id": batch_id}).get("Item")


def approve_batch(batch_id: str, approved_by: str) -> dict:
    batch = get_batch(batch_id)
    if not batch:
        raise ValueError(f"Batch {batch_id} not found")
    if batch["status"] != "PENDING_ADMIN_APPROVAL":
        return batch

    now = datetime.now(timezone.utc).isoformat()
    for alloc in batch.get("allocations", []):
        qty = int(alloc["allocated_quantity"])
        warehouses_table.update_item(
            Key={"warehouse_id": alloc["warehouse_id"]},
            UpdateExpression="ADD inventory.#r.reserved :q",
            ExpressionAttributeNames={"#r": alloc["resource"]},
            ExpressionAttributeValues={":q": qty},
        )
        deliveries_table.put_item(
            Item={
                "delivery_id": f"DEL-{uuid.uuid4().hex[:8].upper()}",
                "batch_id": batch_id,
                "warehouse_id": alloc["warehouse_id"],
                "ngo_id": alloc["ngo_id"],
                "resource": alloc["resource"],
                "quantity": qty,
                "status": "READY_FOR_DISPATCH",
                "created_at": now,
            }
        )

    resp = batches_table.update_item(
        Key={"batch_id": batch_id},
        UpdateExpression="SET #s = :s, approved_by = :u, approved_at = :t",
        ExpressionAttributeNames={"#s": "status"},
        ExpressionAttributeValues={":s": "APPROVED", ":u": approved_by, ":t": now},
        ReturnValues="ALL_NEW",
    )
    return resp["Attributes"]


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
    ) -> dict:
        item = {
            "route_key": route_key,
            "origin_id": origin_id,
            "destination_id": dest_id,
            "distance_meters": distance_meters,
            "duration_seconds": duration_seconds,
            "status": status,
            "calculated_at": datetime.now(timezone.utc).isoformat(),
            "expires_at": int(time.time()) + TTL_SECONDS,
        }
        distance_cache_table.put_item(Item=item)
        return item
