# FeatureRequest

FeatureRequest helps indie builders manage feedback for all their projects in one place. Receive feature requests and bug reports for multiple projects, let your users contact you directly, and connect with other indie founders to share ideas, learn from each other, and keep shipping faster.

## Tech Stack

- Backend: Django, Django Ninja
- Frontend: Django templates, Tailwind CSS, vanilla JavaScript
- Auth/Utilities: django-sesame, django-oauth-toolkit, repo-internal django-embedded-mcp
- Package manager: `uv` with the frozen `uv.lock`; Node is only needed when regenerating Tailwind CSS

## Prerequisites

- Python 3.11
- `uv` 0.9.26
- Node.js (optional, for rebuilding Tailwind CSS)
- Optional: a virtual environment tool (`venv`, `virtualenv`, etc.)

## Backend Setup

1. Install the frozen Python dependency graph:

   ```bash
   uv sync --frozen --reinstall-package django-embedded-mcp
   ```

2. Apply migrations:

   ```bash
   uv run python manage.py migrate
   ```

3. Run the Django server:

   ```bash
   uv run python manage.py runserver 127.0.0.1:8000
   ```

## Frontend Setup

The frontend is served by Django from `projects/templates/projects/app.html` and
`projects/static/projects/`. No separate frontend dev server is required.

Open the app at:

```text
http://127.0.0.1:8000/<owner_handle>/
```

## Embed Widget

Project owners can generate a non-persisted widget snippet from **Project Settings →
Embed Widget**. The loader is isolated from host-page CSS with Shadow DOM and opens the
FeatureRequest form in a same-service iframe. Replace the owner and project values in this
example, or copy the generated snippet from settings:

```html
<script
  src="https://featurerequest.io/static/projects/embed-widget.js"
  data-fr-origin="https://featurerequest.io"
  data-fr-owner="owner_handle"
  data-fr-project="project-slug"
  data-fr-position="right"
  data-fr-color="#06B6D4"
  defer
></script>
```

The widget uses an icon-only conversation-bubble launcher and accepts `left` or `right`
placement plus a six-digit hex accent color. It never
receives an API token and only submits to the FeatureRequest origin. The panel asks one
public-feedback question and creates an anonymous issue immediately after deterministic
validation, Turnstile, moderation, and AI metadata enrichment. The response returns the
public issue URL. Widget requests use server-assigned Medium priority and an opaque
`Website visitor` author without collecting a name or email address.

For a host site with a strict Content Security Policy, add the FeatureRequest/static origin
to `script-src` and `style-src`, and the FeatureRequest application origin to `frame-src`.
For the example above, the minimum additions are:

```text
script-src https://featurerequest.io
style-src https://featurerequest.io
frame-src https://featurerequest.io
```

Set both `TURNSTILE_SITEKEY` and `TURNSTILE_SECRETKEY`. The Turnstile widget hostname must
match the FeatureRequest deployment hostname because the challenge runs inside the iframe.
Every submission is validated server-side against Cloudflare Siteverify with the
`embed_submission` action before rate limiting, moderation, enrichment, or issue creation.
The browser sends `feedback`, a client-generated UUID `submission_id`, and the Turnstile
token. Repeating the same UUID with the same feedback returns the existing issue; reusing it
with different feedback is rejected.

Public widget routes:

- `GET /embed/{owner_handle}/{project_slug}/`
- `POST /api/embed/projects/{owner_handle}/{project_slug}/submissions`
- `/static/projects/embed-widget.js`

`GET|POST /embed/submissions/{token}/verify/` remains available only so verification links
created by older widget versions can finish their original flow.

## Environment Notes

- `ADMIN_URL` configures the Django admin route (defaults to `/admin/`).

## Environment Configuration

Create a `.env` file at the repository root (or set environment variables) for local runs:

- `DJANGO_SECRET_KEY`
- `DEBUG` (defaults to `True` in dev examples)
- `ALLOWED_HOSTS`
- `ADMIN_URL` (default `/admin/`)
- `OPENAI_API_KEY`
- `STRIPE_PUBLIC_KEY`
- `STRIPE_SECRET_KEY`
- `STRIPE_PRICE_ID_30`
- `STRIPE_WEBHOOK_SECRET`
- `TURNSTILE_SITEKEY`
- `TURNSTILE_SECRETKEY`
- `SITEHITS_BOT_KEY` (server-side bot-event collector key)
- `FEATURE_REQUEST_API_BASE_URL` (defaults to `http://127.0.0.1:8000/api`)
- `FEATURE_REQUEST_MCP_HOST` (defaults to `127.0.0.1`)
- `FEATURE_REQUEST_MCP_PORT` (defaults to `8001`)
- `PUBLIC_BASE_URL` (canonical browser/OAuth origin; local default `http://127.0.0.1:8000`)
- `OAUTH_ISSUER` (must exactly equal `PUBLIC_BASE_URL`)
- `MCP_RESOURCE_URL` (local default `http://127.0.0.1:8001/mcp`)
- `MCP_RESOURCE_METADATA_URL`
- `FEATURE_REQUEST_MCP_CORS_ORIGINS` (comma-separated exact origins)
- `FEATURE_REQUEST_TRUSTED_PROXY_IPS` (comma-separated exact proxy addresses)
- `FEATURE_REQUEST_MCP_PRODUCTION_ENABLED` (fails closed on SQLite)
- `DATABASE_URL` (optional locally; production MCP requires PostgreSQL)
- `EMAIL_BACKEND`
- `ADMIN_EMAIL`
- `STATIC_URL`, `STATIC_ROOT`
- `CSRF_TRUSTED_ORIGINS`
- `SECURE_HSTS_SECONDS` (production default `31536000`; development always disables HSTS)

Production HTTPS responses from Django and the MCP ASGI process include
`Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`.
All Django security checks remain enabled. Existing and future web subdomains,
including private ones, must support HTTPS. Keep the lifetime at least one year
to remain eligible for the browser preload list. The header declares preload
consent; inclusion in browser releases requires a separate submission.

The 2026-11-15 domain audit checked the authoritative Route 53 zone and account
zone inventory: the apex is the only web host, with no `www`, wildcard, delegated
child zone, or private zone for this domain. The other records are email DKIM and
DMARC records. The apex has a valid TLS certificate, HTTP redirects preserve the
host/path/query, embedded page assets use HTTPS, and certificate renewal is
enabled with a successful latest run. Recheck these properties when adding hosts
and use the [official preload check](https://hstspreload.org/) before submission.

OAuth redirects default to HTTPS. Native clients retain HTTP only for callbacks
accepted by the existing exact loopback profiles; web clients cannot use this
exception. Reintroducing global HTTP redirects fails the OAuth deploy check.

## Useful Commands

- Django admin shell:

  ```bash
  uv run python manage.py shell
  ```

- Rebuild Tailwind CSS after editing template/static frontend classes:

  ```bash
  npx --yes tailwindcss@3.4.17 -c tailwind.config.js \
    -i projects/static/projects/app.tailwind.css \
    -o projects/static/projects/app.css \
    --minify
  ```

- Build static files locally. Production deploys use the
  [Fabric release workflow](.deploy/README.md) to prepare assets while the site is online.

  ```bash
  AWS_STORAGE_BUCKET_NAME='' uv run python manage.py collectstatic --noinput
  ```

## API Access

The API is available under `/api` and auto-docs are exposed at:

- `http://127.0.0.1:8000/api/docs`

Auth/session endpoints remain outside `/api`:

- `POST /auth/sign-in` accepts an email or handle and sends a one-time link to the account's email address. The session starts when the user opens the valid link.
- `POST /auth/sign-up`
- `POST /auth/logout`
- `GET /auth/me`

### API authentication

- Session-authenticated users can call API endpoints from the web app after sign in.
- Bearer token authentication is also supported for `/api/*`.
  - Header format:
    - `Authorization: Bearer <TOKEN>`
  - Create or revoke credentials from a signed-in browser session with CSRF protection. Bearer tokens cannot manage credentials.
    - `GET /api/auth/tokens`
    - `POST /api/auth/tokens`
    - `DELETE /api/auth/tokens/{token_id}`
  - New tokens default to read-only. Set `can_write` to `true` explicitly when write access is required.
  - `GET /api/auth/agent-token` only checks status. Signing up, opening settings and copying prompts never issue or rotate a token.
  - `POST /api/auth/agent-token/connect` creates the first agent token. It returns 409 when one already exists.
  - `POST /api/auth/agent-token/refresh` replaces an existing secret and preserves permissions unless `can_write` is specified. Pass the displayed `token_prefix` as `expected_prefix` in the JSON body for rotation or as a query parameter for revocation to reject stale actions.
  - Store the token in the integration's credential manager. Prompt presets cannot change access permissions.
  - Response includes full token once on creation (`fr_...` format). The UI stores only a preview `token_prefix` for list responses.
  - Read-only tokens (`can_write: false`) receive `403` on write methods (`POST`, `PUT`, `PATCH`, `DELETE`).
  - Use one authentication method per write. The API returns `403` for writes with both a signed-in session and a bearer token.

### Common routes

Project responses include `open_issues_count`, which counts issues with status `open`.

- `GET /api/health`
- `GET /api/public/featured-projects?limit=3`
- `GET /api/owners/{owner_handle}/projects`
- `GET /api/owners/{owner_handle}/interacted-projects`
- `GET /api/owners/{owner_handle}/issues`
- `GET /api/owners/{owner_handle}/issue-summaries` returns `items`, `total`, `has_requests` and `next_cursor`. Each page contains up to 25 summaries by default. Set `limit` from 1 to 50. Pass `next_cursor` as `cursor` with the same board, filters, search and sort until it is null.
  - Use `project_slug`, `issue_type`, `status` and `priority` to filter. Search titles and descriptions with `q`, or use `#123` to include a request by ID.
  - `sort=recent` follows the existing owner list order by latest comment or creation. Use `newest` for creation time or `votes` for upvote count. Changes to votes and comments can move requests between pages. Restart from the first page to refresh the order.
  - `total` counts matches across pages. `has_requests` indicates whether the board has any requests before filtering. Fetch an individual request by ID for the full description.
- `GET /api/projects/{owner_handle}/{project_slug}/issues`
- `GET /api/projects/{owner_handle}/{project_slug}/duplicate-candidates`
- `POST /api/projects/{owner_handle}/{project_slug}/issues`
- `GET /api/issues/{issue_id}`
- `PATCH /api/issues/{issue_id}`
- `GET /api/issues/{issue_id}/activity`
- `PATCH|DELETE /api/issues/{issue_id}/duplicate`
- `GET|POST /api/issues/{issue_id}/delivery-artifacts`
- `DELETE /api/issues/{issue_id}/delivery-artifacts/{artifact_id}`
- `GET /api/me/request-queue`
- `GET /api/me/issue-changes`
- `POST /api/issues/{issue_id}/upvote/toggle`
- `GET /api/issues/{issue_id}/comments`
- `POST /api/issues/{issue_id}/comments`
- `PATCH /api/issues/{issue_id}/comments/{comment_id}`
- `GET /api/projects`
- `POST /api/projects`
- `GET /api/projects/{project_id}`
- `PATCH /api/projects/{project_id}`
- `DELETE /api/projects/{project_id}`
- `GET /api/projects/{owner_handle}/{project_slug}/spec`
- `PUT|DELETE /api/projects/{project_id}/spec`
- `GET /api/issues/{issue_id}/scope-assessment`
- `POST /api/issues/{issue_id}/scope-assessment/retry`
- `POST /api/issues/{issue_id}/spec-change-proposals`
- `GET /api/projects/{project_id}/spec-change-proposals`
- `PATCH /api/spec-change-proposals/{proposal_id}`
- `GET /api/billing/plans`
- `POST /api/billing/checkout`
- `POST /api/owners/{owner_handle}/messages`
- `GET /api/me/messages`

## MCP Server

FeatureRequest includes an explicit Python `MCPServer[None]` exposing the Agent Contract 1.2.0
request operating workflow over stateless Streamable HTTP. It implements modern MCP 2026-07-28
`server/discover`, per-request protocol headers, and a deterministic 33-tool registry. FastMCP,
loopback HTTP API forwarding, and legacy initialize transport are not used.

`/mcp` is protected by OAuth 2.1 Authorization Code + PKCE S256. Client ID Metadata Documents
(CIMD) are preferred; controlled public-client Dynamic Client Registration (DCR) remains as a
fallback. The initial challenge requests only `read`; mutation tools return an OAuth `write`
step-up challenge. Existing `fr_...` API tokens continue to work under `/api` and are explicitly
rejected by `/mcp`.

The MCP server supplies deterministic queue signals, explainable duplicate candidates,
activity events, and delivery evidence records. It does not make semantic priority or
duplicate decisions for the calling agent, and a stored delivery URL is not verification.
The activity/change feed starts recording with the P1 migration; it does not reconstruct
historical events for existing requests.

Run Django and the MCP server as separate local processes from the same frozen environment:

```bash
uv run python manage.py migrate
uv run python manage.py runserver 127.0.0.1:8000
uv run python -m feature_request_mcp
```

The MCP endpoint is then available at:

```text
http://127.0.0.1:8001/mcp
```

Alternatively, run the ASGI application directly:

```bash
uv run uvicorn feature_request_mcp.asgi:application --host 127.0.0.1 --port 8001
```

OAuth discovery is published at:

- `/.well-known/oauth-protected-resource/mcp`
- `/.well-known/oauth-authorization-server`

Authorization, token, revocation and public-client registration use `/oauth/authorize/`,
`/oauth/token/`, `/oauth/revoke/`, and `/oauth/register/`. Tokens, authorization codes,
refresh-family members, idempotency keys, and client identities in audit data are stored only as
digests or stable redacted identifiers.

The repository is a dual-format agent plugin:

- Agent Plugins 1.0.0 portable package: `plugin.json`, `mcp.json`, and
  `skills/feature-request/SKILL.md`.
- Codex-native companion package: `.codex-plugin/plugin.json` and `.mcp.json`.

Both `mcp.json` and `.mcp.json` contain the local Streamable HTTP URL and no static credential
reference. A compatible client discovers OAuth from the server challenge and metadata. Before a
production plugin release, change both URLs to `https://featurerequest.io/mcp` only after the
immutable MCP release and required real-client acceptance gates pass.

Repository validation commands:

```bash
uv run python scripts/agent_contract.py validate
uv run python scripts/agent_contract.py mapping --check
uv run python scripts/mcp_release.py validate
uv run python manage.py check
uv run python manage.py makemigrations --check --dry-run
uv run python manage.py test
```

The MCP release builder intentionally refuses to create a public descriptor while ChatGPT,
Codex, Claude remote/Desktop, or Claude Code evidence remains pending. Runtime requirements are
documented in `docs/mcp-deployment-handoff.md`; MCP implementation does not alter the project's
existing deployment process.

Bootstrap tool:

- `get_account_capabilities` (bootstrap; capability catalog and project-count limit)

Project tools:

- `list_projects`
- `get_project`
- `create_project`
- `update_project`
- `delete_project` (destructive; requires `get_project`, explicit user direction, and a matching confirmation id)
- `list_archived_projects`, `archive_project`, `restore_project`

Renaming a project keeps its original slug. Shared board, request, product scope
and widget URLs continue to use that address.

Project settings includes Archive beside Delete. Owners restore projects from
Settings → Archived projects. Archive retains the slug and all data, hides the board
and child content from normal web/API/MCP access, and frees active-project capacity.
Restore requires available capacity. REST exposes `GET /api/projects/archived` and
`POST /api/projects/{project_id}/archive` or `/restore` with `expected_revision`.
These routes return owner-only archive summaries or minimal lifecycle receipts.
Normative authorization, visibility, capacity, revision, and replay rules are in
`agent/contract.yaml`; the MCP production release gates remain pending.

Product scope tools:

Product scope lists what a product intentionally includes and excludes. The public page uses
`/{owner_handle}/{project_slug}/scope/`; existing `/spec/` links still work. API paths, tool names,
and stored field names retain `spec` for compatibility.

- `get_project_spec`
- `update_project_spec`
- `get_request_scope_assessment`
- `reassess_request_scope`
- `propose_project_spec_update`
- `list_project_spec_proposals`
- `resolve_project_spec_proposal`

Request and evidence tools:

- `list_requests`
- `get_request`
- `list_request_comments`
- `get_queue_snapshot`
- `find_duplicate_candidates`
- `list_request_activity`
- `list_request_changes`
- `list_delivery_artifacts`
- `create_request`
- `update_request`
- `transition_request`
- `add_request_comment`
- `update_request_comment`
- `link_duplicate_request`
- `unlink_duplicate_request`
- `link_delivery_artifact`
- `unlink_delivery_artifact`

Token create/revoke, billing/checkout, bulk close, and bulk mutation are intentionally not
exposed as MCP tools.

### Quick curl examples

```bash
BASE_URL=http://127.0.0.1:8000
TOKEN=YOUR_TOKEN

curl -H "Authorization: Bearer ${TOKEN}" "${BASE_URL}/api/projects"
curl -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"name":"My Product Board","tagline":"Roadmap","url":"https://example.com"}' \
  "${BASE_URL}/api/projects"
curl -X POST -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"title":"Add webhook support","issue_type":"feature","priority":2}' \
  "${BASE_URL}/api/projects/<owner_handle>/<project_slug>/issues"
```
