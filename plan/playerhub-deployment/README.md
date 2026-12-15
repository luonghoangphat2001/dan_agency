# PlayerHub production deployment

Server: `180.93.63.93`, working directory: `/srv/playerhub`.
Connect from this workstation using `ssh dan_ai` (dedicated local key).

## Layout

- `api/`: API branch source, including the existing workspace fix that registers the orchestration migration before performance indexes.
- `openclaw/`: OpenClaw branch source; the production image installs Playwright Chromium and Linux dependencies.
- `aichat/`: Manager production bundle built with `VITE_API_URL=https://api.playerhub.io.vn/api`.
- `secrets/`: protected runtime env files; never commit or include in Docker build contexts.
- `backups/`: the user-selected October 2 database backups; both restored into new databases.

The checked-in Compose and Dockerfile examples contain no credentials. The remote env files contain independently generated database passwords and a shared API/OpenClaw integration secret. Provider credentials were carried securely from workspace configuration.

## Operations

```sh
ssh dan_ai
cd /srv/playerhub
docker compose ps
docker compose logs --tail=100 api openclaw ollama
```

Use `docker compose build api openclaw` after source changes, then `docker compose up -d --no-build api openclaw`. Preserve a prior image tag before future deployments. Do not use `docker compose down -v`; named volumes contain production databases and uploads.

Host Nginx serves Manager and proxies API/OpenClaw to loopback ports. Certbot manages the three production certificates; its renewal timer is enabled. Cloudflare must use Full (strict). The saved `nginx.conf` is the initial HTTP configuration before Certbot adds TLS.

Ollama uses the small CPU-only `alpine/ollama` image with `qwen2.5:0.5b`, private Docker networking and an 800 MB memory limit. The model was tested with an actual generation request. Kimi uses the existing API credential with `https://api.moonshot.ai/v1` and `kimi-k2.6`; authentication succeeds, but inference returns quota error 429 (insufficient account balance).

Ecommerce is deferred to `ecommerc-mycompany`. No ecommerce application is deployed here. Manager's learning link temporarily points to Manager itself because dan-learning is outside this migration.

GitHub authentication has been renewed. Workflows on api, ai, and openclaw now upload commit artifacts, deploy through /usr/local/bin/playerhub-deploy, verify container health, and check public HTTPS endpoints. GitHub uses a dedicated SSH key and pinned SSH_KNOWN_HOSTS. The helper serializes server releases with flock; container images use immutable SHA tags plus an active tag, with automatic rollback on failed health checks. Manager releases switch through an atomic symlink. Runtime secrets remain on the VPS.

## Verified deployment results

All three public hostnames returned HTTP 200 after Cloudflare was changed to Full (strict). API CORS allows Manager with credentials; Manager deep links load. API and OpenClaw Docker health checks pass after container recreation. Chromium launched successfully. OpenClaw can reach the API; API can reach Ollama. OpenClaw's authenticated metrics endpoint returned 401 without the integration secret and 200 with it.

The control/status endpoint now reads operational counts from the real database repository and returns query failures through Express error middleware. Production HTTP 200 and 42 local tests verified the correction. Admin login was not verified with real credentials because the existing account password was unavailable; restored account hashes were preserved. Login requests returned temporary 502 responses during API container replacement; invalid-credential login was subsequently verified in the actual browser. API deployment recreates the container and may briefly interrupt requests.

The VPS has approximately 1.6 GB free during release builds after builds. Avoid pulling large models onto this server.


## Final login, CI and Discord verification

All three GitHub deployments completed successfully. Admin login was verified in the real browser after adding the required JWT_SECRET to API and OpenClaw runtime env files. The deploy helper now validates required env keys before rollout and is installed through an atomic file replacement.

Discord runs as the separate Compose bot service (`node bot.js`), using the same active API image. Its env files combine shared API settings with protected Discord-only credentials in secrets/bot.env. API rollouts update both api and bot services. Telegram remains disabled.

Discord's restored database setting remains nvidia. A real settings-driven request failed over from NVIDIA (410), past unavailable hosted providers, to Ollama successfully. No provider selection is forced in the bot env and no existing fallback code was changed. The Discord gateway reports the bot online. An end-user Discord message is the remaining interaction check.


## Python engine runtime

Python source is temporarily located at /srv/playerhub/api/engine, while its Git source remains on the independent engine branch. Compose builds Dockerfile.runtime with requirements-runtime.txt; this matches current imports without installing unused ML training packages. The engine has no public port and a 192 MB memory limit. API and bot env files inherit AI_ENGINE_URL=http://engine:8000.

The Node client maps userId/executiveRole to the Python user_id/executive_role schema and unwraps StandardResponse.data. Contract tests, Python health and direct orchestration have passed. Engine reports currently use the repository department_findings.json template; these are not live departmental metrics. The existing RAG implementation is also a scaffold.

Provider blockers confirmed during configuration review: Gemini/Claude/DeepSeek reject their supplied credentials; Cloudflare token/account settings are placeholders; vLLM has no running inference service. None of these are fixed by model switching. Existing platform settings and fallback order are preserved.

Engine/API rollout verification: GitHub Actions run 48976380717 succeeded. The authenticated CEO Daily Brief returned HTTP 200 with synthesis present and notificationSent=false. All nine API contract/controller/service tests passed. Remaining disk space after runtime deployment is approximately 580 MB.

NVIDIA credential rotation: protected local and VPS API env files updated; API and bot recreated. Hosted NVIDIA inference verified with HTTP 200 using a currently listed text model. The existing NVIDIA model setting is retired (absent from the live catalog); no model/provider settings were changed, following the user instruction. Credit balance was not independently verified.


## Discord response resilience

Discord now uses NVIDIA with the live catalog model nvidia/nemotron-3.5-lightning-30b-a3b, as explicitly requested after key rotation. API and bot inherit the same protected provider env settings.

OpenAI-compatible content blocks are normalized into text; structured routing objects are serialized as JSON. Empty/invalid model output is rejected before it reaches Discord transport. Explicit model refusals remain unchanged. The agent no longer returns a tool response object as a final answer. If web lookup is unavailable, general questions continue through plain model chat with an explicit online-verification notice. If tool-safe summarization fails after successful search, plain chat receives bounded search reference data. Failed scheduling actions are not reported as completed or converted into knowledge answers.

Twenty-three regression tests passed, including unavailable search, final tool response handling, content normalization, refusal preservation and nonempty bot transport payloads.


NVIDIA short-chat mode: NVIDIA_CHAT_ENABLE_THINKING=false is applied only to plain chat/routing completions, leaving agent tool-call defaults intact. This avoids exhausting the short completion budget on reasoning before emitting answer text. The vendor API check returned text with reasoningLength=0. Twenty-four targeted tests passed after adding this option. The first live search-offline check exposed missing NVIDIA answer text and was not counted as a successful runtime verification.
