# Sunphora API Documentation

Base URL: `http://localhost:4000/api/v1`

Interactive documentation: `http://localhost:4000/api/docs`  
OpenAPI JSON: `http://localhost:4000/api/docs.json`

## 1. Conventions

### Response envelope

Success:

```json
{ "success": true, "data": {}, "meta": {} }
```

Error:

```json
{ "success": false, "error": { "code": "FORBIDDEN", "message": "You do not have permission", "details": [] } }
```

List endpoints return `data` as an array and pagination in `meta`:

```json
{
  "page": 1,
  "limit": 20,
  "total": 42,
  "totalPages": 3,
  "hasNext": true,
  "hasPrev": false
}
```

### Authentication

- `POST /auth/login` sets two HttpOnly cookies: `sunphora_access` (15 minutes) and `sunphora_refresh` (7 days).
- Send cookies with `credentials: 'include'`.
- `POST /auth/refresh` rotates both cookies.
- The API also accepts `Authorization: Bearer <accessToken>` where a non-cookie client is used.
- Mutating requests with an `Origin` header must come from an allowed origin.

### Money and time

- All monetary fields are integer paise, suffixed `Paise`.
- Dates are ISO-8601 UTC strings.
- Analytics ranges accept `from` and `to` ISO dates, or `range` values such as `7d`, `30d`, `90d` where supported.

### Common errors

| Code | HTTP | Meaning |
| --- | --- | --- |
| `UNAUTHORIZED` | 401 | Missing or invalid session |
| `FORBIDDEN` | 403 | Role or ownership check failed |
| `NOT_FOUND` | 404 | Resource does not exist |
| `CONFLICT` | 409 | Duplicate or conflicting state |
| `VALIDATION_ERROR` | 422 | Request schema validation failed |
| `RATE_LIMITED` | 429 | Too many requests |
| `INVALID_TRANSITION` | 400 | Illegal maintenance state move |
| `DOWN_PAYMENT_REQUIRED` | 400 | Financing down payment below plan minimum |

## 2. Authentication and users

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Register as farmer or owner |
| POST | `/auth/login` | Public | Sign in and set cookies |
| POST | `/auth/refresh` | Cookie | Rotate session |
| POST | `/auth/logout` | Any | Clear cookies and audit logout |
| GET | `/auth/me` | Any | Current profile |
| PATCH | `/auth/me` | Any | Update name, phone, address |
| POST | `/auth/change-password` | Any | Change password |
| GET | `/users` | Admin, Finance, Owner | List users |
| GET | `/users/options` | Any authenticated | Selectable owners, farmers, technicians |
| POST | `/users` | Admin | Create a user |
| GET | `/users/:id` | Admin, Finance, Owner | User detail |
| PATCH | `/users/:id` | Admin | Update role, status, details |
| POST | `/users/:id/reset-password` | Admin | Reset a password |

Login request:

```json
{ "email": "owner@sunphora.test", "password": "Sunphora@2026" }
```

## 3. Installations

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| GET | `/installations` | Any | Scoped list with filters |
| POST | `/installations` | Admin, Owner | Register installation |
| GET | `/installations/:id` | Any with access | Detail, sensors, health, alerts, schedules |
| PATCH | `/installations/:id` | Admin, Owner | Update |
| POST | `/installations/:id/deactivate` | Admin, Owner | Deactivate (cancels open maintenance, resolves open alerts, marks sensors offline) |
| POST | `/installations/:id/activate` | Admin, Owner | Reactivate installation |
| DELETE | `/installations/:id/permanent` | Admin, Owner | Permanently delete installation and related operational records (blocked if financing records exist) |
| DELETE | `/installations/:id` | Admin, Owner | Deactivate (compatibility alias) |
| POST | `/installations/:id/assign-users` | Admin, Owner | Assign owner or farmer |
| GET | `/installations/:id/sensors` | Any with access | Sensors and latest values |
| GET | `/installations/:id/readings` | Any with access | History (`sensorType`, `from`, `to`, `limit`, `bucket=raw|hour|day`) |
| POST | `/installations/:id/simulate` | Admin, Owner | Force one simulator tick |
| GET | `/installations/:id/simulation/history` | Any with access | Scenario changes |
| PUT | `/installations/:id/simulation` | Admin, Owner | Set scenario |
| PATCH | `/installations/:id/simulation/enabled` | Admin, Owner | Enable or disable simulation |

Create installation:

```json
{
  "name": "Baramati Onion Cold Storage",
  "type": "COLD_STORAGE",
  "farmer": "<userId>",
  "location": {
    "village": "Baramati",
    "district": "Pune",
    "state": "Maharashtra",
    "latitude": 18.1516,
    "longitude": 74.5814
  },
  "installedAt": "2025-01-15T00:00:00.000Z",
  "capacityKwp": 7.5,
  "coldStorage": {
    "capacityTonnes": 18,
    "product": "Onion",
    "minTemperature": 2,
    "maxTemperature": 8,
    "minHumidity": 55,
    "maxHumidity": 85
  }
}
```

List filters: `page`, `limit`, `type`, `status`, `district`, `state`, `owner`, `farmer`, `active`, `search`, `sort`.

## 4. Telemetry

### HTTP ingestion

`POST /telemetry/ingest`

Authentication: `x-service-key: <SIM_SERVICE_KEY>` or a signed-in admin/owner with access to the installation.

```json
{
  "installationId": "<installationId>",
  "source": "SIMULATED",
  "scenario": "HIGH_TEMPERATURE",
  "readings": [
    { "sensorType": "TEMPERATURE", "value": 10.4, "recordedAt": "2026-01-01T10:00:00.000Z" },
    { "sensorType": "HUMIDITY", "value": 72 },
    { "sensorType": "DOOR", "value": 0 }
  ]
}
```

Response:

```json
{
  "success": true,
  "data": { "inserted": 3, "alertsCreated": 1, "status": "CRITICAL" }
}
```

Rules:

- At most 500 readings per request.
- Invalid sensor types and non-finite values are dropped.
- Future timestamps are clamped to server time.
- Water pump flow and pump status accumulate litres and operating hours using elapsed time capped at 10 minutes.

### Live updates

Socket.IO namespace: `/` with cookie or `auth.token` authentication. Rooms:

- `user:<userId>` - personal notifications, assignments
- `role:<ROLE>` - role broadcasts
- `installation:<installationId>` - readings, alerts, status

Events include `readings:new`, `alert:new`, `alert:resolved`, `installation:status`, `maintenance:new`, `maintenance:assigned`, `maintenance:updated`, `notification:new`. Clients may emit `installation:join` and `installation:leave`.

## 5. Alerts

| Method | Path | Description |
| --- | --- | --- |
| GET | `/alerts` | Scoped list plus `summary` counts, filters `status`, `severity`, `installation`, `ruleKey`, `search` |
| GET | `/alerts/:id` | Detail |
| POST | `/alerts/:id/acknowledge` | Acknowledge with optional note |
| POST | `/alerts/:id/resolve` | Resolve with optional note |
| POST | `/alerts/bulk-acknowledge` | Body `{ ids: [...], note }` |

## 6. Maintenance

| Method | Path | Description |
| --- | --- | --- |
| GET | `/maintenance` | Scoped list (`status`, `priority`, `source`, `installation`, `technician`, `mine`, `search`) |
| POST | `/maintenance` | Raise request |
| GET | `/maintenance/:id` | Request, service record and assignments |
| POST | `/maintenance/:id/assign` | Assign technician |
| PATCH | `/maintenance/:id/status` | Transition status |
| GET | `/maintenance/:id/record` | Service record |
| PUT | `/maintenance/:id/record` | Upsert service record |
| GET | `/maintenance/schedules` | Service schedules with due information |
| POST | `/maintenance/schedules` | Create schedule |
| PATCH | `/maintenance/schedules/:id` | Update schedule |

Status transitions:

```
OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED
OPEN/ASSIGNED/IN_PROGRESS -> CANCELLED
RESOLVED -> IN_PROGRESS (reopen)
```

Resolving requires resolution notes. Cancelling requires a reason.

## 7. Financing

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| GET | `/financing/plans` | Any | Active/inactive plans |
| POST | `/financing/plans` | Admin, Finance | Create plan |
| PATCH | `/financing/plans/:id` | Admin, Finance | Update plan |
| GET | `/financing/loans` | Scoped | Applications (`status`, `farmer`, `installation`, `search`) |
| POST | `/financing/loans` | Farmer | Apply |
| GET | `/financing/loans/:id` | Scoped | Application, schedule, payments, subsidy |
| POST | `/financing/loans/:id/review` | Admin, Finance | `UNDER_REVIEW`, `APPROVE`, `REJECT` |
| GET | `/financing/payments` | Scoped | Payments |
| POST | `/financing/payments` | Admin, Finance | Record payment |
| GET | `/financing/subsidies` | Scoped | Subsidy records |

Apply:

```json
{
  "installationId": "<id>",
  "planId": "<id>",
  "equipmentCostPaise": 2800000,
  "requestedAmountPaise": 2400000,
  "downPaymentPaise": 500000,
  "purpose": "Compressor upgrade",
  "documents": [{ "name": "Land record", "note": "7/12 extract" }]
}
```

Approve:

```json
{ "action": "APPROVE", "approvedAmountPaise": 2200000, "notes": "Verified" }
```

## 8. Analytics

All endpoints are scoped by role and accept `from`, `to`, or `range`.

- `GET /analytics/dashboard` - counts, status mix, energy, water, alerts, maintenance, finance summaries
- `GET /analytics/energy` - solar generation and consumption buckets
- `GET /analytics/water` - pumped litres and operating hours
- `GET /analytics/maintenance` - volume, status, priorities, resolution times, costs
- `GET /analytics/finance` - disbursed, outstanding, subsidies, collection
- `GET /analytics/installations` - per-installation comparison

## 9. Reports

| Path | Format | Content |
| --- | --- | --- |
| GET `/reports/installations.csv` | CSV | Installation register |
| GET `/reports/alerts.csv` | CSV | Alert history |
| GET `/reports/maintenance.csv` | CSV | Maintenance requests and costs |
| GET `/reports/usage.csv` | CSV | Energy and water usage |
| GET `/reports/loans.csv` | CSV | Loan applications |
| GET `/reports/payments.csv` | CSV | Payments |
| GET `/reports/installations/:id.pdf` | PDF | Installation summary report |

CSV files include a UTF-8 BOM for Excel compatibility. Responses set `Content-Disposition`.

## 10. Notifications

| Method | Path | Description |
| --- | --- | --- |
| GET | `/notifications` | Paginated list (`category`, `unread`, `page`, `limit`) |
| GET | `/notifications/unread-count` | Unread badge count |
| POST | `/notifications/:id/read` | Mark one read |
| POST | `/notifications/read-all` | Mark all read |

## 11. Administration

| Method | Path | Description |
| --- | --- | --- |
| GET | `/admin/settings` | All system settings |
| PUT | `/admin/settings` | Update editable settings |
| POST | `/admin/settings/:key/reset` | Reset a setting |
| GET | `/admin/fault-rules` | Fault rule configuration |
| GET | `/admin/fault-rules/:key` | Single rule |
| PATCH | `/admin/fault-rules/:key` | Update threshold, duration, severity, auto maintenance |
| POST | `/admin/fault-rules/:key/reset` | Reset rule |
| GET | `/admin/audit-logs` | Audit trail (`action`, `entityType`, `userId`, `from`, `to`, `search`) |
| GET | `/admin/system` | Database, memory, MQTT and simulator status |

## 12. Simulation

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| GET | `/simulation/catalog` | Any | Available scenarios and descriptions |
| GET | `/simulation/status` | Admin | Running state and interval |
| POST | `/simulation/start` | Admin | Start in-process simulation |
| POST | `/simulation/stop` | Admin | Stop simulation |
| POST | `/simulation/tick` | Admin | Run one tick for all installations |

Scenarios: `NORMAL`, `HIGH_TEMPERATURE`, `LOW_BATTERY`, `DOOR_OPEN`, `COOLING_FAILURE`, `PUMP_FAILURE`, `LOW_FLOW`, `MOTOR_OVERHEAT`, `LOW_SOLAR`, `SENSOR_FAILURE`.

## 13. Health

`GET /health` returns service status without authentication.
