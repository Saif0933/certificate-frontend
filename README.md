# CertifyOne

A Next.js App Router site, Express REST API and BullMQ email worker. See [architecture](ARCHITECTURE.md) and [PostgreSQL schema](prisma/schema.prisma). New Registration, UAM Migration and Assisted UAM open preparation forms with an editable review. Users complete their application separately on the official portal. The forms use state and district names from the [Local Government Directory](https://lgdirectory.gov.in/) via the [8 December 2026 snapshot](https://github.com/ramSeraph/opendata/releases/download/lgd-latest/districts.08Dec2026.csv.7z).

## Connected development portal

Use Node 22, Docker Desktop, `npm ci` and a local development environment. For a new installation without a .env file, use `node scripts/local.mjs --init` once. Start with `npm run dev` and open [the portal](http://localhost:3108). With local RustFS and `POSTGRES_PASSWORD` configured, the launcher starts Redis, Mailpit, ClamAV and RustFS. On Windows it tries to start Docker Desktop if the local engine pipe is unavailable. Keep the ports local.

- **Local PostgreSQL** uses the generated `DATABASE_URL` on port 55438. The launcher starts PostgreSQL, deploys migrations and seeds missing registration services.
- **Neon** uses a dedicated development database. Replace `DATABASE_URL` in `.env` with its connection string and keep the other local settings. The launcher skips the PostgreSQL container and leaves the external schema and data setup to you. For a new empty database, run `npm run migrate` once, then set `IMPORT_REGISTRATIONS=yes` for `npm run seed`. Use [Mailpit](http://localhost:18025) for verification links. Local OTP previews and password-only local admins require local PostgreSQL.
- **Externally managed services** use `LOCAL_STACK=false`. Provide PostgreSQL, Redis, SMTP, storage and ClamAV separately.

To use the password-only Docker admin while keeping a Neon URL in `.env`, stop the current server and run `npm run dev -- --local`. This uses the separate local database on port 55438. Set `LOCAL_ADMIN_EMAIL` and `LOCAL_ADMIN_PASSWORD` before first seed. Seeding preserves existing passwords. Sign in at [the local admin panel](http://localhost:3108/admin). Stop the server before switching back to `npm run dev` for Neon.

For an optimized local preview, run `npm run build` followed by `npm run dev -- --preview` instead of the development server.

The default frontend uses the API. PAYMENT_MODE=demo simulates checkout with server-side amounts. Accounts, documents, tracking, test screenshots, reviews and support tickets are persisted. Use fictional data. Only the chosen test method is submitted. A demo order cannot issue an official certificate and is excluded from monetary totals. Administrators sign in with MFA and can verify or reject screenshots with a reason. Replacing a rejected screenshot requires no additional payment. Demo refunds complete locally. Set the support mailbox in Settings or CONTACT_EMAIL.

Users sign in with the email and password they registered. To verify an email, follow the emailed link or select **Resend verification email** in the dashboard's **Profile** section. Local Docker development also shows a six-digit code there that expires in five minutes. Set LOCAL_OTP_PREVIEW=0 to disable the local preview.

For the first local administrator, verify a separate account through [Mailpit](http://localhost:18025), then run `npm run bootstrap -- --local` interactively and enroll the authenticator. The command only targets the local certify database.

## Optional browser-only demo

Continue to payment creates a ₹499 test checkout. No money moves and form details stay on the page. Upload a fictional screenshot after checkout. Open `/admin` in another tab of the same browser profile and choose **Payments → Needs review → View**. Check the reference, tick the confirmation and choose **Verify payment**. The demo stores screenshots in IndexedDB, visible to anyone using that browser profile. Clear site data to remove them. Use only test images.

Set NEXT_PUBLIC_STATIC_DEMO=true before starting development or building to explicitly select the standalone browser demo. Clear the flag and rebuild to return to the connected portal.

The login dialog opens on arrival. Choose **Fill demo details** or enter `demo@example.com` and `DemoPass1234`, then select **Login**. This sample profile and its test activity stay in the current tab. The demo login is unavailable in backend mode. For a separate profile, create an account with fictional details and a unique test password, then sign in using the same email and password to continue to the requested service. The browser remembers accounts, applications and simulated payments for that site. Sign-in sessions are per tab. Clear site data to reset the demo. Sample PDFs use fictional names and IDs from `SAMPLE-001` to `SAMPLE-003`.

## Local registration backend

With Node 22, the project dependencies, Docker Desktop and a development `.env` containing `POSTGRES_PASSWORD`, `JWT_SECRET`, `MFA_KEY` and `MAIL_FROM`, run `npm run backend:local`. Open [the local registration portal](http://localhost:3118). Use a new account and fictional details. Browser demo accounts are separate.

The launcher starts the `udyamseva-check` Compose project, uses PostgreSQL on 55438 and Redis on 56388, deploys migrations, seeds three registration services, builds Next.js in API mode and starts the API on 4108 and the email worker. Wait for ClamAV to finish loading before uploading a document. Verification messages go to [Mailpit](http://localhost:18025). The launcher disables live payment credentials and certificate issuance. It does not start object storage for the separate generic certificate workflow.

The opt-in development seed `IMPORT_REGISTRATIONS=yes` adds missing checkout services at ₹499 each without changing existing assignments or prices. The live catalogue remains admin-managed. Stop the development stack before switching Compose projects since they share host ports. Rebuild before switching the mode of a production build.

For a browser check against the local backend, set `BACKEND_E2E=1` and `ORIGIN=http://localhost:3118` in a separate terminal and run `npm run e2e -- backend-registration.spec.ts`. This creates a synthetic account and three applications. Stop the launcher with Ctrl+C. Stop its containers with `docker compose -p udyamseva-check -f compose.yaml -f compose.local.yaml stop`. Database volumes persist.

## Local use with the backend

Set `NEXT_PUBLIC_STATIC_DEMO=false` before starting development or building the web app for backend use. Rebuild and redeploy when changing modes. The following backend setup applies only in that mode.

The current workspace has an ignored development environment. Keep this file private. Local SMTP delivers to [Mailpit](http://localhost:18025), which has no inbox authentication. Use synthetic information only. Do not expose development ports to other machines.

1. Open [CertifyOne](http://localhost:3108) and register. Customers can sign in immediately with their email and password. Verify the email in Mailpit to receive application updates by email. Staff need verified email and an authenticator code. The origin must match exactly, including the port.
2. For first admin setup use a separate verified account. Run `npm run bootstrap` in a private interactive terminal. It prompts for that email and a TOTP enrollment code. It refuses to run if a super admin exists. Clear terminal history and scrollback. Log back in with MFA. Public signup always creates a USER.
3. In Catalog create the issuer template, category and service, add any required document and image fields, and publish. Fees and fixed taxes are integer paise. Set field keys once, options as comma-separated values and numeric limits as values or character lengths. The initial service, pricing, applicant and template are frozen at draft creation.
4. Apply with a customer account. Save a draft, upload evidence and submit. Staff can be promoted by the super admin under Users. Use securely provisioned base32 TOTP secrets. Support access is scoped to assigned cases. Only administrators can make final payment or issuance decisions.
5. Start review, log a call with USER_CONFIRMED, confirm the application and separately enable payment. Use the simulated checkout while PAYMENT_MODE=demo. An application in paid review can be sent back for corrections without requiring a second payment.
6. After manual payment verification, approve or reject with remarks. Paid rejections create a full refund request for an administrator to process under Refunds. For issuance use a private official PDF or generate a PDF with QR. Only use an organization with documented authority and list its exact name in AUTHORIZED_ISSUERS. Leave the development issuer disabled. Reissuing revokes the old record.
7. Public verification accepts the generated number or code. QR codes open the same route. The portal never publishes holder names. Uploaded PDFs are preserved unchanged, so their existing content must be checked manually.

### Payment review with the backend

Run migrations and regenerate the Prisma client before starting the updated API. Configure ClamAV. Live payments also require PAYMENT_MODE=razorpay, all three Razorpay keys and webhook delivery. For private assistance, associate a published service with each supported form using **Dashboard → Catalog → Checkout form**. Each form can have one service. The configured fee and tax apply. Continuing to payment submits the reviewed form and supporting document to the database. These applications go directly to payment. Leaving a form unassigned keeps local preparation and the free official portal available.

After a demo payment or a gateway capture, open **Dashboard → Payments → Upload screenshot**. Use a PNG or JPEG up to 5 MB and 16 megapixels. Show the amount and reference and hide unrelated banking details. The owner can replace the image until verification. Administrators sign in with MFA and use **/admin → Payments → Needs review → View** to check the latest image against the transaction. Click **Verify payment** only after confirming the reference and amount. The receipt becomes available after verification. Application approval is separate. The database records the reviewer and time.

### Approving applications

After checking the payment, review the application and click **Approve** in the same panel. To return later, choose **Payments → Awaiting approval → View** or open the application under **Users**. The applicant sees **Approved** in their dashboard and application timeline. Approval applies to the Udyamseva application. It does not issue a government certificate.

### Recreate locally

Use Node 22, npm and Docker Compose v2. Use a clean workspace with no existing environment file for the first command with --init. It generates local secrets and refuses to overwrite a file. Keep those keys with protected backups.

```powershell
npm ci
node scripts/local.mjs --init
npx prisma generate
npm run migrate
$env:IMPORT_REFERENCE='yes'
npm run seed
npm run dev
```

For this existing workspace restart dependencies with `node scripts/local.mjs`, then run `npm run dev` only when the other web/API/worker processes are stopped. Wait for ClamAV to be healthy. The optional reference import reads prisma/reference.json once into an empty development catalogue. No service type or fee is hardwired into checkout or rendering. Skip the flag for an empty catalogue.

### Verification

- `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`, `npm audit`.
- Run `npm run e2e` against a started server after `npx playwright install chromium --only-shell`. Set MAILPIT=1 only for the local signup test. It creates a synthetic user and draft in the database of the running server.
- Integration testing requires an isolated database ending in /certify_test and separate Redis logical database with no worker. The following PowerShell session is for tests only. Provision the database once with `docker compose exec -T db createdb -U postgres certify_test`. Tests add synthetic records. FILE_TEST=1 requires local S3 and scanning. Omit it for the reduced CI test using document metadata fixtures. Neither mode contacts Razorpay.

```powershell
$env:DATABASE_URL='postgresql://postgres:'+([uri]::EscapeDataString((Get-Content .env | Select-String '^POSTGRES_PASSWORD=').Line.Substring(18)))+'@127.0.0.1:55438/certify_test'
$env:REDIS_URL='redis://127.0.0.1:56388/10'
$env:IMPORT_REFERENCE='yes'
npm run migrate
npm run seed
$env:INTEGRATION='1'
$env:FILE_TEST='1'
npm test
```

### Vercel and Neon

Use the repository root and the Next.js preset. Leave the install and build overrides disabled so Vercel reads `vercel.json`. The build generates Prisma types for the registration form and runs `npm run build`. It does not migrate or seed a database.

For a single Vercel production deployment, leave `API_ORIGIN` unset and keep `NEXT_PUBLIC_STATIC_DEMO=false`. The catch-all route in `pages/api` runs the Express app in `backend/` as one function. Set the server-only `DATABASE_URL`, `JWT_SECRET`, `MFA_KEY` and HTTPS `ORIGIN` in production. Vercel's project production domain is used for same-origin requests when available. Preview builds do not expose the production API. Keep the local administrator credentials out of Vercel.

Deploy the Prisma migrations to the target database separately. The `PortalRequestWindow` table stores short-lived counters for rate limits and one-time codes across function instances. Check `/api/health` for database connectivity and `/api/services` for the seeded catalogue. Local Docker mode continues to use Redis.

Use a reachable SMTP server and `MAIL_FROM` for account verification and password reset emails. Uploads require accessible private object storage and a scanner. The function does not run the background worker. For queued notifications and storage cleanup, deploy the standalone API and worker with Redis and set `API_ORIGIN` to the HTTPS API origin without a trailing slash or `/api`. Redeploy after changing the routing settings.

### Runtime and deployment

The Next frontend serves 3108 and proxies local API requests to 4108. The production proxy sends /api directly to api:4000. GET /api/health queries Postgres and Redis. GET /api/openapi.json includes access levels, request schemas, headers, pagination and errors. GET /api/applications, /api/admin/users and /api/support return {rows,total} with one-based pages. Receipts are served as PDFs directly. The worker deletes uncommitted and replaced objects using StorageCleanup. Browser POSTs require the configured Origin and X-Portal header set to 1, except the raw signed payment webhook. Session and refresh tokens use HttpOnly cookies. The readable presence flag carries no credential.

Use a **separate deployment environment**. Populate secrets from a secret manager using .env.example as the variable inventory. Do not copy the development file or reuse local volumes. Use independent random keys for JWT_SECRET and MFA_KEY (64 hex characters each) and a URL-safe random database password. Set ORIGIN to the canonical HTTPS origin with no trailing slash. Configure private encrypted S3 storage, restricted service IAM permissions, versioning, object lifecycle policies and an HTTPS endpoint reachable by browsers. Set SMTP_URL and MAIL_FROM. Use private networking, restrict Redis access and protect database and queue volumes at rest. Configure retention with NOTIFICATION_DAYS. Link tokens in queued emails are sensitive.

Only when switching to live payments, set PAYMENT_MODE=razorpay and configure RAZORPAY_ID, RAZORPAY_SECRET and a separate RAZORPAY_WEBHOOK_SECRET. Enable automatic capture and subscribe /api/payments/webhook to payment.captured, payment.failed, refund.processed and refund.failed. Validate genuine sandbox signatures, method availability, duplicate deliveries, retries, delayed capture, reconciliation and refund failures before switching credentials. Checkout signature verification alone never approves a transaction. Use the staff Reconcile payment action if capture delivery is delayed. See [Razorpay checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and [webhook validation](https://razorpay.com/docs/webhooks/validate-test/).

Issue a trusted TLS certificate for the domain and mount tls/fullchain.pem and tls/privkey.pem. Configure automated renewal and reload Nginx after renewal. Match the Nginx upload ceiling to MAX_MB plus multipart overhead. Run these commands from a clean deployment host after reviewing environment and access controls.

```sh
docker compose -f compose.yaml -f compose.production.yaml up -d db redis scan
docker compose -f compose.yaml -f compose.production.yaml build
docker compose -f compose.yaml -f compose.production.yaml run --rm api npm run migrate
docker compose -f compose.yaml -f compose.production.yaml run --rm api npm run seed
docker compose -f compose.yaml -f compose.production.yaml up -d
docker compose -f compose.yaml -f compose.production.yaml exec api npm run bootstrap
```

Register and verify the initial operator before the final command. Keep bootstrap environment variables empty when using interactive bootstrap. A separate headless seed option accepts all five ADMIN_ variables for a new account only. Remove them immediately after provisioning. CI runs on GitHub Actions. Deployment to an external environment requires an operator-controlled target.

### Backup and restoration

Use daily encrypted, access-controlled off-host backups plus point-in-time recovery. Keep MFA and object encryption keys separately backed up. Back up object versions together with the metadata database. On Windows avoid piping binary dumps through Windows PowerShell. For example, using the base Compose database service on the same project:

```sh
docker compose exec -T db pg_dump -U postgres -Fc -f /tmp/certify.dump certify
docker compose cp db:/tmp/certify.dump ./certify.dump
docker compose cp ./certify.dump db:/tmp/restore.dump
docker compose exec -T db createdb -U postgres certify_restore
docker compose exec -T db pg_restore --exit-on-error --no-owner -U postgres -d certify_restore /tmp/restore.dump
```

Restore into an isolated environment with disabled outbound notifications. Check application counts, payment reconciliation, certificate signatures/verification and object access before switching traffic. Protect and remove temporary copies after verification.

## Release status

Local checks were grouped across milestones. They were not run separately after each of the 15 phases. Tests exercise application submission, calls, authorization boundaries, simulated signed capture/failure/refund events, replay protection, scanned upload, PDF generation, temporary object downloads, verification and revocation. The signed webhook tests use gateway fixtures. The demo tests create orders through the API, reject and replace a screenshot, approve a registration and exercise simulated refund recovery. No provider-side test payment or refund has been made.

Open items before release include provider and issuer onboarding, independent security and accessibility assessment, full load and disaster recovery testing, external delivery and TLS checks, live gateway testing of refunds and retries, configurable refund policy enforcement beyond full refunds, per-record retention and consent administration, expanded OpenAPI response examples, template logos and multilingual font support. Website copy is editable and needs operator review. Keep the system in development until those checks are complete.




