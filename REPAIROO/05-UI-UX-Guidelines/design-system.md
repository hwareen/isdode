# REPAIROO UI/UX Design System

Design target: high-intensity repair counter work, smartphone-first technician use, dense readable operational screens, bilingual Arabic/English parity.

## Visual Foundation

Typography:
- Primary UI: Inter for English, Noto Sans Arabic for Arabic.
- Base size: 14-16px.
- Dense tables: 13px minimum.
- Do not scale text with viewport width.

Color tokens:

```css
:root {
  --color-bg: #f7f9fb;
  --color-surface: #ffffff;
  --color-text: #17202a;
  --color-muted: #667085;
  --color-border: #d8dee6;
  --color-primary: #0f766e;
  --color-accent: #f59e0b;
  --color-danger: #c2410c;
  --color-success: #15803d;
  --color-info: #2563eb;
}
```

Tenant brand colors:
- `--tenant-primary` defaults to `--color-primary`.
- `--tenant-accent` defaults to `--color-accent`.
- Tenant colors may style focus rings, active navigation, primary buttons, and receipt headers.
- Do not allow tenant colors to reduce text contrast below 4.5:1; generate accessible foreground tokens at runtime.

Status badges:
- Intake / Received: blue
- Under Inspection: amber
- Awaiting Parts: orange
- In Progress: teal
- Ready for Pickup: green
- Closed: neutral
- Blocked / Overdue: red

Component density:
- `comfortable`: dashboard, public tracking, customer profile.
- `compact`: inventory grids, repair lists, supplier statements.
- `counter`: POS and cash drawer flows with larger buttons and tighter labels.

## Layout Rules

Breakpoints:
- Mobile: 320-767px
- Tablet: 768-1023px
- Desktop: 1024px+
- Operations desktop: 1280px+ for split panes

Mobile-first rules:
- Minimum touch target: 44x44px, preferred 48x48px.
- Sticky bottom execution bar for save, transition, checkout, print.
- One primary action per screen.
- Search always reachable in top content, not hidden in menus.
- Data tables become horizontally swipeable sheets or stacked compact rows.
- Avoid nested cards; use full-width panels and repeated item cards only.

RTL/LTR rules:
- Root document changes `dir`.
- Layout uses CSS logical properties.
- Sidebars open from inline-start.
- Pipeline order follows reading direction visually, while status timestamps remain chronological.
- QR codes, barcodes, phone numbers, IMEI, serial numbers render LTR.

## Screen Specifications

### Unified Login Gateway

Mobile order:
1. Tenant logo/brand panel after shop identifier is resolved.
2. Shop Identifier.
3. Username / Email.
4. Password.
5. Locale switch.
6. Submit.

States:
- Unknown shop: neutral inline error.
- Subscription blocked: red business notice with renewal instructions.
- Valid shop: brand colors apply to button and focus ring.

Validation:
- Shop identifier accepts lowercase letters, numbers, and hyphens.
- Username/email field supports either manager username or email.
- Password manager/autofill must remain enabled.
- On subscription block, do not reveal whether credentials are correct.

### Repair Pipeline

Mobile:
- Status tabs are horizontally scrollable.
- Job cards show ticket, customer, device, technician, age, total estimate.
- Swipe actions: call customer, change status, open detail.

Tablet/Desktop:
- Kanban-like five-step board for managers.
- Technician view defaults to assigned jobs list.

Status visuals:
- Use an icon plus label, never color alone.
- Pipeline arrows reverse visually under RTL.
- Timestamp columns keep chronological order and render numerals LTR.

### Job Intake Form

Sections:
- Customer lookup/create.
- Device identity.
- Condition notes.
- Lock/password handling.
- Photo capture grid.
- Technician assignment.

Interaction:
- Auto-save drafts locally until submitted.
- Camera upload supports multiple images.
- Required fields remain visible in sticky validation summary.

### POS Checkout

Mobile:
- Search-first interface.
- Cart in main column.
- Split payment as bottom drawer.
- Receipt print/share after completion.

Desktop:
- Product/repair search left, cart right, payment panel sticky.

Counter ergonomics:
- Keep barcode/keyboard search focused after each cart add.
- Payment buttons expose icon and label.
- Show drawer status persistently.
- Completion state prioritizes print, share, and new sale.

### Inventory Matrix

Mobile:
- Warehouse segmented control.
- Low-stock banner at top.
- Item cards show available, reserved, safety stock, average cost.

Desktop:
- Dense grid with frozen item column and warehouse columns.

## Accessibility

- Contrast ratio at least 4.5:1 for text.
- Buttons expose accessible labels in both locales.
- Status is never color-only; include text and icon.
- Keyboard navigation for POS and search command.
- Form errors are programmatically associated with fields.

## Copy and Localization

Translation keys should be semantic, not English strings:

```text
auth.shopIdentifier.label
auth.subscriptionBlocked.title
repair.status.intakeReceived
pos.payment.cash
invoice.total.balance
```

Rules:
- Arabic copy should be natural operational Arabic, not word-for-word English.
- Empty states must be actionable.
- Error messages should be concise and explain the next action.
- Invoice and notification templates must be approved in both locales before release.

## Data Visualization

- Use bar charts for revenue/expense comparison.
- Use line charts for revenue trends.
- Use compact tables for technician profitability and inventory valuation.
- Avoid relying on hue alone; pair color with labels, icons, or patterns.
- Mobile charts must have summary numbers above the chart because dense axes are hard to read on phones.
