# REPAIROO System Architecture
## Comprehensive Technical Specification

---

## 1. System Architecture Layers

### **Layer 1: Client Layer (Presentation)**
```
┌─────────────────────────────────────────┐
│         Client Applications              │
├─────────────────────────────────────────┤
│  • Web SPA (React/Vue/Next.js)          │
│  • Mobile Web (Responsive Design)       │
│  • Native iOS App (React Native/Swift)  │
│  • Native Android App (React/Kotlin)    │
│  • Kiosk Interface (Check-in Terminal)  │
└──────────────┬──────────────────────────┘
               │ HTTPS/TLS 1.3
               ▼
```

### **Layer 2: API Gateway & Security**
```
┌──────────────────────────────────────────┐
│       API Gateway (Kong/Traefik)         │
├──────────────────────────────────────────┤
│  ✓ Request Routing & Load Balancing      │
│  ✓ Rate Limiting (per tenant, per user)  │
│  ✓ JWT Validation & Token Management     │
│  ✓ CORS Policy Enforcement               │
│  ✓ Request Logging & Audit Trails        │
│  ✓ DDoS Protection & WAF Rules           │
└──────────────┬──────────────────────────┘
               │
    ┌──────────┴──────────┐
    │                     │
```

### **Layer 3: Application Server (Business Logic)**
```
┌─────────────────────────────────────────┐
│    Backend Application (Node.js/Express) │
├─────────────────────────────────────────┤
│  Microservices Architecture              │
│  ├─ Auth Service                        │
│  ├─ Tenant Service                      │
│  ├─ Repair Operations Service           │
│  ├─ Inventory Service                   │
│  ├─ POS/Transaction Service             │
│  ├─ Notification Service                │
│  ├─ Reporting Service                   │
│  └─ Billing Service                     │
└──────────────┬──────────────────────────┘
               │
    ┌──────────┴─────────────┐
    │                        │
```

### **Layer 4: Data Layer**
```
┌────────────────────────────────────────────┐
│         Data Persistence Layer              │
├────────────────────────────────────────────┤
│ ┌──────────────────────────────────────┐  │
│ │ PostgreSQL (Primary RDBMS)           │  │
│ │ ├─ Shared Tenant Metadata Schema    │  │
│ │ ├─ Per-Tenant Isolated Schemas      │  │
│ │ ├─ Row-Level Security (RLS)         │  │
│ │ └─ Streaming Replication            │  │
│ └──────────────────────────────────────┘  │
│                                             │
│ ┌──────────────────────────────────────┐  │
│ │ Redis (Cache & Session Store)        │  │
│ │ ├─ Session Management                │  │
│ │ ├─ Real-time Data Cache              │  │
│ │ ├─ Rate Limiting Counters            │  │
│ │ └─ Pub/Sub for Real-time Updates     │  │
│ └──────────────────────────────────────┘  │
│                                             │
│ ┌──────────────────────────────────────┐  │
│ │ Elasticsearch (Search & Analytics)   │  │
│ │ ├─ Full-text Search (Customers/Jobs) │  │
│ │ ├─ Time-series Metrics               │  │
│ │ └─ Advanced Filtering                │  │
│ └──────────────────────────────────────┘  │
│                                             │
│ ┌──────────────────────────────────────┐  │
│ │ Object Storage (AWS S3/MinIO)        │  │
│ │ ├─ Device Photos                     │  │
│ │ ├─ Invoice PDFs                      │  │
│ │ ├─ Backup Archives                   │  │
│ │ └─ Tenant Branding Assets            │  │
│ └──────────────────────────────────────┘  │
└────────────────────────────────────────────┘
```

---

## 2. Multi-Tenant Isolation Architecture

### **Tenant Context Resolution Flow**
```
User Input: Shop ID + Username + Password
    │
    ▼
┌─────────────────────────────────────┐
│ Step 1: Validate Shop ID            │
│ - Query shared public.tenants       │
│ - Verify tenant is_active = true    │
│ - Load tenant configuration         │
└────────────┬────────────────────────┘
             │ ✓ Valid
             ▼
┌─────────────────────────────────────┐
│ Step 2: Subscription Validation      │
│ - Check public.subscriptions        │
│ - Verify next_renewal_date > now()  │
│ - Verify balance >= 0               │
└────────────┬────────────────────────┘
             │ ✓ Valid
             ▼
┌─────────────────────────────────────┐
│ Step 3: Switch Schema Context       │
│ - PostgreSQL: SET search_path to    │
│   tenant_{tenant_id}, public        │
│ - Load tenant_{tenant_id}.users     │
└────────────┬────────────────────────┘
             │ ✓ Valid
             ▼
┌─────────────────────────────────────┐
│ Step 4: Authenticate User           │
│ - Hash password + salt              │
│ - Verify against db password        │
│ - Load user RBAC roles              │
└────────────┬────────────────────────┘
             │ ✓ Authenticated
             ▼
┌─────────────────────────────────────┐
│ Step 5: Generate JWT Token          │
│ Payload: {                          │
│   tenant_id,                        │
│   user_id,                          │
│   roles: [],                        │
│   permissions: [],                  │
│   schema: "tenant_{tenant_id}"      │
│ }                                   │
└────────────┬────────────────────────┘
             │
             ▼ Store in Redis + Return to Client
```

### **Per-Request Tenant Context Injection**
```javascript
// Middleware
app.use(async (req, res, next) => {
  // Step 1: Extract JWT from Authorization header
  const token = extractTokenFromHeader(req);
  
  // Step 2: Validate JWT signature & expiry
  const decodedToken = verifyJWT(token, SECRET);
  
  // Step 3: Inject tenant context into request
  req.tenant = {
    id: decodedToken.tenant_id,
    schema: decodedToken.schema,
    userId: decodedToken.user_id,
    roles: decodedToken.roles,
    permissions: decodedToken.permissions
  };
  
  // Step 4: Set PostgreSQL search path
  await pool.query(`SET search_path TO '${decodedToken.schema}', 'public'`);
  
  next();
});

// Every database query automatically runs within tenant context
// Example: SELECT * FROM customers WHERE id = $1
// Actually executes: SELECT * FROM tenant_12345.customers WHERE id = $1
```

---

## 3. Request Lifecycle & Processing Pipeline

```
CLIENT REQUEST
    │
    ├─► [1] HTTPS/TLS Encryption
    │
    ├─► [2] API Gateway Receives Request
    │      ├─ Log request
    │      ├─ Check rate limits (Redis)
    │      ├─ Validate IP whitelist (if enabled)
    │      └─ Forward to backend
    │
    ├─► [3] Backend Express.js Server
    │      ├─ Parse request body
    │      ├─ Validate schema (JSON Schema)
    │      ├─ Sanitize input (XSS prevention)
    │      └─ Authenticate JWT
    │
    ├─► [4] Middleware Chain
    │      ├─ Inject tenant context
    │      ├─ Set PostgreSQL search_path
    │      ├─ Check user permissions (RBAC)
    │      ├─ Audit logging
    │      └─ Transaction initialization
    │
    ├─► [5] Route Handler Execution
    │      ├─ Business logic processing
    │      ├─ Database queries (within tenant schema)
    │      ├─ Redis operations (cache, locks)
    │      ├─ External API calls (WhatsApp, SMS)
    │      └─ File uploads (S3/MinIO)
    │
    ├─► [6] Response Assembly
    │      ├─ Format response JSON
    │      ├─ Apply data masking (sensitive fields)
    │      ├─ Include metadata (timestamps, etc)
    │      └─ Set CORS headers
    │
    ├─► [7] Logging & Monitoring
    │      ├─ Log response time
    │      ├─ Send metrics to Prometheus
    │      ├─ Audit trail to database
    │      └─ Alert if anomalies detected
    │
    └─► CLIENT RESPONSE (JSON + HTTP Status)
```

---

## 4. Service-Oriented Architecture (SOA)

### **Service Decomposition**

#### **Authentication Service**
```
Responsibilities:
  • Triple-field credential validation
  • JWT generation & refresh
  • Session management
  • MFA (optional future)
  • Password reset workflows

Key Endpoints:
  POST   /auth/login
  POST   /auth/refresh
  POST   /auth/logout
  POST   /auth/forgot-password
  POST   /auth/reset-password
```

#### **Tenant Management Service**
```
Responsibilities:
  • Tenant CRUD operations
  • Subscription provisioning
  • Billing cycle management
  • Dynamic restriction enforcement
  • Brand configuration (logo, colors)

Key Endpoints:
  GET    /tenants
  POST   /tenants
  PUT    /tenants/{id}
  DELETE /tenants/{id}
  GET    /tenants/{id}/subscription
  POST   /tenants/{id}/subscription/renew
```

#### **Repair Operations Service**
```
Responsibilities:
  • Job card creation & management
  • Device status pipeline workflow
  • Technician allocation
  • Photo uploads & documentation
  • Work completion tracking

Key Endpoints:
  POST   /job-cards
  GET    /job-cards
  PUT    /job-cards/{id}
  POST   /job-cards/{id}/status-transition
  POST   /job-cards/{id}/photos
  GET    /job-cards/{id}/timeline
```

#### **Inventory Service**
```
Responsibilities:
  • Part catalog management
  • Multi-warehouse tracking
  • Serial number / IMEI management
  • Stock level monitoring
  • Low-stock alerts

Key Endpoints:
  POST   /inventory/parts
  GET    /inventory/parts
  PUT    /inventory/parts/{id}
  GET    /inventory/stock-levels
  POST   /inventory/warehouse-transfer
  GET    /inventory/low-stock-alerts
```

#### **POS & Transaction Service**
```
Responsibilities:
  • Transaction processing
  • Payment method handling
  • Cash drawer management
  • Inventory deduction
  • Receipt generation

Key Endpoints:
  POST   /transactions
  GET    /transactions
  PUT    /transactions/{id}
  POST   /transactions/{id}/payment
  GET    /cash-drawer/balance
  POST   /cash-drawer/close-shift
```

#### **Notification Service**
```
Responsibilities:
  • Queue management
  • WhatsApp integration (Twilio/MessageBird)
  • SMS delivery
  • Email service
  • Push notifications
  • Retry logic & dead-letter handling

Key Endpoints:
  POST   /notifications/send
  GET    /notifications/history
  POST   /notifications/queue/retry
  GET    /notifications/delivery-status
```

#### **Reporting Service**
```
Responsibilities:
  • Financial reports generation
  • Profitability analysis
  • Performance metrics
  • Export to PDF/Excel
  • Time-range filtering

Key Endpoints:
  GET    /reports/profitability
  GET    /reports/revenue
  GET    /reports/inventory-value
  GET    /reports/technician-performance
  POST   /reports/export
```

---

## 5. Data Flow for Critical Operations

### **Job Card Creation & Workflow**
```
Technician Mobile App
    │
    ├─► 1. Tap "New Job Card"
    │      └─ UI Form: Customer, Device Type, Initial Inspection
    │
    ├─► 2. POST /job-cards
    │      Body: {customer_id, device_type, initial_notes, photos: []}
    │
    ├─► 3. Backend Processing
    │      ├─ Validate customer exists (CRM check)
    │      ├─ Generate unique job_card_id (UUID)
    │      ├─ Create database record with status = "INTAKE"
    │      ├─ Upload device photos to S3
    │      ├─ Create audit trail entry
    │      └─ Trigger notification event
    │
    ├─► 4. Notification Service
    │      ├─ Fetch customer WhatsApp/SMS preferences
    │      ├─ Queue message: "Device received, Ticket #{job_id}"
    │      ├─ Attempt delivery (with retry logic)
    │      └─ Log delivery status
    │
    ├─► 5. Real-time Dashboard Update
    │      ├─ Redis Pub/Sub broadcast: job_card_created
    │      ├─ All connected admin dashboards update instantly
    │      └─ Job count incremented in dashboard cache
    │
    └─► Response to Client
         {
           job_card_id: "JC-2024-05-001",
           status: "INTAKE",
           created_at: "2024-05-12T10:30:00Z",
           notification_sent: true
         }

Technician → "Under Inspection" Status Change
    │
    ├─► 1. PUT /job-cards/{id}/status-transition
    │      Body: {new_status: "UNDER_INSPECTION", notes: "..."}
    │
    ├─► 2. Backend Processing
    │      ├─ Validate state transition (INTAKE → UNDER_INSPECTION)
    │      ├─ Update job_cards.status
    │      ├─ Create status_history record (audit trail)
    │      ├─ Trigger notification
    │      └─ Update cache (Redis)
    │
    ├─► 3. Redis Cache Invalidation
    │      ├─ DEL cache:job_card:{id}
    │      ├─ DEL cache:workshop_jobs_active
    │      └─ Pub/Sub: job_card_updated → {id, status}
    │
    └─► Response: {job_card_id, status, updated_at}
```

### **POS Transaction & Settlement Flow**
```
Cashier Dashboard
    │
    ├─► 1. Customer arrives to pay
    │      └─ Cashier searches job_card by ID or customer name
    │
    ├─► 2. Load Job Details
    │      GET /job-cards/{id}
    │      ├─ Service labor: $50
    │      ├─ Parts used:
    │      │  ├─ Screen: $30 (qty: 1, serial: ...)
    │      │  └─ Battery: $15 (qty: 1, serial: ...)
    │      ├─ Total: $95
    │      └─ Subtotal displayed
    │
    ├─► 3. POST /transactions
    │      Body: {
    │        job_card_id: "JC-001",
    │        transaction_type: "SERVICE_SALE",
    │        line_items: [
    │          {type: "labor", amount: 50, description: "Repair Service"},
    │          {type: "part", part_id: "PTR-001", amount: 30, qty: 1},
    │          {type: "part", part_id: "BAT-001", amount: 15, qty: 1}
    │        ],
    │        tax_amount: 0,
    │        total: 95,
    │        payment_method: "CASH"
    │      }
    │
    ├─► 4. Backend Processing
    │      ├─ Begin database transaction
    │      ├─ Create transaction record (trans_id: TXN-2024-001)
    │      ├─ FOR EACH part_id:
    │      │  ├─ Query stock level
    │      │  ├─ Deduct quantity from warehouse
    │      │  ├─ If stock < safety_level → trigger low-stock alert
    │      │  └─ Create inventory_movement record
    │      ├─ Update job_card.status = "READY_FOR_PICKUP"
    │      ├─ Create GL journal entries (double-entry bookkeeping)
    │      │  ├─ DEBIT: Cash Account $95
    │      │  ├─ CREDIT: Service Revenue $50
    │      │  └─ CREDIT: Inventory $45
    │      ├─ Commit transaction (ACID)
    │      └─ Publish events: transaction_completed, inventory_updated
    │
    ├─► 5. Invoice & Receipt Generation
    │      ├─ Generate PDF invoice with:
    │      │  ├─ Shop name & logo (from tenant config)
    │      │  ├─ QR Code linking to: tracking_url/{job_id}
    │      │  ├─ Barcode: ITF-14 of transaction ID
    │      │  ├─ Bilingual (AR/EN) content
    │      │  └─ Print layout (80mm thermal)
    │      ├─ Store in S3: invoices/{tenant_id}/{year}/{month}/{txn_id}.pdf
    │      └─ Return PDF stream to client
    │
    ├─► 6. Cash Drawer Integration
    │      ├─ POST /cash-drawer/deposit
    │      │  └─ Amount: $95, transaction_id: TXN-2024-001
    │      ├─ Update drawer balance in-memory
    │      └─ Log to cash_drawer_events table
    │
    ├─► 7. Customer Notification
    │      ├─ Queue WhatsApp message
    │      │  └─ "Payment received $95. Receipt attached."
    │      ├─ Attach invoice PDF
    │      └─ Update customer_transactions record
    │
    └─► Client Response
         {
           transaction_id: "TXN-2024-001",
           status: "COMPLETED",
           total: 95,
           payment_method: "CASH",
           invoice_url: "https://s3.../invoices/TXN-2024-001.pdf",
           job_card_updated: {status: "READY_FOR_PICKUP"}
         }
```

---

## 6. Concurrency & Data Consistency

### **Optimistic Locking Pattern**
```sql
-- For high-contention operations (cash drawer, inventory)
UPDATE job_cards 
SET status = 'IN_PROGRESS', 
    version = version + 1,
    updated_at = NOW()
WHERE id = $1 AND version = $2
RETURNING *;

-- If version doesn't match, trigger conflict resolution
IF affected_rows == 0 THEN
  RAISE EXCEPTION 'Concurrent modification detected'
END
```

### **Pessimistic Locking Pattern**
```sql
-- For critical financial operations
BEGIN;
SELECT * FROM cash_drawers 
WHERE id = $1 
FOR UPDATE;  -- Exclusive lock

-- Perform updates
UPDATE cash_drawers 
SET balance = balance - $1 
WHERE id = $2;

COMMIT;
```

### **Event Sourcing for Audit Trails**
```
Event Log Table: audit_events
┌─────────────────────────────┐
│ event_id (UUID)              │
│ tenant_id                    │
│ entity_type (job_card)       │
│ entity_id (JC-001)           │
│ action (STATUS_CHANGED)      │
│ before_state (JSON)          │
│ after_state (JSON)           │
│ user_id                      │
│ timestamp                    │
│ ip_address                   │
│ user_agent                   │
└─────────────────────────────┘

-- Immutable log: No DELETEs allowed
-- Benefits:
-- • Regulatory compliance (PCI-DSS, GDPR)
-- • Time-travel debugging
-- • Dispute resolution
-- • Fraud detection
```

---

## 7. Performance Optimization Strategies

### **Database Query Optimization**
```sql
-- Denormalization for frequently accessed data
CREATE TABLE job_cards_summary AS (
  SELECT 
    jc.id,
    jc.status,
    c.name as customer_name,
    c.phone,
    COUNT(jc_photos.*) as photo_count,
    MAX(jc_photos.created_at) as latest_photo_date,
    (SELECT SUM(amount) FROM transaction_line_items 
     WHERE transaction_id IN (SELECT id FROM transactions WHERE job_card_id = jc.id))
      as estimated_total
  FROM job_cards jc
  LEFT JOIN customers c ON jc.customer_id = c.id
  LEFT JOIN job_card_photos jc_photos ON jc.id = jc_photos.job_card_id
  GROUP BY jc.id, c.id
);

-- Materialized view for reporting (refreshed hourly)
CREATE MATERIALIZED VIEW profitability_daily_summary AS
SELECT 
  DATE(t.created_at) as transaction_date,
  SUM(t.total) as revenue,
  SUM(t.total - t.cogs) as gross_profit,
  COUNT(DISTINCT t.id) as transaction_count
FROM transactions t
GROUP BY DATE(t.created_at);
```

### **Caching Strategy (Redis)**
```javascript
// Cache Layers:

// L1: Database Query Results (TTL: 5 minutes)
// Key: cache:job_cards:{job_id}
// Hit rate target: 85%
const getJobCard = async (jobId) => {
  const cached = await redis.get(`cache:job_cards:${jobId}`);
  if (cached) return JSON.parse(cached);
  
  const result = await db.query(...);
  await redis.setex(`cache:job_cards:${jobId}`, 300, JSON.stringify(result));
  return result;
};

// L2: Aggregated Data (TTL: 30 minutes)
// Key: cache:workshop_dashboard:{workshop_id}
// Hit rate target: 90%
const getDashboard = async (workshopId) => {
  const cached = await redis.get(`cache:workshop_dashboard:${workshopId}`);
  if (cached) return JSON.parse(cached);
  
  // Expensive aggregation
  const dashboard = await aggregateDashboardMetrics(workshopId);
  await redis.setex(`cache:workshop_dashboard:${workshopId}`, 1800, JSON.stringify(dashboard));
  return dashboard;
};

// Cache Invalidation: Publish-Subscribe
redis.on('job_card_updated', async (jobId) => {
  await redis.del(`cache:job_cards:${jobId}`);
  await redis.del(`cache:workshop_dashboard:${getWorkshopId(jobId)}`);
});
```

### **Index Strategy (PostgreSQL)**
```sql
-- Composite index for common filters
CREATE INDEX idx_job_cards_status_date 
  ON job_cards(status, created_at DESC) 
  WHERE is_active = true;

-- Partial index for low-stock alerts
CREATE INDEX idx_inventory_low_stock 
  ON inventory_stock_levels(warehouse_id) 
  WHERE current_quantity < min_threshold;

-- Full-text search index
CREATE INDEX idx_customer_search 
  ON customers USING GIN(to_tsvector('arabic', name || ' ' || phone));

-- Covering index (includes SELECT columns, avoiding table lookups)
CREATE INDEX idx_transaction_summary 
  ON transactions(status, created_at DESC) 
  INCLUDE (total, payment_method);
```

---

## 8. Disaster Recovery & Backup Strategy

### **Backup Schedule**
```
Tier 1: Real-time
  • Write-ahead log (WAL) to secondary storage
  • Replication lag: < 5 seconds
  • RPO: 5 seconds, RTO: 30 seconds

Tier 2: Hourly
  • PostgreSQL pg_basebackup
  • Compressed & verified checksums
  • Stored in AWS S3 with versioning

Tier 3: Daily
  • Full database snapshot
  • Retained for 30 days
  • Multi-region replication

Tier 4: Weekly
  • Full application + database backup
  • Retained for 90 days
  • Tested monthly via restore drill
```

### **Disaster Recovery Procedures**
```
RTO (Recovery Time Objective): 15 minutes
RPO (Recovery Point Objective): 5 minutes

Failover Process:
  1. Detect primary failure (health check timeout × 3)
  2. Promote read replica to primary (< 30 seconds)
  3. Fail over API servers to backup region
  4. Update DNS (TTL: 60 seconds)
  5. Redirect client traffic to new primary
  6. Restore from WAL if necessary (< 5 minutes)
  7. Notify stakeholders via PagerDuty
  8. Begin incident post-mortem
```

---

## 9. Monitoring & Observability

### **Three Pillars of Observability**

#### **Metrics (Prometheus)**
```
System Metrics:
  • http_requests_total
  • http_request_duration_seconds
  • db_query_duration_seconds
  • redis_operation_duration_seconds
  • active_db_connections
  • cache_hit_ratio
  • authentication_failures_total

Business Metrics:
  • job_cards_created_total
  • transactions_completed_total
  • transaction_value_sum
  • inventory_stock_changes_total
  • revenue_by_tenant
  • churn_rate
```

#### **Logs (ELK Stack / Cloud Logging)**
```
Structured Logging:
{
  "timestamp": "2024-05-12T10:30:00Z",
  "tenant_id": "12345",
  "user_id": "USER-001",
  "service": "repair-operations",
  "action": "job_card_created",
  "request_id": "REQ-UUID",
  "duration_ms": 145,
  "status": "success",
  "entities": {
    "job_card_id": "JC-001",
    "customer_id": "CUST-001"
  }
}
```

#### **Traces (Jaeger / Datadog)**
```
Distributed Tracing:
POST /job-cards
  ├─ Trace ID: TRACE-UUID
  ├─ Span 1: auth_validation (12ms)
  ├─ Span 2: tenant_context_load (5ms)
  ├─ Span 3: db_query_customer (45ms)
  ├─ Span 4: s3_photo_upload (120ms)
  ├─ Span 5: notification_queue (8ms)
  └─ Total Latency: 190ms
```

---

## 10. Security Architecture Overview

*(Detailed in [06-Security-Authentication](../06-Security-Authentication/security-architecture.md))*

- ✅ End-to-end encryption (TLS 1.3)
- ✅ Multi-factor authentication (optional)
- ✅ Row-level security (PostgreSQL RLS)
- ✅ API rate limiting (per tenant, per user)
- ✅ Automated threat detection
- ✅ GDPR compliance module
- ✅ Audit trails (immutable event logs)
- ✅ Regular security testing (OWASP Top 10)

---

## Conclusion

This architecture ensures:
- **Scalability**: Horizontal scaling via microservices & Kubernetes
- **Reliability**: 99.9% uptime SLA with disaster recovery
- **Security**: Multi-layered defense with audit trails
- **Performance**: Sub-200ms API latency & efficient caching
- **Compliance**: PCI-DSS, GDPR, ISO 27001 ready
