import json
from types import SimpleNamespace

import boto3
from moto import mock_aws


def _load_backend():
    from db import repositories as repo
    from handler import lambda_handler
    return repo, lambda_handler


def _event(method, path, role, sub, body=None):
    return {
        "httpMethod": method,
        "path": path,
        "body": json.dumps(body) if body is not None else None,
        "requestContext": {
            "authorizer": {
                "claims": {"sub": sub, "custom:role": role},
            },
        },
    }


def _table(dynamodb, name, partition_key, sort_key=None):
    keys = [{"AttributeName": partition_key, "KeyType": "HASH"}]
    attributes = [{"AttributeName": partition_key, "AttributeType": "S"}]
    if sort_key:
        keys.append({"AttributeName": sort_key, "KeyType": "RANGE"})
        attributes.append({"AttributeName": sort_key, "AttributeType": "S"})
    return dynamodb.create_table(
        TableName=name,
        KeySchema=keys,
        AttributeDefinitions=attributes,
        BillingMode="PAY_PER_REQUEST",
    )


def test_second_batch_approval_returns_409(monkeypatch):
    with mock_aws():
        repo, lambda_handler = _load_backend()
        dynamodb = boto3.resource("dynamodb", region_name="us-east-1")
        batches = _table(dynamodb, "AllocationBatches", "batch_id")
        ngos = _table(dynamodb, "NGOs", "ngo_id")
        batches.put_item(Item={
            "batch_id": "batch-1",
            "status": "PENDING_ADMIN_APPROVAL",
            "allocations": [],
        })
        monkeypatch.setattr(repo, "batches_table", batches)
        monkeypatch.setattr(repo, "ngos_table", ngos)
        context = SimpleNamespace(aws_request_id="request-1")

        first = lambda_handler(
            _event("POST", "/allocation/batch-1/approve", "Admin", "admin-1"),
            context,
        )
        second = lambda_handler(
            _event("POST", "/allocation/batch-1/approve", "Admin", "admin-1"),
            context,
        )

        assert first["statusCode"] == 200
        assert second["statusCode"] == 409
        assert json.loads(second["body"]) == {
            "error": "Batch already approved or being approved"
        }


def test_receiving_donation_twice_adds_stock_once(monkeypatch):
    with mock_aws():
        repo, _ = _load_backend()
        dynamodb = boto3.resource("dynamodb", region_name="us-east-1")
        donations = _table(dynamodb, "Donations", "donation_id")
        warehouses = _table(dynamodb, "Warehouses", "warehouse_id")
        donations.put_item(Item={
            "donation_id": "donation-1",
            "status": "PLEDGED",
            "resource": "blankets",
            "assigned_warehouse_id": "warehouse-1",
        })
        warehouses.put_item(Item={
            "warehouse_id": "warehouse-1",
            "inventory": {"blankets": {"physical_stock": 0, "reserved": 0}},
        })
        monkeypatch.setattr(repo, "donations_table", donations)
        monkeypatch.setattr(repo, "warehouses_table", warehouses)

        first = repo.receive_donation("donation-1", 3)
        second = repo.receive_donation("donation-1", 3)
        stock = warehouses.get_item(Key={"warehouse_id": "warehouse-1"})["Item"]

        assert first["remaining_quantity"] == 3
        assert second["remaining_quantity"] == 3
        assert stock["inventory"]["blankets"]["physical_stock"] == 3


def test_donation_pledge_creates_each_positive_resource(monkeypatch):
    with mock_aws():
        repo, lambda_handler = _load_backend()
        import handler as api_handler

        payload = {
            "name": "Donor",
            "phone": "9876543210",
            "address": {
                "street": "1 Example Road",
                "locality": "Central",
                "city": "Guwahati",
                "district": "Kamrup",
                "state": "Assam",
                "pincode": "781001",
            },
            "collection_mode": "DROP_OFF",
            "items": {
                "blankets": 2,
                "warm_clothes": 0,
                "tarpaulin_sheets": 3,
            },
        }
        monkeypatch.setattr(repo, "list_warehouses", lambda: [])
        monkeypatch.setattr(
            api_handler,
            "prepare_donation_records",
            lambda payload, warehouses, distance_cache: [
                {
                    "donor_id": payload["donor_id"],
                    "resource": resource,
                    "pledged_quantity": quantity,
                }
                for resource, quantity in payload["items"].items()
                if quantity > 0
            ],
        )
        created = []
        monkeypatch.setattr(
            repo,
            "create_donation",
            lambda item: created.append(dict(item)) or item,
        )

        response = lambda_handler(
            _event("POST", "/donations", "Donor", "donor-1", payload),
            SimpleNamespace(aws_request_id="request-donation"),
        )
        body = json.loads(response["body"])

        assert response["statusCode"] == 201
        assert [item["resource"] for item in created] == [
            "blankets",
            "tarpaulin_sheets",
        ]
        assert len({item["pledge_id"] for item in created}) == 1
        assert all(item["donor_id"] == "donor-1" for item in created)
        assert body["pledge_id"] == created[0]["pledge_id"]


def test_request_submission_keeps_one_open_record_per_resource(monkeypatch):
    with mock_aws():
        repo, _ = _load_backend()
        dynamodb = boto3.resource("dynamodb", region_name="us-east-1")
        requests = _table(dynamodb, "NGORequests", "request_id")
        monkeypatch.setattr(repo, "requests_table", requests)

        first = repo.create_request({
            "ngo_id": "ngo-1",
            "resource": "blankets",
            "requested_quantity": 5,
            "current_stock": 0,
        })
        second = repo.create_request({
            "ngo_id": "ngo-1",
            "resource": "blankets",
            "requested_quantity": 8,
            "current_stock": 1,
        })

        assert first["request_id"] == second["request_id"]
        assert len(repo.list_requests()) == 1
        assert repo.list_requests()[0]["requested_quantity"] == 8


def test_batch_attribution_consumes_received_donations_fifo(monkeypatch):
    with mock_aws():
        repo, _ = _load_backend()
        dynamodb = boto3.resource("dynamodb", region_name="us-east-1")
        donations = _table(dynamodb, "Donations", "donation_id")
        for donation_id, created_at, quantity in (
            ("donation-old", "2026-01-01T00:00:00Z", 2),
            ("donation-next", "2026-01-02T00:00:00Z", 4),
            ("donation-new", "2026-01-03T00:00:00Z", 5),
        ):
            donations.put_item(Item={
                "donation_id": donation_id,
                "status": "RECEIVED",
                "resource": "blankets",
                "assigned_warehouse_id": "warehouse-1",
                "received_quantity": quantity,
                "remaining_quantity": quantity,
                "created_at": created_at,
            })
        monkeypatch.setattr(repo, "donations_table", donations)
        delivery = {
            "delivery_id": "delivery-1",
            "ngo_id": "ngo-1",
        }

        repo._attribute_donation_outcomes(
            warehouse_id="warehouse-1",
            resource="blankets",
            quantity=5,
            delivery=delivery,
            ngo={"name": "Relief NGO", "district": "Kamrup"},
        )

        old = donations.get_item(Key={"donation_id": "donation-old"})["Item"]
        next_donation = donations.get_item(Key={"donation_id": "donation-next"})["Item"]
        new = donations.get_item(Key={"donation_id": "donation-new"})["Item"]
        assert old["remaining_quantity"] == 0
        assert next_donation["remaining_quantity"] == 1
        assert new["remaining_quantity"] == 5
        assert old["outcomes"][0]["quantity"] == 2
        assert next_donation["outcomes"][0] == {
            "ngo_id": "ngo-1",
            "ngo_name": "Relief NGO",
            "district": "Kamrup",
            "quantity": 3,
            "delivery_id": "delivery-1",
        }


def test_ngo_can_only_read_its_own_requests(monkeypatch):
    with mock_aws():
        repo, lambda_handler = _load_backend()
        monkeypatch.setattr(
            repo,
            "list_requests",
            lambda: [
                {"request_id": "request-a", "ngo_id": "ngo-a"},
                {"request_id": "request-b", "ngo_id": "ngo-b"},
            ],
        )

        response = lambda_handler(
            _event("GET", "/requests", "NGO", "ngo-a"),
            SimpleNamespace(aws_request_id="request-2"),
        )

    assert response["statusCode"] == 200
    assert json.loads(response["body"]) == [
        {"request_id": "request-a", "ngo_id": "ngo-a"}
    ]


def test_donor_outcomes_exclude_ngo_phone(monkeypatch):
    with mock_aws():
        repo, lambda_handler = _load_backend()
        monkeypatch.setattr(
            repo,
            "scan_all",
            lambda table: [{
                "donation_id": "donation-1",
                "donor_id": "donor-1",
                "outcomes": [{
                    "ngo_id": "ngo-1",
                    "ngo_phone": "NGO_PHONE_PLACEHOLDER",
                    "quantity": 2,
                    "delivery_id": "delivery-1",
                }],
            }],
        )
        monkeypatch.setattr(
            repo,
            "list_ngos",
            lambda: [{
                "ngo_id": "ngo-1",
                "name": "Relief NGO",
                "district": "Kamrup",
                "phone": "NGO_PHONE_PLACEHOLDER",
            }],
        )

        response = lambda_handler(
            _event("GET", "/donations/mine", "Donor", "donor-1"),
            SimpleNamespace(aws_request_id="request-4"),
        )
        body = response["body"]

        assert response["statusCode"] == 200
        assert "NGO_PHONE_PLACEHOLDER" not in body
        assert '"ngo_name": "Relief NGO"' in body
        assert '"district": "Kamrup"' in body


def test_server_error_response_contains_no_url_or_key(monkeypatch):
    with mock_aws():
        repo, lambda_handler = _load_backend()
        monkeypatch.setattr(
            repo,
            "list_warehouses",
            lambda: (_ for _ in ()).throw(
                RuntimeError("https://example.invalid/path?apiKey=YOUR_KEY_HERE")
            ),
        )

        response = lambda_handler(
            _event("GET", "/warehouses", "Admin", "admin-1"),
            SimpleNamespace(aws_request_id="request-3"),
        )
        body = response["body"]

        assert response["statusCode"] == 500
        assert "Internal server error" in body
        assert "request-3" in body
        assert "https://" not in body
        assert "YOUR_KEY_HERE" not in body
