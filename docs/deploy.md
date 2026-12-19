# Warm Share deployment guide

## DynamoDB

Create these nine tables in the Lambda region. Use on-demand capacity for the
initial deployment, encryption at rest, point-in-time recovery, and a
least-privilege table policy.

| Table | Partition key | Sort key | Indexes / notes |
| --- | --- | --- | --- |
| `Users` | `user_id` (reserved; currently unused by the handler) | — | No secondary indexes |
| `Warehouses` | `warehouse_id` | — | No secondary indexes |
| `NGOs` | `ngo_id` | — | No secondary indexes |
| `Donations` | `donation_id` | — | No secondary indexes |
| `NGORequests` | `request_id` | — | No secondary indexes |
| `WeatherRecords` | `ngo_id` | `forecast_date` | No secondary indexes |
| `DistanceCache` | `route_key` | — | Enable TTL on numeric `expires_at`; no secondary indexes |
| `AllocationBatches` | `batch_id` | — | No secondary indexes |
| `Deliveries` | `delivery_id` | — | No secondary indexes |

The current backend uses paginated `Scan` operations (`scan_all`) for table
lists and filters. It does not use any DynamoDB secondary indexes; do not
create GSIs unless the implementation is changed to query them. The
`DistanceCache` table's TTL setting removes expired cache items asynchronously.

Set table names to the defaults above or configure the corresponding
environment-variable overrides:
`USERS_TABLE`, `WAREHOUSES_TABLE`, `NGOS_TABLE`, `DONATIONS_TABLE`,
`REQUESTS_TABLE`, `WEATHER_TABLE`, `DISTANCE_CACHE_TABLE`, `BATCHES_TABLE`,
and `DELIVERIES_TABLE`.

## Lambda

- Runtime: Python 3.12.
- Memory: 512 MB.
- Timeout: 29 seconds (keep the API Gateway integration timeout in mind).
- Handler: `handler.lambda_handler` from the backend deployment package.
- Package the backend dependencies with the Lambda artifact.
- Allow outbound HTTPS access for the configured Geoapify, OpenRouteService,
  and Open-Meteo calls.

Configure these values in **Lambda → Configuration → Environment variables**
in the AWS console. Never put real credentials in source, documentation,
scripts, or frontend configuration.

- `GEOAPIFY_API_KEY` — secret; set only in the Lambda console.
- `ORS_API_KEY` — secret; set only in the Lambda console.
- `ALLOWED_ORIGIN` — exact production frontend origin; never `*`.
- `AWS_REGION` — optional when the Lambda's region is the intended DynamoDB
  region.
- The nine table-name overrides above, if not using default table names.
- Optional allocation settings: `PENALTY_B`, `H3_RESOLUTION`, `INITIAL_K`,
  and `MAX_EXPANSIONS`.

Do not expose `GEOAPIFY_API_KEY` or `ORS_API_KEY` through Vite variables or
browser code.

## Cognito and API Gateway

1. Configure a Cognito user pool and an app client without a client secret for
   browser sign-in.
2. Add the custom string attribute `role`. Configure `custom:role` as
   **read-only for the app client**; assign or change roles only through an
   administrator-controlled Cognito operation.
3. Configure the app to request an ID token. The API trusts `sub` and
   `custom:role` only after API Gateway has validated the token.
4. Create an API Gateway Cognito/JWT authorizer for the user pool and require
   it for all routes except `OPTIONS`. Do not accept identity or role values
   from request bodies or query parameters.
5. Configure API and stage throttling (rate and burst limits) and enable
   access logging with request IDs. Avoid logging authorization headers,
   tokens, or request bodies containing donor contact information.
6. Configure CORS for the exact `ALLOWED_ORIGIN`; allow `GET`, `POST`, `PUT`,
   `PATCH`, and `OPTIONS`, and the `Content-Type` and `Authorization` headers.
   Keep the Lambda CORS origin and API Gateway CORS configuration aligned.
7. Grant API Gateway permission to invoke only this Lambda and these API
   routes/stages.

## Lambda IAM permissions

Use an execution role scoped to the nine table ARNs in this deployment.
Grant only the DynamoDB actions used by the handler: `GetItem`, `PutItem`,
`UpdateItem`, and `Scan`. Do not grant `DeleteItem`, table creation, or
wildcard resources. No GSI permissions are needed. Restrict CloudWatch Logs
permissions to the function's log group. Keep external API credentials in
Lambda environment configuration or a managed secret store, and grant access
only to the runtime that needs them.

## End-to-end smoke test

Use a non-production user pool, test data, and a frontend origin set in
`ALLOWED_ORIGIN`. Obtain ID tokens through the normal Cognito sign-in flow;
never paste tokens into source files or commit them.

1. Verify an allowed-origin preflight succeeds and a disallowed origin is not
   granted CORS access.
2. Sign in as each role and confirm unauthenticated calls return `401` and
   role-restricted calls return `403`.
3. As an NGO, create and update `/ngos/me`; submit a multi-resource
   `/requests` body twice and verify there is only one OPEN request per
   resource. Confirm `/requests` does not expose donor information and another
   NGO cannot read the caller's records.
4. As a donor, post multiple positive resource quantities to `/donations`.
   Confirm one record is created per positive resource, with a shared
   `pledge_id`, and `/donations/mine` returns only that donor's records.
5. As a WarehouseOperator, receive a donation twice. Verify the second call
   does not add stock a second time; verify an operator cannot dispatch from
   another warehouse.
6. Confirm `/weather` includes NGO name, district, latitude, and longitude,
   and that NGO users see only their own weather records.
7. As Admin, check `/donations`, `/ngos`, `/admin/summary`, and
   `/relief-feed`. Verify the summary has every documented field and the feed
   includes warehouse and NGO labels/coordinates.
8. Run `/allocation/run`, inspect `/allocation/latest`, approve the batch,
   and approve it again. The second approval must return `409`; verify FIFO
   donation outcomes and matching `delivery_id` values in `/donations/mine`.
9. Dispatch a delivery as its WarehouseOperator and mark it delivered as its
   NGO. Verify each role cannot perform the other role's transition and that
   donor views contain no NGO phone number.
10. Send malformed input and trigger a controlled server error. Confirm
    responses contain no URL, key, traceback, or exception text; a `500`
    includes only the generic error and a request ID.
