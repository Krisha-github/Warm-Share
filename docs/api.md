# Warm Share API v0.2

All request and response bodies use JSON. Send a Cognito **ID token** in the
`Authorization` header:

```http
Authorization: Bearer <cognito-id-token>
Content-Type: application/json
```

The API Gateway Cognito authorizer verifies the token. The backend reads the
verified `sub` claim as the donor or NGO identity; clients must not send
`donor_id` or `ngo_id` as identity fields. Role values are `Donor`, `NGO`,
`Admin`, and `WarehouseOperator`, provided by the `custom:role` claim.

Resource names are `blankets`, `warm_clothes`, and `tarpaulin_sheets`.
Quantities are non-negative integers. Public error bodies do not include
exception details, URLs, or credentials.

## Donations

### `POST /donations` — Donor

Creates one pledge and one donation record for each resource with a quantity
greater than zero. All records share a `pledge_id`.

```json
{
  "name": "Donor Name",
  "phone": "9876543210",
  "address": {
    "street": "12 Example Road",
    "locality": "Central",
    "city": "Guwahati",
    "district": "Kamrup",
    "state": "Assam",
    "pincode": "781001"
  },
  "collection_mode": "DROP_OFF",
  "items": {
    "blankets": 5,
    "warm_clothes": 0,
    "tarpaulin_sheets": 2
  }
}
```

`collection_mode` is `DROP_OFF` or `PICKUP`.

### `GET /donations/mine` — Donor

Returns the caller's donations. Each donation contains an `outcomes` array
with allocation details (`ngo_id`, `ngo_name`, `district`, `quantity`, and
`delivery_id`, and `delivery_status`). NGO phone numbers are never included.

### `GET /donations` — Admin

Returns all donation records, including donor information for administration.

### `PATCH /donations/{donation_id}/receive` — WarehouseOperator or Admin

Marks a pledge received and adds the quantity to warehouse stock. The first
successful receipt sets `remaining_quantity` to `received_quantity`; repeated
receipt calls do not add stock again.

```json
{ "received_quantity": 5 }
```

## NGO profiles and requests

### `POST /ngos` — NGO

Creates the caller's profile. The server sets `ngo_id` from the ID token.
Request fields are `name`, `phone`, and an `address` object with `street`,
`locality`, `city`, `district`, `state`, and `pincode`.

### `GET /ngos/me` and `PUT /ngos/me` — NGO

Read or update the caller's profile. `PUT` accepts the same profile fields.

### `GET /ngos` — Admin

Returns NGO profiles.

### `POST /requests` — NGO

Creates or updates one OPEN request per caller and resource. The server sets
`ngo_id` from the ID token.

```json
{
  "people_affected": 120,
  "items": {
    "blankets": { "requested_quantity": 50, "current_stock": 4 },
    "warm_clothes": { "requested_quantity": 0, "current_stock": 0 },
    "tarpaulin_sheets": { "requested_quantity": 20, "current_stock": 2 }
  }
}
```

### `GET /requests` — NGO or Admin

NGOs receive only their own requests. Admins receive all requests. Request
records do not include donor data.

## Weather and administration

### `GET /weather` — NGO or Admin

Returns weather records with `ngo_name`, `district`, `latitude`, and
`longitude`. NGOs receive only their own records.

### `GET /admin/summary` — Admin

Returns `donors_applied`, `ngos_applied`, `donations_by_resource`,
`warehouse_stock_by_resource`, `demand_by_resource`,
`supplied_by_resource`, and `latest_batch_id`. Demand is outstanding open
request quantity summed from open requests. Supplied quantity counts
deliveries marked `DELIVERED`.

## Allocation

### `POST /allocation/run` — Admin

Runs allocation and creates a batch with status `PENDING_ADMIN_APPROVAL`.

### `GET /allocation/latest` and `GET /allocation/{batch_id}` — Admin or NGO

Returns the latest batch or the requested batch. NGO responses contain only
that NGO's allocations and unmet demand.

### `POST /allocation/{batch_id}/approve` — Admin

Approves a pending batch, reserves stock, creates deliveries, and attributes
received donations FIFO by warehouse and resource. A second approval returns
`409 Conflict`.

## Deliveries

### `GET /relief-feed` — Admin

Returns deliveries with `delivery_id`, `warehouse` (`id`, `name`, `lat`,
`lon`), `ngo` (`id`, `name`, `lat`, `lon`), `resource`, `quantity`, `status`,
`created_at`, `dispatched_at`, and `delivered_at`.

### `GET /deliveries` — Admin, WarehouseOperator, or NGO

Returns all deliveries to Admins, deliveries for the operator's warehouse to
WarehouseOperators, and deliveries for the caller's NGO to NGOs.

### `PATCH /deliveries/{delivery_id}` — Admin, WarehouseOperator, or NGO

```json
{ "status": "DISPATCHED" }
```

WarehouseOperators may only set `DISPATCHED` for their own warehouse. NGOs may
only set `DELIVERED` for their own deliveries. Admins may perform either
transition. Allowed transitions are `READY_FOR_DISPATCH` → `DISPATCHED` →
`DELIVERED`.

## Common responses

| Status | Meaning |
| --- | --- |
| `200` | Request succeeded |
| `201` | Resource created |
| `400` | Invalid request |
| `401` | Authentication required |
| `403` | Role or ownership is insufficient |
| `404` | Route or resource not found |
| `409` | Batch is already approved or being approved |
| `502` | External service unavailable |
| `500` | Internal server error; includes a `request_id` |
