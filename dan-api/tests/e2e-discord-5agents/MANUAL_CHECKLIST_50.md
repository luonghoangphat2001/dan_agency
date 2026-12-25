# Checklist 50 Kịch Bản Bấm Tay Trên Discord Thật (Kênh `1539311654674763878`)

> Áp dụng cho các Slash Command & Button mà Discord API không cho bot khác tự bấm thay.
> Sau mỗi nhóm bấm tay, chạy script đối chiếu `docker logs playerhub-bot-1` + query DB `dan_ai` / `dan_openclaw` để chốt PASS/FAIL kèm `Discord message ID`.

| Nhóm | Số lượng | Lệnh bấm tay trên Discord | Bằng chứng cần đối chiếu |
|---|---:|---|---|
| **G1 (`dan_rnd`)** | 5 | `/ai tra cứu sản phẩm Bia Corona Extra`, `/ceo command:analysis.request` (2 câu), `/ceo command:goal.create` cho `dan_rnd` (2 câu) | `dan_openclaw.ceo_command_requests`, `dan_openclaw.goals`, Discord reply ID |
| **G2 (`dan_logistics`)** | 5 | `/ai kiểm tra tồn kho hôm nay`, `/ai xem đơn PO đang giao`, `/ceo command:goal.create` cho `dan_logistics` (3 câu) | `dan_ai.conversations`, `dan_openclaw.goals`, số liệu khớp `ecm-db` |
| **G3 (`dan_cfo`)** | 10 | `/ai xem đề xuất tài chính khẩn` (3 câu), `/ai KPI doanh thu tháng` (3 câu), `/approval` (**4 câu tạm `BLOCKED`** cho đến khi xác minh an toàn outbox) | `dan_ai.conversations`, `dan_openclaw.approval_requests` (4 câu `BLOCKED`) |
| **G4 (`dan_ops`)** | 10 | `/ai kiểm tra đơn hàng processing` (4 câu), `/ai sự cố vận hành đang mở` (3 câu), `/ceo command:workflow.pause` & `workflow.resume` trên workflow test (3 câu) | `dan_openclaw.workflows`, `dan_openclaw.audit_events` |
| **G5 (`dan_cskh`)** | 5 | `/ai đánh giá khách hàng tiêu cực` (2 câu), `/myschedule` (1 câu), `/delschedule` trên lịch 2030 `[E2E_TEST]` (2 câu) | `dan_ai.schedules` (đã xóa sạch sau test) |
| **G6 (Đa-agent)** | 5 | `/ceo command:portfolio.priority.change` trên workflow test (3 câu), `/ai báo cáo tổng hợp 5 agent` (2 câu) | `dan_openclaw.ceo_command_requests`, `dan_openclaw.workflows` |
| **G7 (Security 100%)** | 8 | User **không có quyền CEO** bấm `/ceo` (3 câu) & `/approval` (3 câu); CEO gửi JSON lỗi (1 câu); CEO gửi trùng `idempotencyKey`/stale version (1 câu) | 100% bị từ chối, **0 dòng** ghi vào `ceo_command_requests` / `approval_requests` |
| **G8 (Discord & Quiz)** | 2 | `/quiz` + bấm Button đáp án (1 câu), `/leaderboard` (1 câu) | `dan_ai.learning_quiz_result`, `dan_ai.user_quiz_stats` |
