# Plan: OpenClaw Orchestrator cho cong ty F&B ABC

## 1. Muc tieu

Xay dung mot plan kien truc va workflow cho bai toan:

- `Website Dashboard` la SSOT duy nhat cho `don hang`, `ton kho`, `san pham`
- `OpenClaw + DAN Agents` dong vai tro execution engine huong su kien
- `CEO` chi nhan bao cao va phe duyet qua Discord

Tai lieu nay la plan phan tich, khong bao gom patch code.

---

## 2. Repo va thanh phan lien quan

### Repo chinh can dung

- `My_Ecommerce/dashboard`
- `Dan/openclaw`
- `Dan/dan_ai`

### Vai tro hien tai trong source

#### `My_Ecommerce/dashboard`

Day moi la backend trung tam/SSOT cua bai toan ecommerce:

- REST API cho storefront
- Admin backend Laravel
- Da co source order/inventory/product ro rang
- Da co dau vet webhook/settings va business modules

Trong local source da thay cac surface nghiep vu quan trong:

- `routes/api.php`
- `app/Ecommerce/Order/*`
- `app/Ecommerce/Inventory/*`
- `app/Settings/WebhookSettings.php`

Vi vay, plan phai xem `dashboard` la noi giu truth cuoi cung cho business, khong phai dashboard trong `dan_ai`.

#### `openclaw`

Hien dang la Node/Express microservice phuc vu tool execution:

- `GET /health`
- `POST /search`
- `POST /fetch`
- `POST /crawl`
- `POST /automate`

No phu hop de lam lop `execution tools`, nhung chua phai mot event-driven orchestrator cho order/inventory/product workflow.

#### `dan_ai`

Hien da co cac thanh phan co the tai su dung:

- Discord bot va Telegram bot
- `SchedulerService` gui thong bao dinh ky
- `TaskService` + `agent_tasks` cho background tasks
- Dashboard API va auth admin
- `OpenClawService` de goi sang OpenClaw

Phan nay phu hop de giu `human-in-the-loop` va kenh Discord control panel.

Ranh gioi can khoa ro:

- `Dan/dan_ai/dashboard` chi de theo doi log
- chi de sua cac setting cau hinh co ban cua `dan_ai`
- khong phai ecommerce dashboard chinh
- khong phai operation dashboard trung tam cua cong ty

---

## 3. Ket luan sau khi doi chieu source

### Da co san

- `dashboard` da co business modules cho order, inventory, checkout, product
- `dashboard` da co REST API va middleware idempotency trong mot so flow authenticated
- `dashboard` da co webhook/settings surface de mo rong
- Kenh Discord nhan lenh va tra ket qua
- Background task tracking trong `dan_ai`
- Scheduler co the tai su dung cho daily report
- OpenClaw da co execution surface cho web/fetch/browser automation

### Chua co san

- Webhook ingestion layer tu SSOT
- Event bus/noi dung event chuan hoa
- DTO contract giua orchestration layer va tung agent
- Approval lock/unlock workflow `[YES/NO]`
- Idempotency store de chan xu ly webhook trung
- Domain agents rieng cho `R&D`, `Logistics`, `CFO`, `Ops`, `CSKH`
- API/Webhook contract chuan tu `dashboard` sang OpenClaw
- API sync quay nguoc lai SSOT de chot state theo workflow F&B/Ecommerce
- Cau hinh env phan tach ro giua `dashboard`, `OpenClaw`, `dan_ai`

Ket luan: bai toan nay nen duoc thiet ke theo huong `lay openclaw/openclaw lam nen nang cap OpenClaw`, ket noi voi `dashboard` la SSOT, va giu `dan_ai` cho phan Discord/human-in-the-loop trong giai doan chuyen doi.

---

## 3.1 Bo sung: huong nang cap theo OpenClaw upstream tu GitHub

Sau khi doi chieu `https://github.com/openclaw/openclaw`, can tach ro 2 tang:

- `Dan/openclaw` trong workspace hien tai: microservice nho, chu yeu lam tool execution
- `openclaw/openclaw` upstream: nen tang goc cua OpenClaw, huong den self-hosted gateway, multi-channel, sessions, skills/plugins, control surfaces va agent runtime manh hon

### Y nghia doi voi bai toan nay

Muc tieu khong con la "van dung them mot chut" ma la:

- dung upstream de dinh nghia lai kien truc OpenClaw noi bo
- nang cap `Dan/openclaw` tu mot tool-service nho thanh mot gateway/orchestrator co kha nang mo rong
- dua he thong ve logic goc cua OpenClaw: da kenh, da skill, da agent, co control plane ro rang

### Nhung nang luc tu upstream can dua vao ban nang cap

Ban nang cap OpenClaw can huong den viec co duoc:

- channel gateway cho Discord va cac kenh khac neu sau nay can mo rong
- control plane cho session, routing, channel connections
- plugin/skill runtime cho agent capabilities
- built-in tool surfaces cho `cron`, `webhooks`, `Discord/Slack actions`, browser va sessions
- control UI de giam bot phan tu xay dashboard van hanh tu dau

### Nhung gi van phai tach rieng

Du nang cap theo upstream, OpenClaw van khong nen thay the:

- SSOT cua order/inventory/product
- business workflow engine dac thu F&B
- approval policy theo nghiep vu noi bo

### Cach map kien truc nang cap vao bai toan F&B ABC / Ecommerce

#### Option de xuat

- `My_Ecommerce/dashboard` van giu vai tro SSOT
- `OpenClaw nang cap theo upstream` lam gateway + orchestrator + agent runtime
- `DAN domain agents` lam workers cho tung phong ban

Nghia la:

- OpenClaw nang cap khong phai SSOT business
- OpenClaw nang cap cung khong nen la noi giu inventory/order state cuoi cung
- OpenClaw nang cap phai quan ly `channel`, `session`, `command intake`, `workflow orchestration`, `operator interaction`

### Loi ich neu di theo huong nay

- Khong phai tu xay toan bo multi-channel gateway
- Co san mo hinh Gateway control plane
- Co duong mo rong plugin/skills tu ecosystem cua OpenClaw
- Co san mo hinh sandbox/non-main session va security guide de giam rui ro khi mo rong agent tools
- De dua Discord hien tai vao mot ha tang chat che hon neu can mo rong ve sau
- Khong bi gioi han boi kien truc `Dan/openclaw` hien tai qua nho cho bai toan cong ty

### Cac repo upstream nen tham chieu

- `openclaw/openclaw`: Gateway, channels, sessions, control UI, multi-agent routing
- `openclaw/clawhub`: registry cho skills/plugins
- `openclaw/mcporter`: cau noi MCP/TypeScript neu can dong goi tool integrations gon hon

### Khuyen nghi thuc te cho repo nay

Voi source hien tai trong `Dan`, huong it rui ro nhat la:

1. Ngan han:
   - chot `dashboard` la SSOT
   - tach cau hinh env giua `dashboard`, `OpenClaw`, `dan_ai`
   - dung `Dan/openclaw` de prototype contract ket noi voi SSOT

2. Trung han:
   - tai cau truc `Dan/openclaw` theo nang luc upstream `openclaw/openclaw`
   - bo sung channel gateway, session routing, skills/plugins, approval workflow, webhook intake

3. Dai han:
   - bien OpenClaw thanh execution system da kenh cua ca cong ty
   - de `dashboard` tiep tuc la business backend trung tam
   - de OpenClaw phu trach `webhook -> workflow -> agent dispatch -> approval -> sync`

Ket luan bo sung: huong dung la nang cap OpenClaw theo upstream goc, khong chi "van dung". `Dan/openclaw` hien tai nen duoc xem la diem bat dau de tai cau truc thanh OpenClaw manh hon cho toan cong ty.

Rule implementation bat buoc:

- nang cap truc tiep tren `Dan/openclaw`
- khong tao them cau truc long nhau kieu `Dan/openclaw/openclaw`
- khong clone upstream vao mot thu muc con roi song song van hanh
- chi lay `openclaw/openclaw` lam reference kien truc, nang luc, va huong tai cau truc

---

## 4. Kien truc de xuat

## 4.1 Phan tach vai tro

### A. SSOT Website Dashboard

La noi duy nhat luu:

- Order state
- Inventory state
- Product state

Trong bai toan nay, SSOT cu the la:

- `My_Ecommerce/dashboard`

Tac dong voi OpenClaw chi thong qua:

- REST API
- Webhook outbound

### B. OpenClaw Orchestrator

Nen nang cap `openclaw` theo huong upstream va bo sung cac module moi:

- `Webhook Intake`
- `Command Intake`
- `Workflow Orchestrator`
- `Approval Manager`
- `Idempotency Guard`
- `Agent Dispatcher`
- `SSOT Sync Client`
- `System Log / Audit Log`

### C. DAN Agents

Nen duoc xem la domain workers:

- `agent-rnd`
- `agent-logistics`
- `agent-cfo`
- `agent-ops`
- `agent-cskh`

Moi agent nhan DTO tu Orchestrator, xu ly logic, tra ket qua co cau truc, khong tu y cap nhat SSOT truc tiep.

### D. Discord Control Plane

Trong giai doan hien tai co the tiep tuc dung `dan_ai` cho:

- Nhan lenh tu CEO
- Gui approval request
- Gui daily report
- Gui system alerts

Dashboard trong `Dan/dan_ai/dashboard` chi nen giu 2 vai tro:

- xem log
- sua cau hinh co ban cua `dan_ai`

---

## 4.3 Kien truc muc tieu khi nang cap theo OpenClaw upstream

So do nen chuyen thanh:

- `My_Ecommerce/dashboard (SSOT)`
- `OpenClaw nang cap theo upstream`
- `Domain Agents`
- `CEO on Discord`

### Luong de xuat

1. CEO gui lenh qua Discord
2. OpenClaw nhan message, route vao session/agent dung
3. OpenClaw kich hoat workflow/skill/agent tuong ung
4. OpenClaw goi sang `dashboard` bang REST/webhook contract
5. Neu can approval, OpenClaw tao approval request
6. OpenClaw day lai Discord cho CEO
7. Sau khi CEO tra loi, OpenClaw tiep tuc workflow
8. OpenClaw cap nhat SSOT va tra system log ket thuc

Trong bien the nay:

- OpenClaw quan ly giao tiep + orchestration + agent runtime
- `dashboard` quan ly du lieu cuoi cung

---

## 4.2 Luong event muc tieu

### Luong 1: Webhook tu SSOT

1. SSOT gui webhook `order.created`, `inventory.low`, `product.updated`, ...
2. OpenClaw xac thuc chu ky / secret
3. `Idempotency Guard` kiem tra `event_id`
4. `Workflow Orchestrator` map event sang workflow
5. `Agent Dispatcher` giao task cho agent phu hop
6. Agent xu ly va tra `action result`
7. Neu can phe duyet, tao `approval lock`
8. Sau khi duoc phe duyet, `SSOT Sync Client` goi API cap nhat state
9. Ghi audit log + gui summary can thiet len Discord

### Luong 2: Lenh text tu CEO

1. CEO gui lenh tren Discord
2. `dan_ai` hoac channel cua OpenClaw nhan command
3. Command duoc chuyen thanh request co cau truc vao OpenClaw
4. OpenClaw tao workflow moi
5. Neu workflow la high-risk thi dua vao approval state
6. Khi hoan tat, gui 1 response gon tren Discord

### Luong 3: Phe duyet `[YES/NO]`

1. Workflow tao `approval request`
2. Discord gui mot thread/tin nhan co `approval_id`
3. He thong chi chap nhan phan hoi cua CEO da dinh danh
4. `[YES]` => mo khoa workflow, thuc thi buoc pending
5. `[NO]` => huy workflow, cap nhat log va task status

### Luong 4: Daily report

1. Scheduler tick theo gio cau hinh
2. Tong hop:
   - CFO: bien dong tai chinh
   - Logistics: ton kho, canh bao giao nhan
   - Ops: trang thai xu ly don
   - CSKH: phan hoi/noi dung can leo thang
   - System: loi, queue tre, webhook fail
3. Day 1 message duy nhat len Discord

---

## 5. Boundary va quyen han can giu rat chat

### SSOT

- Chi SSOT moi duoc xem la truth cuoi cung cua order/inventory/product
- Agent khong tu sua DB cua SSOT

### Orchestrator

- Dieu phoi workflow
- Kiem soat idempotency
- Kiem soat approval
- Ghi audit
- Dong bo state nguoc ve SSOT

### Agents

- Khong nam quyen quyet dinh cuoi cung cho tac vu nhay cam
- Chi tra ve de xuat hanh dong va ket qua tinh toan

### CEO

- Chot approve/reject cho:
  - chi tien
  - doi gia
  - thay doi he thong quan trong

---

## 6. DTO va hop dong du lieu can dinh nghia som

Can thong nhat bo contract truoc khi code:

### Event DTO

- `event_id`
- `event_type`
- `occurred_at`
- `source`
- `entity_type`
- `entity_id`
- `payload`

### Workflow DTO

- `workflow_id`
- `trigger_type` (`webhook`, `discord_command`, `approval_reply`, `schedule`)
- `initiator`
- `risk_level`
- `status`
- `requires_approval`
- `approval_id`

### Agent Task DTO

- `task_id`
- `workflow_id`
- `agent_name`
- `input`
- `output`
- `status`
- `started_at`
- `finished_at`

### Approval DTO

- `approval_id`
- `workflow_id`
- `reason`
- `requested_action`
- `requested_by`
- `approved_by`
- `decision`
- `decided_at`

---

## 7. Phan bo implementation theo repo

## 7.1 `My_Ecommerce/dashboard`

Day la business backend trung tam, can giu cac vai tro:

- Order source of truth
- Inventory source of truth
- Product source of truth
- Auth/API backend cho ecommerce
- Webhook source hoac webhook target

### Phan can bo sung/cau hinh

- env cho secret ket noi OpenClaw
- webhook outbound config
- webhook signing secret
- API token/service account cho OpenClaw
- log correlation id voi OpenClaw workflow

### Goi y env

- `OPENCLAW_BASE_URL=`
- `OPENCLAW_SHARED_SECRET=`
- `OPENCLAW_WEBHOOK_SIGNING_SECRET=`
- `OPENCLAW_TIMEOUT_MS=`
- `OPENCLAW_ENABLED=true`

## 7.2 `Dan/openclaw`

Nen duoc tai cau truc theo upstream va la noi dat logic moi:

- Webhook endpoints tu SSOT
- Internal command endpoints tu Discord/channel adapters
- Workflow engine
- Idempotency middleware
- Approval state machine
- Agent dispatcher
- SSOT API client
- Audit logging
- Multi-channel adapters
- Skills/plugin loading
- Session memory/routing
- Cron/report scheduler neu dua ve OpenClaw

### Goi y structure

- `src/routes/webhook.route.js`
- `src/routes/command.route.js`
- `src/controllers/webhook.controller.js`
- `src/controllers/command.controller.js`
- `src/services/orchestrator/`
- `src/services/agents/`
- `src/services/ssot/`
- `src/services/approval/`
- `src/repositories/`

### Rule repo structure

- Giữ mot codebase duy nhat tai `Dan/openclaw`
- Moi nang cap deu update tren codebase nay
- Khong tao nested project nhu `Dan/openclaw/openclaw`
- Khong de hai he OpenClaw song song trong cung workspace roi mapping bang tay

## 7.3 `Dan/dan_ai`

Nen giu vai tro cau noi chuyen doi hoac control plane phu:

- Discord command intake
- Approval reply parser
- Daily report scheduler
- Task/notification surfaces cho admin
- Dashboard nho de xem log va sua setting co ban cua `dan_ai`

### Phan can mo rong

- Slash/text commands danh cho CEO
- Mapping message Discord -> command DTO
- Message formatter cho:
  - approval request
  - daily report
- system alert
- workflow completion

---

## 7.4 Cau hinh env va boundary bat buoc

Phan nay can chot rat som vi user da xac nhan dashboard/API ecommerce la mot he khac:

### Env cho `dashboard`

- `APP_URL`
- `OPENCLAW_BASE_URL`
- `OPENCLAW_SHARED_SECRET`
- `OPENCLAW_WEBHOOK_SIGNING_SECRET`
- `OPENCLAW_ENABLED`

### Env cho `Dan/openclaw`

- `OPENCLAW_PORT`
- `OPENCLAW_PUBLIC_BASE_URL`
- `OPENCLAW_SHARED_SECRET`
- `SSOT_BASE_URL`
- `SSOT_API_TOKEN`
- `SSOT_WEBHOOK_VERIFY_SECRET`
- `DISCORD_*` hoac channel credentials
- `REPORT_TIMEZONE`
- `REPORT_SCHEDULE`

### Env cho `Dan/dan_ai`

- `OPENCLAW_URL`
- `OPENCLAW_SECRET`
- Discord bot credentials
- Neu con giu dashboard/task surface thi giu auth rieng

### Rule boundary

- `dashboard` khong phu thuoc dashboard trong `dan_ai`
- `dan_ai` khong duoc xem la SSOT
- `Dan/dan_ai/dashboard` chi phuc vu log + basic settings cua `dan_ai`
- `OpenClaw` khong duoc tu giu order/inventory/product final state
- moi giao tiep giua `OpenClaw` va `dashboard` phai qua env + secret + DTO ro rang

---

## 8. Phase plan de thuc hien

## Phase 0 - Khoa scope va contract

Muc tieu:

- Chot danh sach event tu SSOT
- Chot danh sach action duoc phep goi nguoc ve SSOT
- Chot tieu chi high-risk can approval
- Chot format Discord command va approval response
- Chot env contract giua `dashboard` va OpenClaw

Deliverables:

- Event catalog
- API contract catalog
- Approval policy matrix
- Discord command catalog

## Phase 1 - Orchestrator foundation

Muc tieu:

- Tao workflow record
- Tao idempotency guard
- Tao webhook intake
- Tao audit log co trace theo `event_id` / `workflow_id`

Deliverables:

- Webhook auth/validation
- Event persistence
- Workflow lifecycle co status:
  - `received`
  - `validated`
  - `dispatched`
  - `waiting_approval`
  - `approved`
  - `rejected`
  - `completed`
  - `failed`

## Phase 2 - Agent dispatch

Muc tieu:

- Dinh tuyen dung agent theo event type
- Chuan hoa input/output DTO
- Tao co che timeout, retry, fail-fast

Deliverables:

- Agent registry
- Dispatch rules
- Structured logs tung agent

## Phase 3 - Discord human-in-the-loop

Muc tieu:

- Gui approval request cho CEO
- Nhan `[YES/NO]`
- Khoa/mo khoa workflow

Deliverables:

- Approval message template
- Approval parser
- CEO identity verification
- Approval timeout/escalation rule

## Phase 4 - SSOT synchronization

Muc tieu:

- Sau khi workflow thanh cong hoac duoc approve, goi API cap nhat SSOT
- Dam bao khong commit state hai lan

Deliverables:

- SSOT client
- Sync retry policy
- Outbound action audit

## Phase 5 - Daily reporting

Muc tieu:

- Tong hop data tu workflow logs + SSOT snapshots + agent outcomes
- Gui 1 ban tin duy nhat len Discord theo gio co dinh

Deliverables:

- Daily report composer
- Report scheduler
- Alert prioritization

---

## 9. Rule nghiep vu can dong bang tu dau

### Idempotency

Moi webhook phai co:

- `event_id` duy nhat
- bang/idempotency store
- quy tac bo qua event da xu ly

Khong duoc:

- tru ton kho 2 lan
- ghi doanh thu 2 lan
- tao order action trung lap

### Approval lock

Bat buoc dung lai neu action la:

- chi tien
- doi gia
- thay doi workflow he thong quan trong

Approval khong nen la mot message text tu do. Nen co:

- `approval_id`
- `workflow_id`
- `requested_action`
- `deadline`

### Output behavior

Tat ca output cho CEO chi nen la:

- ngan
- co so lieu hanh dong
- co ma workflow/task
- khong van dai

---

## 10. Rui ro chinh

### Rui ro 1: Tron vai tro giua `openclaw` va `dan_ai`

Neu de ca 2 ben cung dieu phoi workflow, he thong se roi vao duplicate logic.

Huong chot:

- `openclaw` = orchestration + execution engine
- `dan_ai` = Discord control plane + dashboard surface

### Rui ro 2: Approval bang message text mo ho

Neu parse text tu do qua lon, de approve nham workflow.

Huong chot:

- approval phai gan `approval_id`
- rang buoc nguoi gui
- chi nhan format ro rang

### Rui ro 3: SSOT khong co event contract on dinh

Neu webhook payload thay doi tu do, orchestration se vo.

Huong chot:

- version hoa payload
- validate schema dau vao

### Rui ro 4: Khong co audit trail

Se rat kho debug khi 1 don hang hoac ton kho bi sai.

Huong chot:

- log theo `event_id`, `workflow_id`, `task_id`, `approval_id`

### Rui ro 5: Daily report lay sai nguon

Neu report doc truc tiep tu nhieu noi khong chuan hoa, CEO se nhan so lieu lech.

Huong chot:

- uu tien tong hop tu workflow/audit store
- chi doc truc tiep SSOT cho snapshot can thiet

---

## 11. Test/verification checklist cho giai doan sau

### Webhook

- [ ] Event hop le tao dung 1 workflow
- [ ] Event trung `event_id` khong bi xu ly lai
- [ ] Event schema sai bi reject ro rang

### Dispatch

- [ ] Moi `event_type` vao dung agent
- [ ] Agent fail khong lam crash ca workflow engine
- [ ] Retry co gioi han va co log

### Approval

- [ ] Workflow high-risk dung lai dung cho
- [ ] `[YES]` cua CEO mo khoa dung workflow
- [ ] `[NO]` huy workflow dung va co audit
- [ ] User khac CEO khong duoc phe duyet

### SSOT sync

- [ ] Action thanh cong cap nhat dung state
- [ ] Action fail co retry va mark failed
- [ ] Khong co double-write khi retry

### Daily report

- [ ] Gui dung 1 message moi ngay
- [ ] Day du 4 nhom thong tin + system alerts
- [ ] Khong trung lap du lieu giua cac phong ban

---

## 12. Thu tu doc source va thuc hien khi bat dau implement

1. Chot SSOT API/webhook contract truoc
2. Doc `Dan/openclaw/src/app.js` va route registration de mo rong entrypoint
3. Doc `Dan/dan_ai/src/bots/DiscordBot.js` de chen command/approval flow
4. Doc `Dan/dan_ai/src/services/SchedulerService.js` de tai su dung daily report scheduling
5. Doc `Dan/dan_ai/src/services/TaskService.js` va `TaskRepository.js` de quy hoach tracking
6. Quy dinh ro data ownership truoc khi them DB schema moi

---

## 13. Recommended direction

Huong nen chon:

- Chot `My_Ecommerce/dashboard` la SSOT va dashboard/API trung tam
- Khong dung `Dan/dan_ai/dashboard` de dai dien cho ecommerce backend hay control center van hanh chinh
- Nang cap truc tiep `Dan/openclaw` dua tren `openclaw/openclaw` goc, khong tao `Dan/openclaw/openclaw`
- Dung `dan_ai` lam lop chuyen doi cho Discord/human-in-the-loop trong luc OpenClaw dang duoc nang cap
- Tao domain agents theo workflow cong ty, nhung moi hanh dong nghiep vu deu phai quay ve SSOT
- Khong goi LLM vo to chuc truoc khi co contract event/approval/idempotency/env ro rang

Day la huong it xung dot nhat voi source hien tai va tan dung duoc nhung gi repo da co.

---

## 14. Missing information can chot voi phia business/SSOT truoc khi code

- SSOT hien tai co nhung webhook nao?
- `dashboard` se phat webhook outbound hay OpenClaw se poll/API callback?
- API nao trong `dashboard` se cap quyen cho OpenClaw update order/inventory/product?
- CEO approval can dung exact syntax nao tren Discord?
- Danh sach action nao bat buoc approval?
- Daily report chot theo khung gio nao?
- Can luu audit trong DB hien tai hay tach storage rieng?
- 5 agents la logic code co dinh hay cho phep LLM support mot phan?
