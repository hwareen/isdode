# REPAIROO Frontend and Clean MVC Structure

Recommended stack: Next.js or React SPA, TypeScript, Tailwind CSS, CSS logical properties, React Hook Form, Zod, TanStack Query, Zustand for local UI state.

## Application Modules

```text
src/
  app/
    (public)/
      login/
      track/[token]/
    (tenant)/
      dashboard/
      customers/
      repairs/
      inventory/
      procurement/
      pos/
      accounting/
      reports/
      settings/
    (landlord)/
      tenants/
      subscriptions/
      audit/
  components/
    app-shell/
    auth/
    customers/
    repairs/
    inventory/
    pos/
    accounting/
    reports/
    invoices/
    ui/
  features/
    landlord/
    auth/
    customers/
    repairs/
    inventory/
    procurement/
    pos/
    accounting/
    reports/
    invoices/
  controllers/
    auth.controller.ts
    tenant.controller.ts
    repair.controller.ts
    inventory.controller.ts
    pos.controller.ts
    accounting.controller.ts
    landlord.controller.ts
    procurement.controller.ts
  models/
    tenant.model.ts
    user.model.ts
    customer.model.ts
    repair.model.ts
    inventory.model.ts
    transaction.model.ts
    accounting.model.ts
    invoice.model.ts
  services/
    api-client.ts
    i18n.service.ts
    tenant-context.service.ts
    notification.service.ts
    print.service.ts
    permission.service.ts
    upload.service.ts
  stores/
    session.store.ts
    layout.store.ts
    pos-cart.store.ts
    tenant-brand.store.ts
    offline-drafts.store.ts
  styles/
    globals.css
    print.css
```

Backend MVC/API structure:

```text
server/
  src/
    app.ts
    config/
      env.ts
      database.ts
      security.ts
    middleware/
      request-id.ts
      locale.ts
      tenant-context.ts
      subscription-gate.ts
      authenticate.ts
      authorize.ts
      error-handler.ts
    modules/
      landlord/
        landlord.routes.ts
        landlord.controller.ts
        landlord.service.ts
        landlord.repository.ts
        landlord.schemas.ts
      auth/
        auth.routes.ts
        auth.controller.ts
        auth.service.ts
        password.service.ts
      repairs/
        repair.routes.ts
        repair.controller.ts
        repair.service.ts
        repair.repository.ts
        repair.schemas.ts
      inventory/
      procurement/
      pos/
      accounting/
      notifications/
      invoices/
      reports/
    db/
      pool.ts
      tenant-client.ts
      migrations/
    jobs/
      notification-worker.ts
      invoice-render-worker.ts
    shared/
      result.ts
      money.ts
      audit.ts
      errors.ts
```

Backend module rule:
- Routes parse transport concerns only.
- Controllers validate payloads and choose command/query handlers.
- Services hold business rules and transaction boundaries.
- Repositories execute SQL with tenant-bound clients.
- No module accepts raw tenant schema from request bodies or query strings.

## MVC Responsibility Split

Model:
- TypeScript domain contracts mirror PostgreSQL names.
- Zod schemas validate API boundaries and forms.
- Money fields use decimal-safe strings or integer minor units in UI state.

View:
- Mobile-first page components.
- Direction-aware layouts using `dir`, `margin-inline`, `padding-inline`, `inset-inline-start`.
- Reusable dense data primitives: `DataSheet`, `StatusBadge`, `MoneyCell`, `StickyActionBar`.

Controller:
- Orchestrates service calls, cache invalidation, optimistic updates, and permission checks.
- Keeps page components thin.

## Bilingual Layout Engine

```ts
export type Locale = 'en' | 'ar';

export function getDirection(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function applyLocale(locale: Locale) {
  document.documentElement.lang = locale;
  document.documentElement.dir = getDirection(locale);
}
```

Rules:
- Never hardcode left/right in components.
- Use `start` and `end` naming in props.
- Icons that indicate flow use CSS transforms under `[dir="rtl"]`.
- Numeric values, invoice numbers, IMEI, serial numbers, and prices render LTR inside bilingual text with `dir="ltr"`.

## Core Components

### Authentication

```text
AuthGatewayPage
  ShopIdentifierField
  BrandContextPreview
  CredentialFields
  LocaleSwitcher
  SubscriptionBlockedNotice
```

Behavior:
- Shop identifier blur calls `/auth/brand-context`.
- Login button disabled until all three fields are present.
- Tenant logo and colors update before password submission.
- Blocked subscription error prevents dashboard entry and shows renewal contact CTA.

### Landlord Super Admin

```text
LandlordShell
  TenantLedgerPage
    TenantLedgerFilters
    TenantStatusDataSheet
    SubscriptionBalanceCell
    TenantRowActions
  TenantProvisioningWizard
    ShopIdentityStep
    ManagerCredentialStep
    SubscriptionTermsStep
    BrandingStep
    ReviewProvisionStep
  SubscriptionLedgerPage
    PaymentRecorderDialog
    RenewalDateEditor
    BalanceAdjustmentDialog
  LandlordAuditTimeline
```

Operational states:
- New tenant provisioning shows schema creation progress.
- Overdue subscriptions use blocked status badges and renewal action.
- Permanent deletion requires typed confirmation and audit reason.

### App Shell

```text
TenantAppShell
  TopBar
  CollapsibleSidebar
  MobileBottomNav
  WorkspaceHeader
  PermissionGate
  OfflineQueueToast
```

Mobile:
- Bottom navigation exposes Dashboard, Repairs, POS, Inventory, More.
- Primary page action is sticky at bottom with 48px minimum touch target.
- Tables collapse to swipeable cards or horizontal data sheets.

### Repairs

```text
RepairPipelineBoard
  PipelineStatusTabs
  JobCardList
  JobCardCompactCard
  StatusBadge

JobCardForm
  CustomerLookup
  DeviceDetailsSection
  IntakeConditionChecklist
  CameraUploadGrid
  TechnicianAssignee
  StickyActionBar

JobCardDetail
  PipelineStepper
  CustomerDeviceSummary
  TechnicianWorkLog
  PartsUsedPanel
  TimelineAuditLog
  InvoiceSettlementPanel
```

Repair interaction contracts:
- Status transition controls show only legal next states.
- Technician work log captures started/stopped timestamps, notes, and completion result.
- `PartsUsedPanel` blocks submit when selected warehouse lacks available stock.
- Customer-facing notes are separated from internal diagnostic notes.

### Inventory

```text
InventoryMatrixPage
  ItemSearchBar
  WarehouseSegmentedControl
  LowStockBanner
  StockLevelDataSheet
  SerializedStockDrawer
```

Inventory interaction contracts:
- `StockLevelDataSheet` freezes item identity and scrolls warehouse columns.
- Low-stock rows expose direct actions: create PO, transfer stock, adjust stock.
- Serialized stock drawer supports scan/manual entry and validates duplicate IMEI/serials.

### Procurement

```text
ProcurementPage
  SupplierLedger
  PurchaseOrderBuilder
    SupplierPicker
    PurchaseOrderLineGrid
    ReceiveBatchDialog
  SupplierStatementDrawer
```

Receiving behavior:
- Draft POs can be edited.
- Ordered POs can be received.
- Receipt confirmation previews stock increases and new weighted average costs.

### POS

```text
PosCheckoutPage
  FastSearchCommand
  CartLineList
  CustomerAttachPanel
  RepairSettlementPicker
  SplitPaymentPanel
  CashDrawerStatus
  ReceiptPreviewDrawer
```

POS interaction contracts:
- Fast search finds retail items, customers, and open job cards.
- Cart lines can mix labor, repair parts, accessories, and device sales.
- Split payment drawer validates exact total before completion.
- Cash payment requires an open drawer shift.
- Completion result opens receipt preview with print/share actions.

### Accounting and Reports

```text
ProfitabilityDashboard
  DateRangeFilter
  MarginKpiStrip
  TechnicianPerformanceTable
  RevenueExpenseChart
  ExportActions
```

Accounting/report contracts:
- Profitability dashboard segments by technician, item category, and date range.
- Expense entry posts a balanced journal entry.
- Trial balance is manager/admin only.
- Exports inherit active locale and direction.

## State and Data Fetching

```ts
const queryKeys = {
  brandContext: (shopIdentifier: string) => ['brand-context', shopIdentifier],
  jobCards: (filters: JobFilters) => ['job-cards', filters],
  inventoryMatrix: (warehouseId?: string) => ['inventory-matrix', warehouseId],
  drawerShift: () => ['drawer-shift'],
};
```

Mutation principles:
- Job status transitions use optimistic UI with rollback.
- Part attachment waits for server confirmation because stock deduction requires row locks.
- POS completion is atomic: transaction, payments, GL entries, stock movements, invoice.

## Printer-Friendly Component Layout

Files:
- `components/invoices/InvoiceA4.tsx`
- `components/invoices/ThermalReceipt.tsx`
- `styles/print.css`
- HTML references: `thermal-receipt.html`, `invoice-a4.html`

Print modes:
- `data-print-size="a4"`
- `data-print-size="80mm"`
- `data-print-size="58mm"`

Print CSS requirements:
- Thermal receipts use fixed paper width, no outer browser margins, dense line height.
- QR and barcode images have stable physical dimensions.
- Arabic and English business names appear together when available.
- A4 layout includes customer, device, job, line items, totals, payment split, QR, and legal footer.

## Responsive Screen Matrix

| Screen | Mobile | Tablet | Desktop |
| --- | --- | --- | --- |
| Login | Single column, brand after shop resolve | Centered form | Centered form with brand panel |
| Dashboard | KPI strip + action list | KPI grid + recent jobs | Full analytics layout |
| Repairs | Status tabs + job cards | Two-column list/detail | Five-stage board |
| Job Intake | Section accordion + sticky save | Form with side summary | Split form and timeline |
| Inventory | Cards + warehouse segment | Data sheet | Dense matrix |
| POS | Search/cart/payment drawers | Search left, cart right | Three-pane checkout |
| Reports | Filter drawer + KPI cards | Charts + tables | Full dashboard with export |
