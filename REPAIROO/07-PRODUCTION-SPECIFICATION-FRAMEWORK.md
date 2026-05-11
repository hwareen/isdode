# REPAIROO Production Specification Framework

Version: 1.1.0  
Product: Mobile Repair Shop Management SaaS  
Primary markets: bilingual Arabic/English repair shops, multi-branch operators, independent technicians, retail counters

## 1. Product Boundary

REPAIROO is a cloud SaaS platform with two isolated operating planes:

- Landlord plane: super admin tenant management, subscription accounting, credential provisioning, global audit, platform billing.
- Tenant plane: workshop CRM, repair lifecycle, inventory, procurement, POS, accounting, reporting, invoices, customer notifications.

Every tenant request must resolve tenant context before accessing workshop data. Tenant data must never be queryable from another tenant schema, API route, token, cache key, file path, notification job, or report export.

## 2. Architecture Principles

- Mobile-first workflows for counter staff and technicians.
- Full bilingual parity for Arabic and English, including copy, validation, invoice output, notifications, and print layouts.
- Dynamic `dir` switching at the document root using locale state.
- PostgreSQL shared landlord schema plus isolated tenant schemas.
- Decimal-safe money handling. Store money as `numeric(12,2)` in PostgreSQL and transmit values as strings or integer minor units in clients.
- All write operations are audited.
- All stock mutations are transactional and row-locked.
- POS completion is atomic: transaction lines, split payments, inventory movements, cash drawer impact, GL postings, and invoice creation succeed or fail together.

## 3. Tenancy Model

### Landlord Tables

- `public.tenants`: tenant identity, shop slug, schema name, branding, locale, activation.
- `public.subscription_accounts`: pricing, billing cycle, renewal date, balance, status.
- `public.subscription_payments`: setup fees, renewal receipts, manual adjustments.
- `public.super_admin_users`: landlord operators.
- `public.landlord_audit_events`: irreversible audit trail for tenant and subscription operations.

### Tenant Schema

Each workshop receives a schema named `tenant_<safe_identifier>`. Tenant schemas contain users, customers, devices, job cards, inventory, POS, accounting, invoices, notifications, and tenant audit tables.

Recommended request resolution:

1. Read `shopIdentifier`.
2. Resolve `public.tenants`.
3. Check activation and subscription.
4. Authenticate user in the tenant schema.
5. Issue token with `tenantId`, `schema`, `role`, `locale`, and permission claims.
6. Scope every later query through server-side tenant context, never from client-provided schema names.

## 4. Subscription Gatekeeping

The login path must block tenant dashboard access when:

- Tenant is inactive.
- Subscription status is `blocked` or `cancelled`.
- Local current time is after `grace_until` or `next_renewal_at`, and `remaining_balance > 0`.

Blocked tenants may access only:

- Login page.
- Subscription blocked notice.
- Optional landlord payment/contact workflow.

They must not access tenant dashboards, exports, reports, POS checkout, job updates, or public admin APIs.

## 5. RBAC Model

Roles:

- `shop_admin`: full tenant administration, settings, accounting, reports, inventory adjustment.
- `manager`: operational management, reports, staff assignment, inventory, POS override.
- `technician`: assigned repair jobs, diagnostics, work logs, part attachment when permitted.
- `cashier`: customers, POS, settlement, receipt print, cash drawer.

Authorization must be enforced in API middleware and repeated at service-layer command boundaries for sensitive operations such as stock adjustment, refunds, cash drawer close, expense posting, user management, and role changes.

## 6. Functional Domains

### CRM

- Search by customer name, phone, email, device IMEI, serial number, or ticket number.
- Store loyalty points as an integer accumulator with auditable adjustments.
- Timeline must combine jobs, status changes, transactions, notifications, invoices, and customer notes.

### Repair Operations

Pipeline:

```text
intake_received -> under_inspection -> awaiting_parts -> in_progress -> ready_for_pickup -> closed
```

Core rules:

- Every job card has one customer and one device.
- Status transitions create immutable history rows.
- Intake supports scratch notes, lock/password handling, camera uploads, diagnostic observations, technician assignment, estimate, and customer-visible notes.
- Ready-for-pickup automatically queues customer notification.
- Closing a job requires either settlement, approved warranty/no-charge reason, or manager override.

### Inventory

- Track parts, retail accessories, service consumables, and devices.
- Support multi-warehouse quantities with reserved quantities.
- Serialized items require IMEI or serial number at receipt and sale/consumption.
- Low-stock alerts compare available stock against item safety stock.
- Attach-part workflow must deduct stock inside a transaction and reject negative availability.

### Procurement

- Purchase orders move through `draft`, `ordered`, `partially_received`, `received`, `cancelled`.
- Receiving a PO increases stock and recalculates weighted average cost.
- Supplier statements combine opening balance, purchase receipts, payments, credits, and adjustments.

### POS

- One checkout must support retail sale, repair settlement, or mixed basket.
- Split payment methods: cash, credit card, bank transfer, digital wallet, manual adjustment where permitted.
- Cash drawer must be opened before cash sale by cashier.
- Refunds validate the invoice barcode/QR token and post reversing inventory/cash/GL entries.

### Accounting

- Simplified double-entry engine with chart of accounts.
- Required postings:
  - Sale: debit cash/payment clearing, credit revenue, credit tax payable if enabled.
  - COGS: debit cost of goods sold, credit inventory asset.
  - Expense: debit expense, credit cash/payment clearing/accounts payable.
  - Purchase receipt: debit inventory asset, credit accounts payable/cash.
- Journal entries must balance before commit.

### Invoicing and Tracking

- Invoices are bilingual and contain service labor plus retail inventory lines.
- Thermal formats: 80mm and 58mm.
- Desktop document format: A4.
- QR code opens public tracking page with a signed or random high-entropy token.
- Barcode supports counter validation for return/refund workflows.

## 7. UX Requirements

### Global

- Dense, readable, high-contrast interface for fast shop operations.
- Root-level language switch updates copy, `lang`, and `dir` immediately.
- Arabic and English layouts must have equal information density.
- Use CSS logical properties: `padding-inline`, `margin-inline`, `inset-inline-start`, `border-inline-end`.
- Numbers, IMEI, serials, invoice IDs, phone numbers, and prices render LTR even inside Arabic UI.

### Mobile

- Default target viewport: 360px wide smartphone.
- Primary action appears in a sticky bottom bar on form-heavy screens.
- Minimum touch target: 44px, preferred 48px.
- Tables convert to horizontal sheets or compact cards.
- Technician workflows prioritize camera, status update, call customer, and attach part.

### Desktop

- Managers get split panes, dense tables, filters, bulk actions, and dashboard widgets.
- Sidebar is collapsible and opens from inline-start.
- POS uses search/cart/payment composition with sticky totals.

## 8. Non-Functional Requirements

- API p95 latency under 200ms for common reads with warm cache.
- Job creation p95 under 500ms including audit and notification queue insert, excluding image upload.
- Login lockout after repeated invalid attempts per tenant and per source IP.
- All uploads must use signed object-storage URLs and virus scanning before becoming customer-visible.
- Backups: daily full plus point-in-time recovery.
- Observability: request ID, tenant ID, user ID, route, latency, DB duration, error code.
- Privacy: tenant exports are scoped, time-limited, and audited.

## 9. Acceptance Criteria

- A tenant can be created from landlord API with shop slug, manager credentials, subscription, and branding.
- Triple-field login loads branding after valid shop identifier and blocks overdue tenants.
- Arabic locale flips the app to RTL without visual overlap or data loss.
- Job card creation supports customer/device intake, photos, status history, and assigned technician.
- Attaching a part deducts inventory and creates movement history atomically.
- Completing POS transaction supports split payments and generates invoice with QR/barcode.
- Profitability report shows gross and net margin by date range and technician.
- Thermal receipt prints correctly at 80mm and 58mm.

