# REPAIROO - Mobile Repair Shop Management SaaS
## System Overview & Architecture Blueprint

**Version:** 1.0.0 | **Date:** May 2026 | **Status:** Production-Grade Specification

---

## Executive Summary

REPAIROO is an enterprise-grade, multi-tenant SaaS platform engineered for independent mobile repair shops. The system provides end-to-end operational management through a mobile-first interface with native bilingual support (Arabic/English), sophisticated multi-tenant isolation, and comprehensive financial analytics.

**Core Value Proposition:**
- Unified repair lifecycle management (intake → completion)
- Real-time inventory & procurement control
- Integrated POS with settlement handling
- Advanced financial reporting & profitability analytics
- Multi-channel customer notifications (WhatsApp, SMS, Email)
- Subscription-based recurring revenue model

---

## System Architecture Tiers

### 1. **LANDLORD TIER (Super Admin Ecosystem)**
Centralized multi-tenant management portal for platform operators:
- Tenant registration & lifecycle management
- Subscription provisioning & billing automation
- Global credential assignment & rotation
- Financial reconciliation across all workshops
- Dynamic access control enforcement

### 2. **TENANT TIER (Individual Workshop Systems)**
Isolated operational environments for independent repair businesses:
- Workshop-specific configuration & branding
- Staff & RBAC hierarchy (Admin/Manager, Technicians, Cashiers)
- Operational data isolated per tenant
- Custom invoice templates & branding

### 3. **CUSTOMER TIER (End Consumer Interactions)**
Public-facing interfaces:
- Device intake portal
- Status tracking interface
- Invoice/receipt access

---

## Technology Stack Recommendation

### **Backend Infrastructure**
```
Framework:     Node.js/Express.js (or Django/FastAPI)
Database:      PostgreSQL 14+ (Multi-tenant with schema isolation)
Cache Layer:   Redis (Session management, rate limiting)
Message Queue: RabbitMQ/Bull (Async notifications)
File Storage:  AWS S3 / MinIO (Device photos, documents)
Search:        Elasticsearch (Advanced filtering)
```

### **Frontend Stack**
```
Framework:     React 18+ / Next.js 13+ / Vue 3
State Mgmt:    Redux Toolkit / Zustand / Pinia
Styling:       Tailwind CSS + BEM for bilingual layouts
RTL Support:   Tailwind RTL plugin + CSS logical properties
Mobile:        React Native / Flutter (Optional native apps)
Charts:        Chart.js / Recharts / Apache ECharts
Barcode Gen:   jsbarcode / QRCode.js
Print:         React-print / html2pdf
```

### **DevOps & Deployment**
```
Containerization: Docker + Docker Compose
Orchestration:    Kubernetes (GKE/EKS) or Docker Swarm
CI/CD:           GitHub Actions / GitLab CI
Monitoring:      Prometheus + Grafana / DataDog
Logging:         ELK Stack (Elasticsearch, Logstash, Kibana)
Security:        HashiCorp Vault, SSL/TLS
```

---

## Multi-Tenant Architecture Pattern

### **Schema Isolation Strategy: Hybrid Approach**
```sql
-- Shared Tenant Metadata (Super Admin Database)
public.tenants (tenant_id, slug, company_name, subscription_tier, is_active)
public.subscriptions (tenant_id, billing_cycle, next_renewal, balance)

-- Per-Tenant Schemas (Isolated)
tenant_<tenant_id>.users
tenant_<tenant_id>.customers
tenant_<tenant_id>.repairs
tenant_<tenant_id>.inventory
... [all operational tables]
```

**Benefits:**
- ✅ Regulatory compliance & data privacy
- ✅ Simplified tenant migration & disaster recovery
- ✅ Performance isolation between tenants
- ✅ Custom indices per tenant

---

## Security & Compliance Framework

### **Authentication & Authorization**
- **Layer 1:** Triple-field gateway (Shop ID + Username + Password)
- **Layer 2:** JWT tokens with tenant context
- **Layer 3:** Row-level security (RLS) enforcement in PostgreSQL
- **Layer 4:** API gateway rate limiting & DDoS protection

### **Data Protection**
- End-to-end encryption for sensitive fields (passwords, payment methods)
- AES-256 encryption at rest
- TLS 1.3 for transit
- GDPR-compliant data retention policies
- Automated backup & point-in-time recovery

### **Compliance Standards**
- PCI-DSS for payment processing
- ISO 27001 for information security
- GDPR/CCPA for data privacy
- SOC 2 Type II audit-ready architecture

---

## Core Modules & Functional Hierarchy

| Module | Priority | Key Tables | Status |
|--------|----------|-----------|---------|
| **Authentication & Tenant Context** | P0 | `tenants`, `users`, `subscriptions` | ⭐⭐⭐ |
| **Customer & CRM** | P0 | `customers`, `loyalty_points`, `transactions` | ⭐⭐⭐ |
| **Repair Operations** | P0 | `job_cards`, `device_logs`, `status_history` | ⭐⭐⭐ |
| **Inventory Management** | P1 | `parts`, `warehouses`, `stock_levels` | ⭐⭐ |
| **Procurement** | P1 | `suppliers`, `purchase_orders`, `receipts` | ⭐⭐ |
| **POS & Transactions** | P1 | `transactions`, `payment_methods`, `cash_drawer` | ⭐⭐ |
| **Accounting & Finance** | P2 | `gl_accounts`, `journal_entries`, `invoices` | ⭐⭐ |
| **Notifications** | P1 | `notification_queue`, `communication_logs` | ⭐⭐ |
| **Reporting & Analytics** | P2 | `fact_tables`, `dimensions`, `metrics` | ⭐ |

---

## Deployment Topology

### **High-Availability Architecture**
```
┌─────────────────────────────────────────────┐
│           Global CDN (CloudFlare)            │
│  Serves static assets, app shell, images    │
└──────────────────┬──────────────────────────┘
                   │
        ┌──────────┴──────────┐
        │                     │
┌───────▼──────┐      ┌──────▼────────┐
│ Load Balancer│      │ API Gateway    │
│  (Nginx)     │      │ (Kong/Traefik) │
└───────┬──────┘      └──────┬────────┘
        │                     │
    ┌───┴─────────────────────┴───┐
    │   Kubernetes Cluster         │
    │  ┌──────────────────────┐   │
    │  │ Backend Pods (3x)    │   │
    │  │ Node.js/Express      │   │
    │  └──────────────────────┘   │
    │  ┌──────────────────────┐   │
    │  │ Worker Pods (2x)     │   │
    │  │ Notification System  │   │
    │  └──────────────────────┘   │
    └───┬──────────────────────────┘
        │
    ┌───┴─────────────┬──────────────┐
    │                 │              │
┌───▼──────┐    ┌────▼──────┐   ┌──▼────┐
│PostgreSQL│    │  Redis    │   │ MinIO  │
│Streaming │    │ Cluster   │   │Storage │
└──────────┘    └───────────┘   └────────┘
```

---

## API Gateway Endpoints (High Level)

### **Super Admin Routes**
```
POST   /api/super-admin/tenants
GET    /api/super-admin/tenants
PUT    /api/super-admin/tenants/{tenant_id}
DELETE /api/super-admin/tenants/{tenant_id}
GET    /api/super-admin/subscriptions/{tenant_id}
POST   /api/super-admin/subscriptions/{tenant_id}/renew
```

### **Authentication Routes**
```
POST   /api/auth/gateway              # Triple-field login
POST   /api/auth/logout
POST   /api/auth/refresh-token
GET    /api/auth/tenant/{shop_id}     # Brand context resolution
```

### **Workshop Operational Routes**
```
GET    /api/workshops/{tenant_id}/dashboard
POST   /api/workshops/{tenant_id}/job-cards
GET    /api/workshops/{tenant_id}/inventory
POST   /api/workshops/{tenant_id}/transactions
GET    /api/workshops/{tenant_id}/reports/profitability
```

---

## Key Performance Indicators (KPIs)

### **System Metrics**
- API Response Time: **< 200ms (p95)**
- Database Query Latency: **< 100ms (p95)**
- Mobile Page Load: **< 3s (LTE)**
- Uptime SLA: **99.9%**
- Data Replication Lag: **< 5s**

### **Business Metrics**
- Tenant Activation: Track signup to first job card creation
- Revenue Per Tenant: Monthly subscription + transaction fees
- Churn Rate: Monthly vs. annual cohort analysis
- Feature Adoption: Module usage heatmaps per tenant type

---

## Deployment Phases

### **Phase 1: MVP (Weeks 1-8)**
- ✅ Super Admin tenant management
- ✅ Triple-field authentication
- ✅ CRM + Job Card management
- ✅ Basic POS integration
- ✅ Bilingual UI (AR/EN)

### **Phase 2: Enhanced Operations (Weeks 9-16)**
- ✅ Full inventory module
- ✅ Procurement integration
- ✅ WhatsApp/SMS notifications
- ✅ Advanced reporting
- ✅ Mobile app preparation

### **Phase 3: Enterprise Features (Weeks 17-24)**
- ✅ Multi-warehouse support
- ✅ Advanced analytics & BI dashboards
- ✅ Native mobile apps (iOS/Android)
- ✅ Integration APIs (Shopify, Accounting software)
- ✅ Compliance & audit trails

---

## Next Documents to Review
0. [Production Specification Framework](./07-PRODUCTION-SPECIFICATION-FRAMEWORK.md)
1. [Database Schema Blueprint](./02-Database/schema.sql)
2. [API Specifications](./03-API-Specifications/endpoints.md)
3. [Component Structure](./04-Frontend-Components/architecture.md)
4. [Security Middleware](./06-Security-Authentication/security-architecture.md)
5. [UI/UX Guidelines](./05-UI-UX-Guidelines/design-system.md)
