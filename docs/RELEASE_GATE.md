# Non-AI release gate

Payments and AI are deferred. Do not merge until evidence is recorded.

## Required commands

Generate and review package-lock.json if absent using npm install --package-lock-only, then commit it. Run npm ci, npx tsc --noEmit, npm run lint, npm run build, npx playwright install --with-deps chromium webkit, npm run test:e2e, npm audit --omit=dev. Investigate high/critical findings; do not force upgrades blindly.

## Security blockers

- Verify RLS for profiles, customers, orders, order_items, products, collections and all storage buckets. Anonymous and non-admin users must not read customer data or write catalogue/admin records.
- Verify server-side authorization on every admin route and mutation; hidden URL is not authorization.
- Enable leaked-password protection and verify admin MFA/access controls.
- Add durable checkout rate limits and idempotency; make customer/order/items persistence atomic. Existing compensating deletes are not transactions.
- Review archived AI storage visibility and retention; do not delete customer records without approval.
- Review dependency audit and secret scanning. Verify production secrets are server-only.
- Verify WhatsApp recipient and optional Sheets webhook secret; use synthetic orders on isolated staging data.

## Preview acceptance

Desktop and mobile: homepage, catalogue, real product details, size/custom measurements, cart reload, checkout, saved order and WhatsApp fallback, admin sign-in, unauthorized access denial, product/collection management, all five storage buckets, privacy/returns/shipping, accessibility and performance. Verify no AI promotions or public AI processing. Check canonical URLs, sitemap, robots, favicon and social assets. Confirm backup and rollback.

## Evidence

Record commit SHA, command outputs, preview URL, test counts, security findings and owner approvals. No successful execution or live verification has been established by this document.
