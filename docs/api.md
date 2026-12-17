# Warm Share – API Contract v0.1

> **Status:** draft for review — agree field names before building.  
> Base URL: `https://api.warm-share.example.com` (TBD — Devii to confirm once deployed).  
> All requests and responses are `application/json`.  
> Auth: Bearer token in `Authorization` header (Cognito JWT — TBD).

---

## Donations

### POST /donations
Donor submits a pledge.

**Request**
```json
{
  "donorId": "d1",
  "items": {
    "blankets": 50,
    "warmClothes": 30,
    "tarpaulin": 10
  },
  "location": { "lat": 26.14, "lng": 91.73 },
  "contact": "98xxxxxx"
}
```

**Response `201`**
```json
{
  "donationId": "don_123",
  "status": "pledged",
  "createdAt": "2026-12-17T08:00:00Z"
}
```

**Status values:** `pledged` → `confirmed` → `received`

---

### GET /donations
Returns all donations (admin) or the calling donor's donations (donor role).

**Response `200`**
```json
[
  {
    "donationId": "don_123",
    "donorId": "d1",
    "items": { "blankets": 50, "warmClothes": 30, "tarpaulin": 10 },
    "status": "pledged",
    "createdAt": "2026-12-17T08:00:00Z"
  }
]
```

---

## Requests

### POST /requests
NGO submits a resource request.

**Request**
```json
{
  "ngoId": "n1",
  "ngoName": "Guwahati Relief Trust",
  "resource": "blankets",
  "required": 120,
  "urgency": "high",
  "peopleAffected": 300,
  "location": { "lat": 26.18, "lng": 91.75 }
}
```

**`urgency` values:** `low` | `medium` | `high`

**Response `201`**
```json
{
  "requestId": "req_456",
  "status": "open",
  "createdAt": "2026-12-17T07:00:00Z"
}
```

---

### GET /requests
Returns all open requests (visible to NGOs and admin).

**Response `200`**
```json
[
  {
    "requestId": "req_456",
    "ngoId": "n1",
    "ngoName": "Guwahati Relief Trust",
    "resource": "blankets",
    "required": 120,
    "urgency": "high",
    "peopleAffected": 300,
    "status": "open",
    "createdAt": "2026-12-17T07:00:00Z"
  }
]
```

---

## Allocation

### GET /allocation/{batchId}
Returns a proposed or confirmed allocation batch. Use `batchId=latest` to get the most recent batch.

**Response `200`**
```json
{
  "batchId": "b1",
  "status": "proposed",
  "createdAt": "2026-12-17T09:00:00Z",
  "allocations": [
    {
      "ngoId": "n1",
      "ngoName": "Guwahati Relief Trust",
      "resource": "blankets",
      "quantity": 40,
      "unmetDemand": 80
    }
  ]
}
```

**`status` values:** `proposed` → `confirmed`

---

### POST /allocation/{batchId}/confirm
Admin confirms a proposed allocation batch, triggering fulfilment.

**Request body:** empty (`{}`)

**Response `200`**
```json
{
  "batchId": "b1",
  "status": "confirmed"
}
```

**Errors**
| Code | Meaning |
|------|---------|
| `404` | `batchId` not found |
| `409` | Batch is already confirmed |

---

## Open questions for Devii

1. Does `GET /donations` filter by caller identity, or does the backend expect a `?donorId=` query param?
2. What triggers a new allocation batch — a scheduled job, a manual admin action, or both?
3. Is `batchId=latest` a real value the backend supports, or should the frontend call a separate `GET /allocation` list endpoint first?
4. What does the allocation algorithm use for priority — `urgency`, `peopleAffected`, first-come-first-served, or a combination?
