# REPAIROO Security and Authentication Architecture

## Security Objectives

- Enforce tenant isolation before user authentication.
- Block overdue workshops during login before dashboard access.
- Keep role permissions explicit and auditable.
- Protect financial, customer, and device data with least privilege.
- Preserve immutable audit trails for landlord and tenant operations.

## Triple-Field Authentication

Required inputs:
- Shop Identifier
- Username or Email
- Password

Flow:

```text
POST /auth/login
  -> normalize shop identifier
  -> resolve tenant from public.tenants
  -> load tenant timezone and subscription account
  -> evaluate local-time renewal restriction
  -> set tenant schema on a dedicated db transaction/client
  -> find active user by username/email
  -> verify Argon2id password
  -> load permissions
  -> issue short-lived JWT + rotating refresh token
```

JWT claims:

```json
{
  "sub": "user-uuid",
  "tenantId": "tenant-uuid",
  "schema": "tenant_repair_plus",
  "role": "manager",
  "permissions": ["customers:read", "repairs:write"],
  "locale": "ar",
  "dir": "rtl"
}
```

## Subscription Restriction Middleware

Blocking condition:

```text
tenant is inactive
OR subscription status is blocked/cancelled
OR tenant-local now > grace_until/next_renewal_at AND remaining_balance > 0
```

This check runs:
- During login.
- During refresh token rotation.
- On sensitive tenant routes every 5 minutes via cached subscription guard.

## Tenant Context Safety

Implementation rules:
- Never interpolate arbitrary schema from request body.
- Resolve schema only from signed JWT or public tenant lookup.
- Set search path per checked-out DB connection inside request scope.
- Release connection after request.
- Use parameterized queries for all values.
- Prefer transactional wrappers for POS, stock, and accounting writes.

## Password and Session Policy

- Argon2id password hashing.
- Minimum password length: 12 characters for managers and admins.
- Temporary password must rotate on first login.
- Access token TTL: 15 minutes.
- Refresh token TTL: 30 days with rotation.
- Refresh token stored hashed server-side.
- Rate limit login by shop identifier, IP, and username.

## RBAC Permission Sets

Shop Admin / Manager:
- Full tenant operations, settings, users, accounting, reports.

Technician:
- Assigned repair jobs.
- Customer read access needed for repair contact.
- Attach parts to jobs if stock exists.
- No cash drawer, accounting, tenant settings.

Cashier:
- Customer lookup.
- POS transactions.
- Repair settlement.
- Cash drawer shifts.
- Invoice print/refund workflows.
- No inventory adjustment or accounting journal edits.

## Audit Events

Always audit:
- Tenant create/update/delete.
- Subscription payment/status changes.
- Login failures due to subscription block.
- User role changes.
- Job status transitions.
- Inventory movements.
- POS completion and refund.
- Journal entry creation.

Audit event body:

```json
{
  "actorId": "user-uuid",
  "entityType": "job_card",
  "entityId": "job-uuid",
  "action": "STATUS_CHANGED",
  "beforeState": { "status": "under_inspection" },
  "afterState": { "status": "in_progress" },
  "requestId": "req_123"
}
```

## Operational Controls

- TLS 1.3 everywhere.
- Encrypted object storage for intake photos and invoices.
- Signed short-lived URLs for private media.
- Daily backups with point-in-time recovery.
- Database role separation: app runtime, migration, read-only reporting.
- Webhook signature validation for WhatsApp/SMS callbacks.
- PII masking in logs.

