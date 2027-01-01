# 🦞 OpenClaw Multi-Agent Engine (openclaw.hpdev.name.vn)

Hệ thống Autonomous Multi-Agent Crawler, Task Worker & SOP Automation với Playwright Chromium.

## 🌿 Nhánh Git: `openclaw`
* Nhánh độc lập, **không merge vào `main`**.
* Triển khai tự động tới: `openclaw.hpdev.name.vn:4000`

## Ops order lookup

The read-only `dan_ops` order lookup requires the corresponding ecommerce backend endpoint
and an active agent in the `ops` department. Set `ECOMMERCE_OPS_AGENT_CODE` and
`ECOMMERCE_OPS_AGENT_TOKEN` in the OpenClaw environment; these credentials are separate
from the existing ecommerce agent credentials. Do not commit the token.

The internal endpoint `GET /orchestrator/v1/agents/ops/orders/{orderId}` accepts the
numeric database ID, not the customer-facing order number. It requires the OpenClaw
service secret. The dan-api tool is available only in the dan_ops channel and checks
the caller's ops or CEO access before invoking it.
No order status changes are enabled by this integration.

The current backend does not have a reliably maintained status-change timestamp. Its
response therefore sets `status_updated_at` to `null`, so the agent reports SLA as
unknown rather than inferring it from a general update timestamp. High-risk department
requests that require approval are not treated as successful order reads.
