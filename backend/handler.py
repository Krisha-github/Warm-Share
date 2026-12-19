"""
Lambda handler — single entry point for all API routes.

Security properties:
- CORS origin restricted to ALLOWED_ORIGIN env var (A6).
- Error responses never contain external URLs or API keys (B2).
- donor_id always from verified Cognito sub, never from body (A1).
- ngo_id for NGO role always from Cognito sub (A2).
- Delivery transitions enforced per role (A3).
- Bad JSON returns 400; every unhandled exception returns a generic 500 with
  request_id only — no traceback or internal detail to the client (B2).
"""
import base64
import json
import logging
import re
import traceback
import uuid
from decimal import Decimal

from auth.cognito import require_role
from config import ALLOWED_ORIGIN, ExternalServiceError
from db import repositories as repo
from db.dynamo import (
    batches_table,
    deliveries_table,
    donations_table,
    ngos_table,
    weather_table,
)
from db.serialize import to_dynamo
from deliveries.service import update_delivery_status
from donations.service import prepare_donation_records
from ngos.service import create_ngo_profile, update_ngo_profile, prepare_ngo_request
from allocation.batch_runner import run_allocation_batch
from validation import validate_donation, validate_request

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)


# ── Serialization ─────────────────────────────────────────────────────────────

def _json_default(obj):
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    raise TypeError(f"Not serializable: {type(obj)}")


# ── CORS / response helpers ───────────────────────────────────────────────────

def _cors_headers() -> dict:
    return {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
        "Access-Control-Allow-Headers": "Content-Type,Authorization",
        "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,OPTIONS",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
    }


def _response(status: int, body) -> dict:
    return {
        "statusCode": status,
        "headers": _cors_headers(),
        "body": json.dumps(body, default=_json_default),
    }


def _unauthorized(msg: str = "Forbidden: insufficient role permissions") -> dict:
    return _response(403, {"error": msg})


def _unauthenticated() -> dict:
    return _response(401, {"error": "Authentication required"})


# ── Path router ───────────────────────────────────────────────────────────────
# Maps (METHOD, regex) → handler.  Named groups become path params.

_ROUTES: list[tuple[str, re.Pattern, str]] = [
    ("GET",   re.compile(r"^/warehouses$"),                              "get_warehouses"),
    ("POST",  re.compile(r"^/ngos$"),                                    "post_ngos"),
    ("GET",   re.compile(r"^/ngos$"),                                    "get_ngos"),
    ("GET",   re.compile(r"^/ngos/me$"),                                 "get_ngo_me"),
    ("PUT",   re.compile(r"^/ngos/me$"),                                 "put_ngo_me"),
    ("POST",  re.compile(r"^/donations$"),                               "post_donations"),
    ("GET",   re.compile(r"^/donations$"),                               "get_donations"),
    ("GET",   re.compile(r"^/donations/mine$"),                          "get_donations_mine"),
    ("PATCH", re.compile(r"^/donations/(?P<donation_id>[^/]+)/receive$"),"patch_donation_receive"),
    ("POST",  re.compile(r"^/requests$"),                                "post_requests"),
    ("GET",   re.compile(r"^/requests$"),                                "get_requests"),
    ("GET",   re.compile(r"^/weather$"),                                 "get_weather"),
    ("GET",   re.compile(r"^/admin/summary$"),                           "get_admin_summary"),
    ("POST",  re.compile(r"^/allocation/run$"),                          "post_allocation_run"),
    ("GET",   re.compile(r"^/allocation/latest$"),                       "get_allocation_latest"),
    ("GET",   re.compile(r"^/allocation/(?P<batch_id>[^/]+)$"),          "get_allocation_batch"),
    ("POST",  re.compile(r"^/allocation/(?P<batch_id>[^/]+)/approve$"),  "post_allocation_approve"),
    ("GET",   re.compile(r"^/relief-feed$"),                             "get_relief_feed"),
    ("GET",   re.compile(r"^/deliveries$"),                              "get_deliveries"),
    ("PATCH", re.compile(r"^/deliveries/(?P<delivery_id>[^/]+)$"),       "patch_delivery"),
]


def _route(method: str, path: str) -> tuple[str | None, dict]:
    for m, pattern, name in _ROUTES:
        if m == method:
            match = pattern.match(path)
            if match:
                return name, match.groupdict()
    return None, {}


# ── Body parsing ──────────────────────────────────────────────────────────────

def _parse_body(event: dict) -> dict:
    raw = event.get("body") or ""
    if event.get("isBase64Encoded"):
        raw = base64.b64decode(raw).decode("utf-8")
    if not raw:
        return {}
    try:
        return json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ValueError(f"Invalid JSON body: {exc}") from exc


# ── Main handler ──────────────────────────────────────────────────────────────

def lambda_handler(event: dict, context) -> dict:
    method = (
        event.get("httpMethod")
        or event.get("requestContext", {}).get("http", {}).get("method", "")
    ).upper()
    path = event.get("path") or event.get("rawPath", "")

    if method == "OPTIONS":
        return _response(200, {"ok": True})

    try:
        body = _parse_body(event)
    except ValueError as exc:
        return _response(400, {"error": "Invalid JSON body"})

    handler_name, params = _route(method, path)
    if handler_name is None:
        return _response(404, {"error": "Route not found"})

    try:
        return _dispatch(handler_name, params, body, event, context)
    except ValueError as exc:
        message = str(exc.args[0]) if exc.args else ""
        if "already being approved" in message or "already approved" in message.lower():
            return _response(409, {"error": "Batch already approved or being approved"})
        return _response(400, {"error": "Invalid request"})
    except ExternalServiceError as exc:
        logger.error("External service error: %s", exc)
        return _response(502, {"error": "External service unavailable"})
    except Exception:
        # Log the full traceback server-side only — never send it to the client
        request_id = getattr(context, "aws_request_id", "local")
        logger.error("Unhandled exception [%s]:\n%s", request_id, traceback.format_exc())
        return _response(500, {"error": "Internal server error", "request_id": request_id})


# ── Route handlers ────────────────────────────────────────────────────────────

def _dispatch(handler_name: str, params: dict, body: dict, event: dict, context) -> dict:

    # ── Warehouses ────────────────────────────────────────────────────────────
    if handler_name == "get_warehouses":
        ok, _ = require_role(event, ("Donor", "NGO", "Admin", "WarehouseOperator"))
        if not ok:
            return _unauthorized()
        return _response(200, repo.list_warehouses())

    # ── NGOs ──────────────────────────────────────────────────────────────────
    if handler_name == "post_ngos":
        ok, claims = require_role(event, ("NGO",))
        if not ok:
            return _unauthorized()
        sub = claims.get("user_id", "")
        if not sub:
            return _unauthenticated()
        return _response(201, create_ngo_profile(body, ngo_id=sub))

    if handler_name == "get_ngos":
        ok, _ = require_role(event, ("Admin",))
        if not ok:
            return _unauthorized()
        return _response(200, repo.list_ngos())

    if handler_name == "get_ngo_me":
        ok, claims = require_role(event, ("NGO",))
        if not ok:
            return _unauthorized()
        sub = claims.get("user_id", "")
        if not sub:
            return _unauthenticated()
        item = ngos_table.get_item(Key={"ngo_id": sub}).get("Item")
        if not item:
            return _response(404, {"error": "NGO profile not found"})
        return _response(200, item)

    if handler_name == "put_ngo_me":
        ok, claims = require_role(event, ("NGO",))
        if not ok:
            return _unauthorized()
        sub = claims.get("user_id", "")
        if not sub:
            return _unauthenticated()
        return _response(200, update_ngo_profile(body, ngo_id=sub))

    # ── Donations ─────────────────────────────────────────────────────────────
    if handler_name == "post_donations":
        ok, claims = require_role(event, ("Donor",))
        if not ok:
            return _unauthorized()
        sub = claims.get("user_id", "")
        if not sub:
            return _unauthenticated()
        # A1: donor_id comes ONLY from verified claim, never from body
        cleaned = validate_donation(body)
        cleaned["donor_id"] = sub
        pledge_id = f"PLG-{uuid.uuid4().hex[:12].upper()}"
        records = prepare_donation_records(
            payload=cleaned,
            warehouses=repo.list_warehouses(),
            distance_cache=repo.DynamoDBDistanceCache(),
        )
        created = []
        for record in records:
            record["pledge_id"] = pledge_id
            created.append(repo.create_donation(record))
        return _response(201, {"pledge_id": pledge_id, "donations": created})

    if handler_name == "get_donations":
        ok, _ = require_role(event, ("Admin",))
        if not ok:
            return _unauthorized()
        return _response(200, repo.scan_all(donations_table))

    if handler_name == "get_donations_mine":
        ok, claims = require_role(event, ("Donor",))
        if not ok:
            return _unauthorized()
        sub = claims.get("user_id", "")
        if not sub:
            return _unauthenticated()
        items = repo.scan_all(donations_table)
        ngo_map = {ngo["ngo_id"]: ngo for ngo in repo.list_ngos()}
        delivery_map = {
            delivery.get("delivery_id"): delivery
            for delivery in repo.scan_all(deliveries_table)
            if delivery.get("delivery_id")
        }
        mine = []
        for donation in items:
            if donation.get("donor_id") != sub:
                continue
            safe_donation = dict(donation)
            safe_donation["outcomes"] = [
                {
                    "ngo_id": outcome.get("ngo_id"),
                    "ngo_name": ngo_map.get(outcome.get("ngo_id"), {}).get(
                        "name", outcome.get("ngo_name", "")
                    ),
                    "district": ngo_map.get(outcome.get("ngo_id"), {}).get(
                        "district", outcome.get("district", "")
                    ),
                    "quantity": outcome.get("quantity"),
                    "delivery_id": outcome.get("delivery_id"),
                    "delivery_status": delivery_map.get(
                        outcome.get("delivery_id"), {}
                    ).get("status", ""),
                }
                for outcome in donation.get("outcomes", [])
            ]
            mine.append(safe_donation)
        return _response(200, mine)

    if handler_name == "patch_donation_receive":
        ok, claims = require_role(event, ("WarehouseOperator", "Admin"))
        if not ok:
            return _unauthorized()
        qty = body.get("received_quantity")
        if qty is None:
            raise ValueError("received_quantity is required")
        return _response(200, repo.receive_donation(params["donation_id"], int(qty)))

    # ── NGO Requests ──────────────────────────────────────────────────────────
    if handler_name == "post_requests":
        ok, claims = require_role(event, ("NGO",))
        if not ok:
            return _unauthorized()
        sub = claims.get("user_id", "")
        if not sub:
            return _unauthenticated()
        # A2: ngo_id always from Cognito sub for NGO role
        cleaned = validate_request(body)
        # Expand items dict into one request record per resource
        created = []
        for resource, qty_data in cleaned["items"].items():
            if qty_data["requested_quantity"] == 0:
                continue
            req_record = {
                "ngo_id": sub,
                "resource": resource,
                "requested_quantity": qty_data["requested_quantity"],
                "current_stock": qty_data["current_stock"],
                "people_affected": cleaned.get("people_affected") or 0,
            }
            created.append(repo.create_request(req_record))
        return _response(201, created)

    if handler_name == "get_requests":
        ok, claims = require_role(event, ("NGO", "Admin"))
        if not ok:
            return _unauthorized()
        sub = claims.get("user_id", "")
        if claims["role"] == "NGO" and not sub:
            return _unauthenticated()
        items = repo.list_requests()
        if claims["role"] == "NGO":
            items = [r for r in items if r.get("ngo_id") == sub]
        return _response(200, items)

    # ── Weather ───────────────────────────────────────────────────────────────
    if handler_name == "get_weather":
        ok, claims = require_role(event, ("NGO", "Admin"))
        if not ok:
            return _unauthorized()
        sub = claims.get("user_id", "")
        if claims["role"] == "NGO" and not sub:
            return _unauthenticated()
        ngos = repo.list_ngos()
        ngo_map = {item["ngo_id"]: item for item in ngos}
        items = repo.scan_all(weather_table)
        if claims["role"] == "NGO":
            items = [w for w in items if w.get("ngo_id") == sub]
        enriched = []
        for item in items:
            ngo = ngo_map.get(item.get("ngo_id"), {})
            enriched.append({
                **item,
                "ngo_name": ngo.get("name", ""),
                "district": ngo.get("district", ""),
                "latitude": ngo.get("latitude"),
                "longitude": ngo.get("longitude"),
            })
        return _response(200, enriched)

    # ── Admin summary ──────────────────────────────────────────────────────────
    if handler_name == "get_admin_summary":
        ok, _ = require_role(event, ("Admin",))
        if not ok:
            return _unauthorized()
        donations = repo.scan_all(donations_table)
        requests_all = repo.list_requests()
        warehouses = repo.list_warehouses()
        deliveries = repo.scan_all(deliveries_table)
        batches = repo.scan_all(batches_table)
        # supply per resource
        stock: dict[str, int] = {}
        for wh in warehouses:
            for res, inv in wh.get("inventory", {}).items():
                avail = int(inv.get("physical_stock", 0)) - int(inv.get("reserved", 0))
                stock[res] = stock.get(res, 0) + max(0, avail)
        # demand per resource
        demand: dict[str, int] = {}
        for req in requests_all:
            if req.get("status") == "OPEN":
                quantity = int(req.get("requested_quantity", 0))
                demand[req["resource"]] = demand.get(req["resource"], 0) + quantity
        # donations per resource
        donated: dict[str, int] = {}
        for d in donations:
            res = d.get("resource", "")
            donated[res] = donated.get(res, 0) + int(d.get("pledged_quantity", 0))
        supplied: dict[str, int] = {}
        for delivery in deliveries:
            if delivery.get("status") == "DELIVERED":
                resource = delivery.get("resource", "")
                supplied[resource] = supplied.get(resource, 0) + int(delivery.get("quantity", 0))
        latest_batch = max(batches, key=lambda b: b.get("created_at", ""), default=None)
        return _response(200, {
            "donors_applied": len({d["donor_id"] for d in donations}),
            "ngos_applied": len({req["ngo_id"] for req in requests_all}),
            "donations_by_resource": donated,
            "warehouse_stock_by_resource": stock,
            "demand_by_resource": demand,
            "supplied_by_resource": supplied,
            "latest_batch_id": latest_batch.get("batch_id") if latest_batch else None,
        })

    # ── Allocation ────────────────────────────────────────────────────────────
    if handler_name == "post_allocation_run":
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

    if handler_name in ("get_allocation_latest", "get_allocation_batch"):
        ok, claims = require_role(event, ("Admin", "NGO"))
        if not ok:
            return _unauthorized()
        sub = claims.get("user_id", "")
        if claims["role"] == "NGO" and not sub:
            return _unauthenticated()
        if handler_name == "get_allocation_latest":
            # Scan and return most recent batch by created_at
            from db.dynamo import batches_table
            all_batches = repo.scan_all(batches_table)
            if not all_batches:
                return _response(404, {"error": "No allocation batches found"})
            batch = max(all_batches, key=lambda b: b.get("created_at", ""))
        else:
            batch = repo.get_batch(params["batch_id"])
            if not batch:
                return _response(404, {"error": "Batch not found"})
        if claims["role"] == "NGO":
            batch["allocations"] = [a for a in batch.get("allocations", []) if a["ngo_id"] == sub]
            batch["unmet_demand"] = [u for u in batch.get("unmet_demand", []) if u["ngo_id"] == sub]
        return _response(200, batch)

    if handler_name == "post_allocation_approve":
        ok, claims = require_role(event, ("Admin",))
        if not ok:
            return _unauthorized()
        sub = claims.get("user_id", "")
        if not sub:
            return _unauthenticated()
        # A1: approved_by from verified claim only
        try:
            result = repo.approve_batch(params["batch_id"], sub)
        except ValueError as exc:
            msg = str(exc.args[0]) if exc.args else str(exc)
            if "already being approved" in msg or "already approved" in msg.lower():
                return _response(409, {"error": "Batch already approved or being approved"})
            raise
        return _response(200, result)

    # ── Relief feed ───────────────────────────────────────────────────────────
    if handler_name == "get_relief_feed":
        ok, claims = require_role(event, ("Admin",))
        if not ok:
            return _unauthorized()
        items = repo.scan_all(deliveries_table)
        warehouse_map = {item["warehouse_id"]: item for item in repo.list_warehouses()}
        ngo_map = {item["ngo_id"]: item for item in repo.list_ngos()}
        feed = []
        for delivery in items:
            warehouse = warehouse_map.get(delivery.get("warehouse_id"), {})
            ngo = ngo_map.get(delivery.get("ngo_id"), {})
            feed.append({
                "delivery_id": delivery.get("delivery_id"),
                "warehouse": {
                    "id": delivery.get("warehouse_id"),
                    "name": warehouse.get("name", ""),
                    "lat": warehouse.get("latitude"),
                    "lon": warehouse.get("longitude"),
                },
                "ngo": {
                    "id": delivery.get("ngo_id"),
                    "name": ngo.get("name", ""),
                    "lat": ngo.get("latitude"),
                    "lon": ngo.get("longitude"),
                },
                "resource": delivery.get("resource"),
                "quantity": delivery.get("quantity"),
                "status": delivery.get("status"),
                "created_at": delivery.get("created_at"),
                "dispatched_at": delivery.get("dispatched_at"),
                "delivered_at": delivery.get("delivered_at"),
            })
        return _response(200, feed)

    # ── Deliveries ────────────────────────────────────────────────────────────
    if handler_name == "get_deliveries":
        ok, claims = require_role(event, ("Admin", "WarehouseOperator", "NGO"))
        if not ok:
            return _unauthorized()
        sub = claims.get("user_id", "")
        if claims["role"] in ("NGO", "WarehouseOperator") and not sub:
            return _unauthenticated()
        items = repo.scan_all(deliveries_table)
        if claims["role"] == "NGO":
            items = [d for d in items if d.get("ngo_id") == sub]
        elif claims["role"] == "WarehouseOperator":
            items = [d for d in items if d.get("warehouse_id") == sub]
        return _response(200, items)

    if handler_name == "patch_delivery":
        ok, claims = require_role(event, ("WarehouseOperator", "Admin", "NGO"))
        if not ok:
            return _unauthorized()
        new_status = body.get("status", "")
        sub = claims.get("user_id", "")
        role = claims["role"]

        # A3: enforce allowed transitions per role
        delivery = deliveries_table.get_item(
            Key={"delivery_id": params["delivery_id"]}
        ).get("Item")
        if not delivery:
            return _response(404, {"error": "Delivery not found"})

        if role == "NGO":
            # NGO may only mark DELIVERED on their own delivery
            if delivery.get("ngo_id") != sub:
                return _unauthorized("NGO may only update its own deliveries")
            if new_status != "DELIVERED":
                return _unauthorized("NGO may only set status to DELIVERED")
        elif role == "WarehouseOperator":
            # Operator may only set DISPATCHED for deliveries from their warehouse
            if delivery.get("warehouse_id") != sub:
                return _unauthorized("WarehouseOperator may only update deliveries from their warehouse")
            if new_status != "DISPATCHED":
                return _unauthorized("WarehouseOperator may only set status to DISPATCHED")

        updated = update_delivery_status(
            delivery_id=params["delivery_id"],
            new_status=new_status,
            updated_by=sub or "user",
        )
        return _response(200, updated)

    # Should never reach here if _ROUTES is complete
    return _response(404, {"error": f"Handler {handler_name!r} not implemented"})
