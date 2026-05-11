# REPAIROO API Specification

Base path: `/api/v1`
Transport: HTTPS only
Auth: JWT access token + refresh token after triple-field login
Tenant routing: `shopIdentifier` during login, `tenantId` claim after login
Idempotency: required for tenant creation, POS completion, payment recording, PO receiving, stock adjustment, and refund endpoints through `Idempotency-Key`
Localization: `Accept-Language: en|ar`; all responses include `meta.locale` and `meta.direction`

## Response Envelope

```json
{
  "data": {},
  "meta": { "requestId": "req_123", "locale": "en", "direction": "ltr" },
  "errors": []
}
```

Errors use stable machine codes such as `TENANT_NOT_FOUND`, `SUBSCRIPTION_BLOCKED`, `INVALID_CREDENTIALS`, `RBAC_DENIED`, `INSUFFICIENT_STOCK`.

## API Conventions

- All list endpoints support `page`, `pageSize`, `sort`, and `direction` unless explicitly documented otherwise.
- Search parameters use `q`.
- Date filters use ISO-8601 `from` and `to`.
- Money values are decimal strings in JSON.
- Mutating endpoints return the updated aggregate root, not only an ID.
- Tenant schema names are never accepted from clients.
- Every response is correlated with `X-Request-Id`.
- Every write produces a tenant or landlord audit event.

Pagination envelope:

```json
{
  "data": [],
  "meta": {
    "requestId": "req_123",
    "locale": "ar",
    "direction": "rtl",
    "page": 1,
    "pageSize": 25,
    "total": 124
  },
  "errors": []
}
```

## Landlord Super Admin

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/landlord/tenants` | Register workshop, provision schema, create first manager |
| `GET` | `/landlord/tenants` | Tenant control ledger with status, renewal, balance |
| `GET` | `/landlord/tenants/{tenantId}` | Full tenant profile |
| `PATCH` | `/landlord/tenants/{tenantId}` | Update branding, contact, activation, credentials |
| `DELETE` | `/landlord/tenants/{tenantId}` | Permanent account deletion after audit confirmation |
| `POST` | `/landlord/tenants/{tenantId}/subscription/payments` | Record setup/subscription payment |
| `PATCH` | `/landlord/tenants/{tenantId}/subscription` | Update price, cycle, renewal, balance, status |
| `POST` | `/landlord/tenants/{tenantId}/credentials/reset` | Rotate manager credentials and force password change |
| `GET` | `/landlord/audit-events?tenantId=&from=&to=` | Landlord audit trail |

Tenant creation payload:

```json
{
  "shopIdentifier": "repair-plus",
  "legalName": "Repair Plus LLC",
  "displayNameEn": "Repair Plus",
  "displayNameAr": "ريبير بلس",
  "managerUsername": "manager",
  "managerEmail": "manager@example.com",
  "temporaryPassword": "ChangeMe-Strong-123",
  "subscription": {
    "basePrice": 99,
    "setupFee": 299,
    "billingCycle": "monthly",
    "paymentMethod": "cash",
    "paidAmount": 299,
    "remainingBalance": 99,
    "nextRenewalAt": "2026-06-12T00:00:00+03:00"
  },
  "branding": {
    "logoUrl": "https://cdn.repairroo.app/logos/repair-plus.png",
    "brandPrimary": "#0F766E",
    "brandAccent": "#F59E0B"
  }
}
```

## Authentication Gateway

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/auth/brand-context?shopIdentifier=repair-plus` | Resolve tenant metadata and login theme |
| `POST` | `/auth/login` | Triple-field login |
| `POST` | `/auth/refresh` | Rotate access token |
| `POST` | `/auth/logout` | Revoke refresh token |
| `POST` | `/auth/password/change` | Change own password inside tenant context |
| `POST` | `/auth/password/forgot` | Optional tenant-aware reset request |

Login payload:

```json
{
  "shopIdentifier": "repair-plus",
  "usernameOrEmail": "manager@example.com",
  "password": "secret",
  "locale": "ar"
}
```

Login guard order:

1. Resolve tenant from `public.tenants`.
2. Check tenant active flag.
3. Check `public.is_subscription_blocked(tenantId, tenantLocalNow)`.
4. Set database tenant schema.
5. Verify user password with Argon2id.
6. Return RBAC permissions and brand context.

## Tenant Service App

### Customers and CRM

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/customers?q=phone-or-name` | Search CRM directory by name, phone, email, serial, IMEI |
| `POST` | `/customers` | Create customer |
| `GET` | `/customers/{id}` | Customer profile, devices, jobs, transactions |
| `PATCH` | `/customers/{id}` | Update profile |
| `GET` | `/customers/{id}/timeline` | Complete interaction log |
| `POST` | `/customers/{id}/loyalty-adjustments` | Manager-only loyalty point adjustment |

### Repair Operations

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/job-cards` | Create digital intake ticket |
| `GET` | `/job-cards?status=&technicianId=&q=` | Pipeline list |
| `GET` | `/job-cards/{id}` | Full job card |
| `PATCH` | `/job-cards/{id}` | Update notes, estimates, technician |
| `POST` | `/job-cards/{id}/status-transitions` | Move through 5-step pipeline |
| `POST` | `/job-cards/{id}/photos` | Upload smartphone condition photos |
| `POST` | `/job-cards/{id}/parts` | Attach part and deduct stock |
| `GET` | `/job-cards/{id}/tracking` | Public-safe live status view |
| `POST` | `/job-cards/{id}/work-logs` | Technician time and completion notes |
| `POST` | `/job-cards/{id}/customer-notes` | Customer-visible update note |

Allowed status transitions:

```text
intake_received -> under_inspection
under_inspection -> awaiting_parts
under_inspection -> in_progress
awaiting_parts -> in_progress
in_progress -> ready_for_pickup
ready_for_pickup -> closed
```

### Inventory and Warehouses

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/inventory/items` | Search parts/accessories/devices |
| `POST` | `/inventory/items` | Create catalog item |
| `PATCH` | `/inventory/items/{id}` | Update item metadata, pricing, safety stock |
| `GET` | `/inventory/stock-levels` | Multi-warehouse stock matrix |
| `POST` | `/inventory/transfers` | Move stock between warehouses |
| `POST` | `/inventory/adjustments` | Manager-only audited stock adjustment |
| `GET` | `/inventory/low-stock-alerts` | Safety stock warnings |
| `GET` | `/inventory/serialized-stock?q=` | IMEI/serial lookup |

### Procurement

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/suppliers` | Supplier ledger |
| `POST` | `/suppliers` | Create supplier |
| `POST` | `/purchase-orders` | Build PO |
| `PATCH` | `/purchase-orders/{id}` | Update draft PO |
| `POST` | `/purchase-orders/{id}/submit` | Move draft to ordered |
| `POST` | `/purchase-orders/{id}/receive` | Receive batch and update average cost |
| `GET` | `/suppliers/{id}/statement` | Supplier balance and order history |

### POS and Cash Drawer

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/cash-drawer/shifts` | Open drawer |
| `PATCH` | `/cash-drawer/shifts/{id}/close` | Close and reconcile |
| `POST` | `/transactions` | Retail sale or repair settlement |
| `POST` | `/transactions/{id}/payments` | Add split payment |
| `POST` | `/transactions/{id}/complete` | Complete sale, post GL, generate invoice |
| `POST` | `/transactions/{id}/refund` | Return desk validation |
| `GET` | `/invoices/{id}` | Invoice detail |
| `GET` | `/invoices/{id}/print?size=80mm|58mm|a4` | Render printer-friendly invoice |
| `GET` | `/invoices/validate/{trackingToken}` | Public/counter QR and barcode validation |

### Accounting and Reports

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/accounting/gl-accounts` | Chart of accounts |
| `POST` | `/accounting/expenses` | Record operating expense |
| `GET` | `/accounting/journal-entries?from=&to=` | Journal entry list |
| `GET` | `/accounting/trial-balance?asOf=` | Trial balance |
| `GET` | `/reports/profitability?from=&to=&technicianId=` | Gross/net margin matrix |
| `GET` | `/reports/technicians` | Labor duration and completion metrics |
| `GET` | `/reports/inventory-valuation` | Stock value by warehouse |
| `GET` | `/reports/cash-drawer` | Shift settlements |

### Notifications

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/notifications/test` | Send test WhatsApp/SMS |
| `GET` | `/notifications/history` | Delivery log |
| `POST` | `/notifications/retry/{id}` | Retry failed notification |
| `POST` | `/webhooks/whatsapp/status` | Provider delivery callback |
| `POST` | `/webhooks/sms/status` | Provider delivery callback |

Notification events:

| Event | Trigger |
| --- | --- |
| `repair.intake_received` | Job card created |
| `repair.status_changed` | Pipeline status transition |
| `repair.awaiting_parts` | Job enters awaiting parts |
| `repair.ready_for_pickup` | Job ready |
| `payment.received` | Transaction completed |

## RBAC Matrix

| Capability | Admin/Manager | Technician | Cashier |
| --- | --- | --- | --- |
| Tenant settings | Yes | No | No |
| Customers | Yes | Read | Read |
| Job cards | Yes | Assigned jobs | Read |
| Attach parts | Yes | Yes | No |
| Inventory adjustment | Yes | No | No |
| POS checkout | Yes | No | Yes |
| Cash drawer | Yes | No | Yes |
| Reports | Yes | Own metrics | Shift only |
| Accounting | Yes | No | No |

## Command Payload Contracts

### Create Job Card

```json
{
  "customer": {
    "id": "optional-existing-customer-id",
    "name": "Omar Saleh",
    "primaryPhone": "+972501112233",
    "email": "omar@example.com"
  },
  "device": {
    "deviceType": "phone",
    "brand": "Apple",
    "model": "iPhone 14 Pro",
    "imei": "356789012345678",
    "serialNumber": "DX12345"
  },
  "intake": {
    "scratchesNotes": "Cracked front glass, frame dent near volume button",
    "lockPasswordHint": "Customer provided passcode",
    "diagnosticNotes": "No display, vibration works",
    "laborEstimate": "120.00"
  },
  "assignedTechnicianId": "uuid",
  "photoUploadIds": ["upload_1", "upload_2"]
}
```

### Attach Part

```json
{
  "itemId": "uuid",
  "warehouseId": "uuid",
  "quantity": "1",
  "unitPrice": "89.00",
  "serialNumber": "optional-serialized-part"
}
```

Server behavior:

1. Lock stock row.
2. Validate available quantity.
3. Validate serial ownership when applicable.
4. Insert `job_parts`.
5. Insert negative `inventory_movements`.
6. Recalculate job totals.

### Complete POS Transaction

```json
{
  "customerId": "uuid",
  "jobCardId": "optional-repair-job",
  "lines": [
    {
      "itemId": "uuid",
      "descriptionEn": "USB-C Charger",
      "descriptionAr": "شاحن USB-C",
      "quantity": "1",
      "unitPrice": "25.00"
    }
  ],
  "payments": [
    { "method": "cash", "amount": "10.00" },
    { "method": "credit_card", "amount": "15.00", "reference": "AUTH123" }
  ],
  "printSize": "80mm"
}
```

Atomic side effects:

- Create transaction and lines.
- Deduct stock for retail inventory lines.
- Add split payments.
- Update cash drawer expected balance for cash payments.
- Post balanced journal entries.
- Generate invoice, QR payload, and barcode payload.
- Queue payment receipt notification.
