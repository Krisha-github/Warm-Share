import json
from decimal import Decimal
from auth.cognito import require_role
from db import repositories as repo
from db.dynamo import weather_table, deliveries_table
from donations.service import prepare_donation_record
from ngos.service import create_ngo_profile, prepare_ngo_request
from deliveries.service import update_delivery_status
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


def _unauthorized():
    return _response(403, {"error": "Forbidden: insufficient role permissions"})


def lambda_handler(event: dict, context) -> dict:
    method = event.get("httpMethod") or event.get("requestContext", {}).get("http", {}).get("method", "")
    path = event.get("path") or event.get("rawPath", "")

    if method == "OPTIONS":
        return _response(200, {"ok": True})

    body = json.loads(event["body"]) if event.get("body") else {}
    params = event.get("pathParameters") or {}

    try:
        # Warehouses
        if method == "GET" and path == "/warehouses":
            ok, _ = require_role(event, ("Donor", "NGO", "Admin", "WarehouseOperator"))
            if not ok:
                return _unauthorized()
            return _response(200, repo.list_warehouses())

        # NGOs
        if method == "POST" and path == "/ngos":
            ok, _ = require_role(event, ("Admin", "NGO"))
            if not ok:
                return _unauthorized()
            return _response(201, create_ngo_profile(body))

        # Donations
        if method == "POST" and path == "/donations":
            ok, claims = require_role(event, ("Donor",))
            if not ok:
                return _unauthorized()
            body["donor_id"] = claims["user_id"] or body.get("donor_id", "donor-unknown")
            record = prepare_donation_record(
                payload=body,
                warehouses=repo.list_warehouses(),
                distance_cache=repo.DynamoDBDistanceCache(),
            )
            return _response(201, repo.create_donation(record))

        if method == "PATCH" and path.endswith("/receive") and params.get("donation_id"):
            ok, _ = require_role(event, ("WarehouseOperator", "Admin"))
            if not ok:
                return _unauthorized()
            updated = repo.receive_donation(params["donation_id"], body["received_quantity"])
            return _response(200, updated)

        # NGO Requests
        if method == "POST" and path == "/requests":
            ok, claims = require_role(event, ("NGO", "Admin"))
            if not ok:
                return _unauthorized()
            ngo_id = claims.get("org_id") or body.get("ngo_id")
            if not ngo_id:
                return _response(400, {"error": "ngo_id is required"})
            req_record = prepare_ngo_request(body, ngo_id)
            return _response(201, repo.create_request(req_record))

        if method == "GET" and path == "/requests":
            ok, claims = require_role(event, ("NGO", "Admin"))
            if not ok:
                return _unauthorized()
            items = repo.list_requests()
            if claims["role"] == "NGO" and claims.get("org_id"):
                items = [r for r in items if r.get("ngo_id") == claims["org_id"]]
            return _response(200, items)

        # Weather
        if method == "GET" and path == "/weather":
            ok, claims = require_role(event, ("NGO", "Admin"))
            if not ok:
                return _unauthorized()
            items = weather_table.scan().get("Items", [])
            if claims["role"] == "NGO" and claims.get("org_id"):
                items = [w for w in items if w.get("ngo_id") == claims["org_id"]]
            return _response(200, items)

        # Allocation (Admin button trigger)
        if method == "POST" and path == "/allocation/run":
            ok, _ = require_role(event, ("Admin",))
            if not ok:
                return _unauthorized()
            batch = run_allocation_batch(
                warehouses=repo.list_warehouses(),
                ngos=repo.list_ngos(),
                requests=repo.list_requests(),
                distance_cache=repo.DynamoDBDistanceCache(),
                weather_repo=repo,
            )
            return _response(201, repo.save_batch(batch))

        if method == "GET" and path.startswith("/allocation/") and params.get("batch_id"):
            ok, claims = require_role(event, ("Admin", "NGO"))
            if not ok:
                return _unauthorized()
            batch = repo.get_batch(params["batch_id"])
            if not batch:
                return _response(404, {"error": "Batch not found"})
            if claims["role"] == "NGO" and claims.get("org_id"):
                batch["allocations"] = [a for a in batch.get("allocations", []) if a["ngo_id"] == claims["org_id"]]
                batch["unmet_demand"] = [u for u in batch.get("unmet_demand", []) if u["ngo_id"] == claims["org_id"]]
            return _response(200, batch)

        if method == "POST" and path.endswith("/approve") and params.get("batch_id"):
            ok, claims = require_role(event, ("Admin",))
            if not ok:
                return _unauthorized()
            approved_by = claims["user_id"] or body.get("approved_by", "admin")
            return _response(200, repo.approve_batch(params["batch_id"], approved_by))

        # Deliveries
        if method == "GET" and path == "/deliveries":
            ok, claims = require_role(event, ("Admin", "WarehouseOperator", "NGO"))
            if not ok:
                return _unauthorized()
            items = deliveries_table.scan().get("Items", [])
            if claims["role"] == "NGO" and claims.get("org_id"):
                items = [d for d in items if d.get("ngo_id") == claims["org_id"]]
            elif claims["role"] == "WarehouseOperator" and claims.get("org_id"):
                items = [d for d in items if d.get("warehouse_id") == claims["org_id"]]
            return _response(200, items)

        if method == "PATCH" and path.startswith("/deliveries/") and params.get("delivery_id"):
            ok, claims = require_role(event, ("WarehouseOperator", "Admin", "NGO"))
            if not ok:
                return _unauthorized()
            updated = update_delivery_status(
                delivery_id=params["delivery_id"],
                new_status=body["status"],
                updated_by=claims["user_id"] or "user",
            )
            return _response(200, updated)

        # Dashboard summary
        if method == "GET" and path == "/dashboard":
            ok, claims = require_role(event, ("Donor", "NGO", "Admin", "WarehouseOperator"))
            if not ok:
                return _unauthorized()
            return _response(200, {
                "role": claims["role"],
                "warehouses": len(repo.list_warehouses()),
                "open_requests": len([r for r in repo.list_requests() if r.get("status") == "OPEN"]),
                "deliveries": len(deliveries_table.scan().get("Items", [])),
            })

        return _response(404, {"error": f"Route not found: {method} {path}"})
    except ValueError as exc:
        return _response(400, {"error": str(exc)})
    except Exception as exc:
        return _response(500, {"error": str(exc)})
