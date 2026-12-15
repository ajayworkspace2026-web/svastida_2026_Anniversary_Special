# Phase 2 release gate — do not merge yet

Staging project: rrgqqmgyhcsqrstewsnb (Free). Production untouched.

Verified in staging: checkout sale price, replay, changed payload conflict, phone and global limits, forced item failure rollback, two parallel checkout calls with one order/customer/item/request, customer isolation, role escalation denial, admin customer access, anonymous active About image visibility. Security advisor reported two informational service-only RLS tables and no warnings/errors before About schema addition.

CI 284 passed dependency installation, production audit, typecheck, lint, build and browser smoke tests. CI 285 was running at last check. SQL tests are not automatically run by that CI.

Release blockers: authenticated browser login with isolated staging credentials; formal migration generation and clean baseline replay; dependency lockfile and npm ci; automated concurrency regression; final CI on head. Review storage policy scope, idempotency PII retention and order deletion FK, and rate limiter abuse/retention before release.

Apply checkout SQL before deploying dependent API, only after explicit production approval and backup/rollback review. About baseline SQL is staging-only; production already has that table. Do not run it against production.
