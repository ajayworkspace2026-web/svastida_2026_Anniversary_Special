# Svastida Production QA Audit

## Historical audit — 10 October 2026

The figures and status statements in this section are historical snapshots from the 10 October 2026 audit. They are not current production measurements and must not be presented as live state.

Historical database snapshot:
- Active collections: 1
- Active products: 1
- Product images: 1
- Orders: 0
- AI generations: 0
- Site settings rows: 1

Historical notes:
- The storefront, catalogue, cart, enquiry and admin foundations were verified in source and/or against the database at that time.
- Full external live-browser QA was blocked by Vercel SSO protection.
- Supabase Auth leaked-password protection was disabled and required owner action.
- Final logo and favicon assets were pending owner supply.

## Next audit template — 15 December 2026

> This is a new audit template. No new production database counts or live browser results are claimed here until they are collected.

### Audit metadata

| Field | Value |
|---|---|
| Audit date | 15 December 2026 |
| Branch / commit | `main` / `2ba86875ed585110475daa0d1b25fdc7911abdd9` |
| Environment / URL | To be recorded during live audit |
| Auditor | To be recorded |
| Scope | Storefront, admin, AI, orders, WhatsApp, security, SEO, responsive UX and deployment |

### Automated quality gates

| Gate | Result | Evidence / notes |
|---|---|---|
| `npm ci` | NOT RUN IN THIS AUDIT | Run in CI or local project checkout. |
| `npx tsc --noEmit` | NOT RUN IN THIS AUDIT | Record command output. |
| `npm run lint` | NOT RUN IN THIS AUDIT | Record command output. |
| `npm run build` | NOT RUN IN THIS AUDIT | Record command output. |
| Playwright Chromium desktop | NOT VERIFIED | Run full suite; do not skip tests. |
| Playwright iPhone 13 mobile | NOT VERIFIED | Run full suite; do not skip tests. |
| CI pull request checks | PENDING | Link the phase PR and checks. |

### Functional verification matrix

| Area | Verification | Result | Evidence / notes |
|---|---|---|---|
| Home/navigation | All public routes and navigation links | NOT VERIFIED | |
| Collections/products | Active catalogue, images, filters and detail pages | NOT VERIFIED | |
| Cart/checkout | Single and multiple item enquiries | NOT VERIFIED | |
| Measurements | Custom measurements persist into admin | NOT VERIFIED | |
| AI Tailor | Catalogue-grounded response and mobile popup | NOT VERIFIED | |
| AI designer | Upload, generation, refinement, selection and enquiry | NOT VERIFIED | |
| WhatsApp | Persist-first behavior, delivery status and fallback | NOT VERIFIED | |
| Admin | Authentication, CRUD, orders and storage dashboard | NOT VERIFIED | |
| About | Editable story, milestones and empty states | NOT VERIFIED | |
| SEO | Metadata, canonical, OG image, sitemap, robots, favicon | NOT VERIFIED | |
| Mobile | Navigation, dialogs, forms and checkout | NOT VERIFIED | |
| Performance | Lighthouse or equivalent desktop/mobile run | NOT VERIFIED | |

### Security findings and owner actions

- [ ] **OPEN — Supabase leaked-password protection is disabled.** Owner must enable it in Supabase Auth settings.
- [ ] Run Supabase security advisor and record all findings.
- [ ] Verify RLS on every public table and storage policies on every bucket.
- [ ] Verify all admin pages and API routes enforce server-side admin authorization.
- [ ] Verify no service-role or provider secrets are exposed to client bundles.
- [ ] Verify public APIs have appropriate rate limits.
- [ ] Verify customer data and uploaded fabric privacy.
- [ ] Confirm backups and recovery procedure.
- [ ] Enable GitHub `main` branch protection requiring CI checks.

### Blocked on owner

- [ ] Supply final Svastida logo and favicon source asset.
- [ ] Supply approved brand photography and real brand story/milestones.
- [ ] Configure production Gemini and image-provider credentials and confirm model entitlement.
- [ ] Configure WhatsApp Business Cloud API credentials and business number.
- [ ] Enable Supabase leaked-password protection and review advisor findings.
- [ ] Enable GitHub branch protection.
- [ ] Confirm production domain, DNS and Vercel environment values.
- [ ] Confirm backup/recovery owner and retention policy.

### Audit sign-off

| Role | Name | Date | Sign-off |
|---|---|---|---|
| Engineering | | | |
| Business owner | | | |
| QA | | | |
