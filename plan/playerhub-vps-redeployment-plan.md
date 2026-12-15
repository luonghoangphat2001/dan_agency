# PlayerHub VPS redeployment plan

Status: Direct VPS deployment completed on 2026-12-12. API, Manager and OpenClaw are online with HTTPS; database backups restored. Ollama inference verified. Kimi is configured but blocked by provider account balance. All three GitHub deployment workflows completed successfully; admin browser login and settings-driven Discord fallback verified. See playerhub-deployment/README.md for operations.
Target: `180.93.63.93`. Initial administration account: `root`.
Credentials must remain outside source control and this document.

## 1. Deployment mapping

| Public hostname | Source | Branch | Target runtime |
| --- | --- | --- | --- |
| api.playerhub.io.vn | dan-api | api | Node container, internal port 3000 |
| aichat.playerhub.io.vn | dan-manager | ai | Built Vue/Vite bundle served by Nginx |
| openclaw.playerhub.io.vn | openclaw | openclaw | Node container, internal port 4000 |
| ecm.playerhub.io.vn | ecommerc-mycompany | To be inspected later | Deferred; no application deployment in this migration |

Use host Nginx for TLS termination and proxy to loopback-bound application ports. Keep databases on a private Docker network with persistent volumes. Deploy each branch independently. Do not deploy dan-learning, dan-ai-engine, Ollama, or Qdrant unless dependency inspection shows a requirement.

## 2. Findings from the current source

The three service workflows still reference `*.hpdev.name.vn` and `/home/hpdev/`. Updating GitHub host/user/password values alone does not migrate these paths or runtimes.

API and Manager workflows use `SSH_PRIVATE_KEY` through ssh-agent; OpenClaw uses `key` and optional `SSH_PASSPHRASE`. None currently consumes an SSH login password. Install a dedicated deployment public key on the new VPS and update the matching GitHub private-key secret. A key passphrase is not the root login password.

The API deployment activates `/home/hpdev/nodevenv/api.hpdev.name.vn/19/bin/activate` and touches Passenger's restart token. Replace this hosting-specific restart flow with container recreation. Manager builds its API endpoint into its bundle; changing server environment after the build is insufficient.

OpenClaw currently uses a hard reset, placeholder secrets, no database bootstrap, and a fallback that starts without its env file. Replace these with immutable release artifacts, required configuration checks, and explicit failures. Inspect its browser dependencies before selecting its final production image.

The workspace Compose file is a development baseline: source bind mounts, publicly published database ports, fallback passwords, and shared interpolation variables need a separate production configuration. Manager's Nginx template expects `PROXY_API_URL`, while workspace Compose supplies `API_URL`; align the names in production.

## 3. Execution sequence

1. **Inventory and backup — 20–30 minutes.** Read-only SSH inspection of OS, CPU/RAM/disk, Docker, Nginx, occupied ports, existing apps and database versions. Confirm GitHub repository, branch heads, secret names, and SSH port without printing secret values. Inspect old production data, uploads, scheduled tasks, and integrations. Record source commit IDs and back up databases, uploads, env files, and proxy configuration. Verify backup readability. Do not overwrite existing VPS applications or databases.
2. **Prepare VPS — 20–40 minutes.** Install the runtime compatible with the inspected OS. Create a dedicated deployment account and key, verify login and host fingerprint, and configure only the permissions needed for releases. Create `/srv/playerhub/{api,aichat,openclaw}` release directories and separate protected environment files. Configure persistent database and upload storage. Expose HTTP/HTTPS and the verified SSH port; bind application ports to loopback and keep databases private. Do not change SSH access until the new login is tested.
3. **Prepare configuration and CI/CD — 30–60 minutes.** Update each service's own `.github/workflows/deploy.yml` on its existing branch. Build artifacts/images on GitHub, tag them with commit SHA, transfer or pull them on the VPS, and preserve the previous release. Use required-config validation, health checks, and automatic application rollback on failed rollout. Use per-service concurrency locks. Ensure build contexts exclude env files, backups, and credentials. Validate image entrypoints, production dependencies, browser support, and health tools. Do not commit local uncommitted changes as part of this migration.
4. **Restore and release — 30–60 minutes plus data transfer.** Provision isolated database users and restore verified production backups into new databases. Do not treat a repository SQL dump as current production data. Quiesce writes and scheduled workers during the final sync; avoid duplicate scheduler execution on old and new hosts. Start databases, API, OpenClaw, then Manager. Verify locally with the intended Host header before changing DNS. Run schema changes only after reviewing them; destructive changes require explicit confirmation.
5. **DNS, HTTPS and acceptance — 20–40 minutes plus DNS propagation.** Point A records for `api`, `aichat`, and `openclaw` to `180.93.63.93`; remove or update conflicting AAAA records. Reserve `ecm` for the later ecommerce deployment without routing it to another app. Configure matching Nginx virtual hosts and certificates after DNS validation, then verify certificate renewal. Test production URLs, login, chat streaming, API-to-OpenClaw calls, persistence across container recreation, and a second GitHub deployment. Record workflow URLs and deployed SHAs. Keep the previous host/release available through the agreed observation window.

Expected hands-on work: approximately 2–4 hours, excluding large database transfers, DNS propagation, and the later ecommerce deployment. Refine after VPS inspection.

## 4. Environment and workflow changes

| Component | Required setting or change |
| --- | --- |
| GitHub SSH | `SSH_HOST=180.93.63.93`, verified `SSH_PORT`, deployment `SSH_USER`, matching `SSH_PRIVATE_KEY`; inspect existing secret names rather than assuming password support |
| API | Set production CORS for aichat and the required OpenClaw origin; verify cookie, proxy trust, callback and redirect settings; use private database access and `OPENCLAW_API_URL=http://openclaw:4000` on the shared network |
| Manager | Build with `VITE_API_URL=https://api.playerhub.io.vn/api`; determine the intended learning link before publishing because dan-learning is outside this scope; configure `PROXY_API_URL` if its `/api/` proxy is retained |
| OpenClaw | Set `SCHEMA_BASE_URL=https://openclaw.playerhub.io.vn/schemas/v1`, `COMPANY_DASHBOARD_BASE_URL=https://openclaw.playerhub.io.vn`, private API URL, verified DB settings and matching integration secrets; leave ecommerce integration disabled or unconfigured until that project is deployed |
| Nginx | SPA route fallback, forwarded protocol/client headers, streaming without response buffering where used, appropriate stream timeouts and WebSocket upgrade only on routes that require it |

Preserve real provider credentials and application secrets securely. Do not copy example passwords into production. Check hardcoded legacy URLs across source, build configuration, database-stored settings, and external callbacks before cutover.

## 5. Acceptance and rollback

| Gate | Passing result |
| --- | --- |
| DNS and TLS | The three active hostnames reach the new VPS with valid matching HTTPS certificates |
| API | `/api/health` passes; real login and an authorized application request succeed |
| Manager | SPA deep links load; built API URL is correct; authenticated chat and streaming work; release SHA matches the workflow |
| OpenClaw | Verified health endpoint passes; one representative worker task and API integration complete; required browser dependencies work |
| Operations | Data survives recreation; scheduled work runs once; repeat deployment succeeds; prior application artifact can be restored |

Before DNS cutover, fix failed gates on the new host while the old host continues serving. After cutover, restore the last known-good application artifacts and matching env/proxy configuration if checks fail. DNS rollback is available only if the old host is still operational. Once writes occur on the new database, reconcile data before sending traffic back; do not blindly restore an old dump. Keep database volumes intact during application rollback.

Next execution action: perform the read-only VPS inventory and verify GitHub SSH key authentication. The ecommerce project is explicitly deferred.
