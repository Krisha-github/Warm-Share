import json
from decimal import Decimal
from db import repositories as repo
from allocation.batch_runner import run_allocation_batch


def _json_default(obj):
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    raise TypeError(f"Not serializable: {type(obj)}")


def _response(status: int, body: dict | list) -> dict:
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
        },
        "body": json.dumps(body, default=_json_default),
    }


def lambda_handler(event: dict, context) -> dict:
    method = event.get("httpMethod") or event.get("requestContext", {}).get("http", {}).get("method", "")
    path = event.get("path") or event.get("rawPath", "")

    if method == "OPTIONS":
        return _response(200, {"ok": True})

    body = json.loads(event["body"]) if event.get("body") else {}
    params = event.get("pathParameters") or {}

    try:
        if method == "GET" and path == "/warehouses":
            return _response(200, repo.list_warehouses())

        if method == "POST" and path == "/donations":
            return _response(201, repo.create_donation(body))

        if method == "PATCH" and path.endswith("/receive") and params.get("donation_id"):
            updated = repo.receive_donation(params["donation_id"], body["received_quantity"])
            return _response(200, updated)

        if method == "POST" and path == "/requests":
            return _response(201, repo.create_request(body))

        if method == "GET" and path == "/requests":
            return _response(200, repo.list_requests())

        if method == "POST" and path == "/allocation/run":
            batch = run_allocation_batch(
                warehouses=repo.list_warehouses(),
                ngos=repo.list_ngos(),
                requests=repo.list_requests(),
                distance_cache=repo.DynamoDBDistanceCache(),
                weather_repo=repo,
            )
            return _response(201, repo.save_batch(batch))

        if method == "GET" and path.startswith("/allocation/") and params.get("batch_id"):
            batch = repo.get_batch(params["batch_id"])
            return _response(200, batch) if batch else _response(404, {"error": "Batch not found"})

        if method == "POST" and path.endswith("/approve") and params.get("batch_id"):
            approved_by = body.get("approved_by", "admin")
            return _response(200, repo.approve_batch(params["batch_id"], approved_by))

        return _response(404, {"error": f"Route not found: {method} {path}"})
    except Exception as exc:
        return _response(500, {"error": str(exc)})
