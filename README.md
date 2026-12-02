# দৈনিক জাহান · Dainik Jahan

A Vite + React newsroom frontend with an Express API suitable for local Node hosting and Vercel serverless deployment. The archive preserves the original Dainik Jahan logo, editorial metadata, WordPress normalizer, local snapshot, reader routes, and archive tools.

## Local development

1. Install dependencies with `pnpm install` (or `npm install`).
2. Copy `.env.example` to `.env` or configure environment variables in your host.
3. Start with `pnpm dev`; the Express server serves Vite in development on port 3000.
4. Run `pnpm test`, `pnpm lint`, and `pnpm build` to validate the project.

The app uses the bundled `src/data/wpSnapshot.json` when WordPress is unavailable. `WP_BASE_URL`, `WP_APP_USER`, and `WP_APP_PASS` enable authenticated live reads; `WP_APP_PASSWORD` remains supported as a legacy alias. `CRON_SECRET` signs scheduled archive requests.

## API integrations and publication controls

Optional variables are documented in `.env.example`. Translation, AI review and feeds remain disabled until configured; photocard generation additionally requires `PHOTOCARD_ENABLED=true`, and Facebook readiness requires the Graph API version, Page ID and Page token. Secret values must stay server-side and must never use a `VITE_` prefix. `/api/editorial/config` reports readiness booleans only; `/api/editorial/audit` runs deterministic date, source, job, tender and image-policy checks without storing or publishing the draft. When both AI review variables are set, the server POSTs `{ task, draft }` to the configured HTTPS endpoint using a server-side Bearer token and accepts a JSON `{ findings: string[] }` response; provider failures never block local review. Translation uses a separate HTTPS endpoint contract (`{ task, sourceLanguage, text }` → `{ translation }`) and is protected by the same server authorization; public browsers never receive the provider token. Feed registry variables contain JSON arrays of sources with `id`, `name`, `feedUrl`, `region`, `rightsApproved: true`, and `imageReuseApproved`; job/tender items carry `deadline`, and jobs also require `applyUrl` and `organization`.

Editorial source feed slots intentionally start disabled. Connect only feeds whose terms permit aggregation and Bengali translation. Preserve source links and attribution; only display source imagery when the publisher's licensing/terms permit it. Automated checks are advisory, not proof of truth: a human editor must confirm names, quotations, numbers, dates, deadlines, context and corrections before publication. Automatic publishing and Facebook sharing are off by default. Provider calls are server-to-server and require `Authorization: Bearer $CRON_SECRET`; public browser endpoints only run deterministic checks and never spend provider credits. `/api/editorial/private/review`, `/api/editorial/translate`, `/api/editorial/private/photocard`, and `/api/social/facebook/share` never publish newsroom content directly (the Facebook route only distributes a previously published story). Photocard generation requires the explicit opt-in switch and is kind-guarded; Facebook requires `FACEBOOK_AUTO_SHARE_ENABLED=true` and accepts only editor-approved stories already marked published. Public audit/feed endpoints never invoke paid providers.

AI-generated visuals are permitted only for job circulars and procurement/tender stories. They must not be generated for regular news, analysis, opinion, breaking stories or other categories. Original, properly licensed publisher images may be displayed with clear credit.

## Vercel

`api/index.ts` exports the Express application, `vercel.json` routes `/api/*`, `/sitemap.xml`, `/news-sitemap.xml`, and the SPA fallback, and `vite.config.ts` builds the browser app into `dist`. The scheduled archive function requires `CRON_SECRET`; Archive.org upload requires its two optional S3 credentials. Missing optional variables do not block the first deployment or snapshot-backed frontend.

## Data and limitations

Reader bookmarks/preferences and current session draft checks are browser-side conveniences, not editorial CMS storage. Newsletter registrations, contact submissions and archive registries in the supplied Express service are process-memory only; serverless instances are ephemeral. Connect a persistent database and authenticated editorial roles before treating those queues as durable or enabling production publishing.
