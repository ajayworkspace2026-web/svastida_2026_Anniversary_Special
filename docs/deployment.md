# Svastida deployment runbook

## 1. Supabase

Create a Supabase project and run every SQL file in `supabase/migrations/` in filename order.

Create one Supabase Auth account for the administrator. After the account exists, run:

```sql
insert into public.profiles (id, full_name, role)
values ('AUTH_USER_UUID', 'Store Admin', 'admin')
on conflict (id) do update
set role = 'admin';
```

Never expose `SUPABASE_SERVICE_ROLE_KEY` to browser code.

## 2. Runtime environment variables

Configure the following values in Vercel for each environment.

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Production | Canonical site origin and metadata base URL. |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL used by browser and server clients. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable/anon client key. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy fallback | Used only when the publishable key is absent. Prefer the publishable key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server operations | Privileged server-only database and storage access. Never use a `NEXT_PUBLIC_` prefix. |
| `SVASTIDA_ADMIN_ID` | Optional | Admin login alias expected by the admin login flow. |
| `SVASTIDA_ADMIN_EMAIL` | Admin setup | Email associated with the Supabase Auth administrator. |
| `GEMINI_API_KEY` | AI Tailor | Server-only Gemini API key for `gemini-2.5-flash`. |
| `AI_PROVIDER_API_KEY` | AI designer | Server-only key for the image-edit provider. |
| `AI_PROVIDER_BASE_URL` | Optional | Image provider API origin; defaults to `https://api.openai.com`. |
| `AI_IMAGE_MODEL` | Optional | Image-edit model name; code default is `gpt-image-2.5-flare`. Confirm provider model availability before enabling generation. |
| `WHATSAPP_ADMIN_NUMBER` | Click-to-chat | Business WhatsApp number used to create the customer fallback link. |
| `WHATSAPP_ACCESS_TOKEN` | Optional Cloud API | WhatsApp Business Cloud API bearer token. |
| `WHATSAPP_PHONE_NUMBER_ID` | Optional Cloud API | WhatsApp Business phone-number ID. |
| `WHATSAPP_GRAPH_API_VERSION` | Optional Cloud API | Graph API version, currently configured as `v23.0`. |
| `GOOGLE_SHEETS_WEBHOOK_URL` | Optional | Protected webhook endpoint for enquiry sync, if enabled in the order route. |
| `GOOGLE_SHEETS_WEBHOOK_SECRET` | Optional | Shared secret for the optional enquiry webhook. |

The current code reads `GEMINI_API_KEY` for Tailor and `AI_PROVIDER_API_KEY`, `AI_PROVIDER_BASE_URL`, and `AI_IMAGE_MODEL` for image generation. Do not configure the obsolete `AI_CHAT_MODEL` variable; Tailor currently pins `gemini-2.5-flash` in code.

Copy `.env.example` to `.env.local` for local development. Never commit real secrets.

## 3. Vercel

Import the GitHub repository into Vercel as a Next.js project.

- Build: `npm run build`
- Install: `npm ci`
- Node.js: 22.x or later

Only `NEXT_PUBLIC_*` values are intended for browser exposure. Review Vercel's environment scope (Development, Preview, Production) and redeploy after changing values.

## 4. First production setup

1. Open the deployed site.
2. Sign in at `/sree`.
3. Confirm the administrator can open the protected dashboard.
4. Configure brand/contact/about settings.
5. Create at least one collection and one active product.
6. Submit a test enquiry and confirm it appears in `/sree/orders`.
7. Verify WhatsApp click-to-chat.
8. Configure and test AI providers only after valid credentials are supplied.

## 5. WhatsApp launch modes

Click-to-chat uses `WHATSAPP_ADMIN_NUMBER`. Automatic server delivery additionally requires all Cloud API variables. Keep click-to-chat available as a fallback if Cloud API delivery fails.

## 6. AI launch checks

- Tailor uses Gemini `gemini-2.5-flash` and `GEMINI_API_KEY`.
- Image generation sends an image edit request to `{AI_PROVIDER_BASE_URL}/v1/images/edits`.
- Verify the configured image model is available to the selected provider before enabling the feature.
- Confirm uploads are private and generated output visibility is intentional.
- Confirm server-enforced quotas before public launch.

## 7. Quality gates

Run:

```bash
npm ci
npx tsc --noEmit
npm run lint
npm run build
npm run test:e2e
```

Playwright runs Chromium desktop and iPhone 13 mobile projects. Do not skip failing tests to obtain a green result.

## 8. Owner-only provider and account actions

- Enable leaked-password protection in Supabase Auth.
- Run the Supabase security advisor and resolve/accept findings.
- Enable GitHub main-branch protection and require CI.
- Confirm production secrets and provider permissions.
- Configure database backup/recovery.
- Attach the final custom domain and verify DNS/TLS.

## 9. Provider-dependent limits

The admin storage meter is an application-level reporting limit. It does not increase provider storage capacity. AI model availability, quotas and WhatsApp permissions depend on external provider accounts and credentials.
