Run the native Django deployment from the repository root.

```bash
cd .deploy/
fab deploy
```

For changes limited to `projects/static/`, `.deploy/fabfile.py`,
`.deploy/README.md` and `tests/test_deploy.py`, run this command from `.deploy/`.

```bash
fab deploy --static-only
```

This path holds the same cron/deploy lock, checks the exact incoming revision,
requires a clean tracked server checkout, unchanged environment, and no pending
migrations or model changes. It records `.deploy-previous-revision` before
activation. It skips environment upload, dependency sync, and migration writes.
If activation or verification fails, it restores that revision, republishes its
static files, restarts the existing services, and verifies public health and
migration consistency before reporting the failed release. Non-static changes
are rejected before checkout mutation.

## Preparation while the current release serves requests

Both commands hold the shared cron/deploy lock. Fabric fetches and pins
`origin/main`, checks the current checkout, migrations and public health,
and records `.deploy-previous-revision`. It extracts the target commit with
`git archive` in a private temporary directory. If `pyproject.toml`, `uv.lock`
or `packages/` changed, it syncs a temporary virtualenv for this build.

`collectstatic` builds files on disk with an in-memory SQLite database and
no S3 backend. When the environment is unchanged, `config.static_release`
lists the S3 static prefix and uploads missing content-hashed files. The
running release keeps its original URLs, unversioned files and manifest.
Fabric fetches again to check the pinned revision before activation. A build,
pre-upload or revision check failure leaves the current services running.

## Full release activation

1. Pause `/etc/cron.d/stageops-{PROJECT_NAME}` by moving it to the ignored
   `.stageops-{PROJECT_NAME}-deploy-paused` filename. Stop the web socket,
   web service and MCP service before changing the shared checkout.
2. Reset the server checkout to the pinned revision. Upload `../.env-prod`
   (preferred) or `../.env` to `/srv/apps/{PROJECT_NAME}/.env` when available.
   Sync the production virtualenv with the frozen lockfile.
3. Apply migrations, publish the staged assets and run `check --deploy`.
4. Verify the revision and absence of pending migrations. Restart MCP and
   the existing `app@{PROJECT_NAME}.socket`.
5. Check the homepage and MCP discovery, then verify the revision and migrations
   again. Restore the project crontab only after these checks pass.

A failed full activation leaves web/MCP stopped and the project crontab paused, even
after the deploy lock is released. It refuses another deploy while that paused
crontab exists. Recover using the recorded revision only after checking its
compatibility with the current schema, environment and dependencies. Otherwise
roll forward. Do not reverse migrations blindly. After recovery checks pass,
restore the saved crontab to its original filename. Static-only releases retain
their automatic previous-revision recovery and don't pause the crontab.

## Static publication

`collectstatic` builds content-hashed assets and a manifest for Django's
`static` template tag. The widget loader's CSS dependency is rewritten as part of
this step, so CSS-only changes also version the loader. S3 uploads use a one-year
immutable cache policy for hashed files and revalidation for unversioned files
and the manifest.
At activation, the publisher lists the target prefix again, verifies the build
and compares file contents against S3 ETags. It fills in missing hashed assets,
updates changed unversioned files and publishes `staticfiles.json` last.
When the environment changes, all S3 writes use the new target at activation.
Older hashed assets remain available for open pages and third-party embeds.
Do not use `collectstatic --clear` during a release. After S3 publication,
the publisher atomically replaces the local copy of the manifest at
`STATIC_ROOT/<bucket>.json`. This directory must be writable by the app user.
Workers read the local copy on cold start and fall back to S3 if it is missing.
Use the same build and publish steps for each host and for static rollbacks.

Gunicorn reads `gunicorn.conf.py` from the checkout and initializes Django once
before forking workers. Restart the Gunicorn master on code changes. Socket
activation and idle shutdown remain under StageOps control. Local development uses
unhashed paths with `DEBUG=True`; production-style local runs require
`collectstatic`. The test runner uses plain static storage except for the
manifest integration tests.

Local configuration:

- `.credentials.env`: GitHub App ID, installation ID and private-key path.
- `deploy.env`: `PROJECT_NAME`, `DOMAIN`, `GITHUB_APP_REPO`, `DEPLOY_HOST`,
  `KEY_FILENAME`, `DEPLOY_USER` and `APP_USER`.

These local environment files are ignored by Git. StageOps owns the native MCP
service, plain cron entries for OAuth cleanup/health checks, exact `/mcp` nginx
routing and OAuth-safe access logging. Cron invocations write per-job logs under
`/var/log/featurerequest/` and latest state under
`/var/lib/stageops/cron/featurerequest/`; the StageOps full health check monitors
them. The deploy holds the shared cron/deploy lock as `APP_USER` while the mutable
checkout is updated, matching the cron lock's ownership. This contract does not
create or mutate systemd/nginx configuration, Docker, database backups or rollback
infrastructure.
