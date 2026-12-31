# CertifyOne
One origin via Nginx or Next rewrites. Browser → Next App Router + React Query → /api Express → Prisma → PostgreSQL. Redis backs limits and BullMQ delivery. Private scanned files go to S3. Razorpay signs raw events. SMTP delivers account links and status mail.
## Relationships and boundaries
Users ↔ roles ↔ permissions. Users own sessions, one-use tokens, tickets → messages, notifications and applications. Category → service → ordered fields. Service references a template. Draft creation freezes service, template and pricing. Application → responses, files, history, assignments, calls, one order → attempts → refund. Unique signed payload digests protect replay. Application → certificate revisions → download logs. Audit entries identify actors. Settings store public content and policy.
## API plan
POST /api/auth/{register,login,refresh,logout,verify,forgot,reset,change}. GET /api/me, /services, /verify/:code. POST /applications, /applications/:id/{save,submit,file,assign,call,status,order,issue}. POST /payments/{verify,webhook}. Staff resources under /admin. Scoped reads enforce ownership or assignment.
### Guest access

The applicant routes accept a signed `portal_guest` cookie. The server generates a random owner ID and uses it to scope records. On the first saved application or support request, it writes an inactive, roleless owner row for the existing foreign keys. Applicant contact details belong to the application snapshot. Guest cookies expire after 30 days and cannot open account or staff routes. Existing member sessions retain their original access rules.

### Registration API

Checkout returns the application ID and tracking number. The unique user and request ID pair makes retries safe. The initial status, audit entry and tracking notification are committed together. `POST /api/applications/track` accepts a number, applies the caller's application scope and returns a status summary. Application detail reads include registration fields and file metadata without the file contents.

For a paid registration in ACTION_REQUIRED, the owner submits the reviewed fields, current revision and optional replacement file to `POST /api/registrations/:id/correct`. The API validates the original form type, scans any replacement, locks the application and rechecks status, payment and revision. It updates the matching registration row, increments the revision and returns the same application to paid review. The original payment and tracking number remain unchanged.

## State machine
POST /api/registrations creates a PAYMENT_PENDING application for a configured private assistance service. The API defaults to simulated payments. POST /api/applications/:id/pay creates one DEMO order and one pending attempt for the owner under an application lock. A live Razorpay capture or a simulated checkout records paidAt. The payment and order remain PENDING. The owner uploads a screenshot with POST /api/payments/:id/proof. Administrators view the image with GET /api/admin/payment-proofs/:id and verify with POST /api/admin/payment-proofs/:id/verify. POST /api/admin/payment-proofs/:id/reject removes a pending screenshot, records the reason on the payment and notifies the owner. Replacement creates a fresh proof ID. Verification locks the application, checks the current proof, marks the payment and order SUCCESS and moves the application to PAID_PENDING_APPROVAL. PostgreSQL stores scanned registration documents and payment screenshots separately from list responses.

DRAFT → SUBMITTED → UNDER_REVIEW ↔ FOLLOW_UP_PENDING → USER_CONFIRMED → PAYMENT_PENDING → PAID_PENDING_APPROVAL → APPROVED → CERTIFICATE_PROCESSING → CERTIFICATE_ISSUED. Corrections return through ACTION_REQUIRED to review or paid approval. Prepayment cancellation and rejection close cases. Paid rejection starts full refund. Reissue invalidates prior revision.
## Delivery checklist
1. Scaffold and dependency checks
2. Schema and migration
3. Identity and permissions
4. Responsive public pages
5. Catalogue and form configuration
6. Drafts and customer workspace
7. Staff workspace and assignment
8. Calls and corrections
9. Orders and settlement
10. Decisions and refunds
11. Issuance and delivery
12. Public verification
13. Messaging and reporting
14. Security and regression checks
15. Containers and operations
Gate each increment with available migrations, lint, typechecks, tests and build. Record gaps in README.
