# Souqi Platform — Updated Entity Relationship Diagram (ERD)

**Schema Source:** `prisma/schema.prisma` (52 models, 44 enums)  
**Latest Migration:** `20261203180000_industrial_wholesale_ai_expansion` (additive, non-destructive)

---

## 1. Core Multi-Tenant, Factory, Marketplace & AI ERD

```mermaid
erDiagram
    PlatformAccount ||--o{ Membership : holds
    Organization ||--o{ Membership : has
    Organization ||--o| SupplierProfile : has
    Organization ||--o{ Factory : operates
    Organization ||--o| WholesaleAccount : applies
    Organization ||--o| LogisticsProvider : operates

    Factory ||--o{ FactoryDocument : submits
    Factory ||--o{ FactoryVerification : undergoes
    Factory ||--o{ Certificate : holds
    Factory ||--o{ Product : manufactures
    Factory ||--o{ ManufacturingProject : executes
    Factory ||--o{ QualityInspection : receives

    Industry ||--o{ IndustrySchemaVersion : defines
    Industry ||--o{ Rfq : categorizes
    Industry ||--o{ Product : classifies
    Product ||--o{ ProductMedia : has
    Product ||--o{ WholesalePriceTier : prices
    Product ||--o{ BusinessOrderItem : ordered_in

    Organization ||--o{ Rfq : creates
    Rfq ||--o{ RfqInvitation : invites
    Rfq ||--o{ RfqAttachment : attaches
    Rfq ||--o{ Quote : receives
    Quote ||--o{ QuoteLine : contains
    Rfq ||--o| PurchaseOrder : awards
    PurchaseOrder ||--o{ Sample : tracks
    PurchaseOrder ||--o{ ProductionMilestone : tracks
    PurchaseOrder ||--o{ EvidenceFile : stores
    PurchaseOrder ||--o| EscrowHold : secures
    PurchaseOrder ||--o| BusinessOrder : links

    BusinessOrder ||--o{ BusinessOrderItem : contains
    BusinessOrder ||--o{ PaymentTransaction : paid_by
    BusinessOrder ||--o{ Shipment : shipped_by
    PurchaseOrder ||--o{ Shipment : shipped_by
    LogisticsProvider ||--o{ Shipment : delivers
    Shipment ||--o{ ShipmentEvent : logs

    EscrowHold ||--o{ EscrowCondition : unlocks_by
    EscrowHold ||--o{ EscrowLedgerEntry : records
    EscrowHold ||--o{ PaymentTransaction : funded_by

    FinancialService ||--o{ FinancialServiceRequest : receives
    Organization ||--o{ FinancialServiceRequest : submits
    PlatformAccount ||--o| LoyaltyAccount : owns
    LoyaltyAccount ||--o{ RewardTransaction : logs
    PlatformAccount ||--o{ Review : writes
    PlatformAccount ||--o{ SupportTicket : opens
    SupportTicket ||--o{ SupportMessage : contains
    PlatformAccount ||--o{ AiConversation : starts
    AiConversation ||--o{ AiMessage : stores
    AiConversation ||--o{ AiUsageLog : meters
```

---

## 2. 14-Role RBAC Mapping

| BusinessRole | Scope | Legacy Compatibility | Core Capabilities |
|---|---|---|---|
| `SUPER_ADMIN` | Platform | `isPlatformAdmin = true` | Full platform governance, role grants, audit, analytics, system configuration |
| `ADMINISTRATOR` | Platform | `isPlatformAdmin = true` | Operations, verifications, wholesale approvals, catalog & observatory moderation |
| `CUSTOMER` | Buyer / B2C | `accountType = BUYER`, `OWNER` | B2C retail orders, marketplace search, reviews, loyalty, AI assistant |
| `TRADER` | Buyer / B2B | `accountType = BUYER`, `OWNER`/`MEMBER` | Wholesale inquiries, RFQs, bulk orders, negotiations, AI assistant |
| `WHOLESALER` | Buyer / Seller | `BUYER` or `SUPPLIER` | Wholesale account, tiered pricing orders, bulk procurement & distribution |
| `FACTORY_OWNER` | Factory Org | `SUPPLIER`, `OWNER` | Factory profile, documents, verification, products, quotes, POs, escrow, staff |
| `FACTORY_MANAGER` | Factory Org | `SUPPLIER`, `ADMIN`/`MEMBER` | Daily production milestones, samples, quotes, shipments, manufacturing projects |
| `SUPPLIER` | Supplier Org | `SUPPLIER`, `OWNER` | Product catalog, RFQs, quotes, B2B/B2C fulfillment, certificates |
| `MANUFACTURER` | Factory/OEM | `SUPPLIER`, `OWNER`/`ADMIN` | OEM/ODM & Private Label manufacturing projects, BOMs, milestones |
| `IMPORTER` | Trade Buyer | `BUYER`, `OWNER`/`MEMBER` | Cross-border RFQs, incoterms (`FOB`/`CIF`/`DDP`), logistics, financial requests |
| `EXPORTER` | Trade Seller | `SUPPLIER`, `OWNER`/`ADMIN` | Export-ready catalog, certificates, international shipments |
| `LOGISTICS_PROVIDER` | Logistics Org | `SUPPLIER` (`businessRole`) | Logistics profile, shipment creation, tracking event updates, customs status |
| `QUALITY_INSPECTOR` | Quality/Platform | `QUALITY` or platform inspector | Assigned quality inspections, checklists, pass/fail reports, factory audit review |
| `SUPPORT_AGENT` | Platform Support | Platform support role | Support tickets, dispute triage, read-only order/audit investigation |
