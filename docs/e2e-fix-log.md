# E2E Fix Log

## FIX-001 — `ecm-dashboard` HTTP 500 on all 8 `/api/v1/storefront/agents/*` endpoints
- **Date**: 2026-12-25
- **Symptom**: All 8 OpenClaw ERP endpoints (`metrics`, `products`, `inventory`, `orders`, `hrm`, `finance`, `logistics`, `operations`) returned `HTTP 500 Server Error` via `https://ecm.playerhub.io.vn/api/v1/storefront/agents/*`, causing OpenClaw timeouts.
- **Root Cause**: VPS root filesystem `/` (`/dev/mapper/vg0-lv--0`, 14G) was 100% full (`0` bytes available). `ecm-dashboard` runs PHP/Apache as `www-data` (which cannot write into ext4's 5% root-reserved blocks), throwing `UnexpectedValueException: Writing to the log file failed: errno=28 No space left on device` in `Monolog\Handler\StreamHandler.php:205`.
- **Action Taken**: Pruned unused Docker build cache (`docker builder prune -af`) on `dan_ai` VPS, reclaiming `2.671 GB` without touching any running containers or database volumes.
- **Files / Commit**: Infrastructure remediation on VPS (no repo code change required).
- **Re-verification Result**: All 8 endpoints via `playerhub-openclaw-1` (`/orchestrator/v1/dashboard/company/*`) returned **HTTP 200** in 250–735ms with real live data (`products=30`, `orders=15`, `hrm contracts=12/payrolls=22`, `finance proposals=8`, `logistics POs=10`, `operations incidents=10/reviews=12`).
