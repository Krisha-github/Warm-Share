from datetime import datetime, timezone
from db.dynamo import deliveries_table, warehouses_table


def update_delivery_status(delivery_id: str, new_status: str, updated_by: str) -> dict:
    if new_status not in ("DISPATCHED", "DELIVERED"):
        raise ValueError(f"Unsupported delivery status: {new_status}")

    now = datetime.now(timezone.utc).isoformat()
    delivery = deliveries_table.get_item(Key={"delivery_id": delivery_id}).get("Item")
    if not delivery:
        raise ValueError(f"Delivery {delivery_id} not found")

    if new_status == "DISPATCHED" and delivery["status"] == "READY_FOR_DISPATCH":
        qty = int(delivery["quantity"])
        warehouses_table.update_item(
            Key={"warehouse_id": delivery["warehouse_id"]},
            UpdateExpression="ADD inventory.#r.physical_stock :neg, inventory.#r.reserved :neg",
            ExpressionAttributeNames={"#r": delivery["resource"]},
            ExpressionAttributeValues={":neg": -qty},
        )
        resp = deliveries_table.update_item(
            Key={"delivery_id": delivery_id},
            UpdateExpression="SET #s = :s, dispatched_at = :t, updated_by = :u",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={":s": "DISPATCHED", ":t": now, ":u": updated_by},
            ReturnValues="ALL_NEW",
        )
        return resp["Attributes"]

    if new_status == "DELIVERED" and delivery["status"] == "DISPATCHED":
        resp = deliveries_table.update_item(
            Key={"delivery_id": delivery_id},
            UpdateExpression="SET #s = :s, delivered_at = :t, updated_by = :u",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={":s": "DELIVERED", ":t": now, ":u": updated_by},
            ReturnValues="ALL_NEW",
        )
        return resp["Attributes"]

    return delivery
