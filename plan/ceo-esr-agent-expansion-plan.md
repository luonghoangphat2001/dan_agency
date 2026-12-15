# 👑 Kế Hoạch Nâng Cấp Dan AI Thành Trợ Lý Điều Hành ESR (Executive Secretary & Resource Agent) Cho CEO

> **Mục tiêu chiến lược**: Biến Dan AI từ một công cụ Chatbot / Gateway thành **Một Trợ Lý Thư Ký Điều Hành Đắc Lực (ESR / Chief of Staff AI Agent)** đồng hành cùng CEO: Tự động tổng hợp báo cáo ngày/tuần, cảnh báo rủi ro vận hành (Exception Inbox), điều phối 5 Giám đốc chuyên môn (R&D, CFO, Ops, Logistics, CSKH) và hỗ trợ ra quyết định 1-Click.

---

## 🏛️ 1. Kiến Trúc Trung Tâm Điều Hành ESR (CEO Executive Architecture)

Dan ESR đóng vai trò là **Đầu mối Giao tiếp Single-Point-of-Contact** giữa CEO và toàn bộ 5 Phân hệ Agent chuyên môn trong hệ sinh thái.

```text
                               ┌──────────────────────────────────────────┐
                               │             CEO (Giao diện)              │
                               │ Discord / Telegram / Dan Manager Portal  │
                               └────────────────────┬─────────────────────┘
                                                    │ Lệnh thoại / Chat / /ceo command
                                                    ▼
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 🧠 DAN ESR AGENT (Executive Secretary & Resource Manager - Core Orchestrator)                          │
│ ├── Executive Briefing Engine (Daily Morning Brief & Weekly Review)                                    │
│ ├── Exception Inbox & Escalation Router (Báo động sự cố & Rủi ro)                                     │
│ ├── Calendar & Schedule Assistant (@services/scheduler/TaskService)                                   │
│ └── Strategic Goal & Priority Alignment (OKR / KPI Tracker)                                           │
└──────────────────┬─────────────────────────────────────────────────────────────────────────────────────┘
                   │ Phân công nhiệm vụ & Tổng hợp kết quả
                   ▼
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 👥 HỆ THỐNG 5 GIÁM ĐỐC AGENT CHUYÊN MÔN (Sub-Agent Department Executives)                             │
│ ├── 🧬 Agent Dan R&D         👉 Review Code, Kiến trúc, Tech Roadmap                                  │
│ ├── 💰 Agent Dan CFO         👉 Quản lý Tài chính, Chi phí API, Doanh thu, Tiền cọc B2B              │
│ ├── ⚙️ Agent Dan Ops         👉 Giám sát Hệ thống, Uptime, Docker, Log retention                      │
│ ├── 📦 Agent Dan Logistics   👉 Đơn hàng, Vận chuyển, Xử lý sự cố Giao nhận                           │
│ └── 💬 Agent Dan CSKH        👉 Chăm sóc khách hàng, Ticket leo thang, Đánh giá Học viên              │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 🎯 2. Bộ 5 Năng Lực Cốt Lõi Của Dan ESR Agent

### 1️⃣ Báo Cáo Điều Hành Tự Động (Executive Briefing & Daily Radar)
* **Morning Briefing (08:00 AM)**: Gửi bản tin điều hành 3 phút vào Discord/Telegram/Portal gồm:
  * Doanh thu ngày trước, số lượt học viên active (`dan-learning`).
  * Chi phí API AI trong ngày (Gemini, Claude, GPT, Local LLM).
  * 3 điểm nóng cần CEO chú ý trong ngày.
* **Weekly Strategic Review (Sáng Thứ 2)**: Đánh giá tiến độ OKR, xu hướng tăng trưởng và danh sách nhiệm vụ chưa đạt (Goal Off-Track).

### 2️⃣ Hộp Thư Báo Động & Phê Duyệt 1-Click (Exception Inbox & 1-Click Approval)
* **Exception Inbox**: Tự động gom các sự cố vận hành (Server ngốn RAM, đứt kết nối API, khách hàng khiếu nại cấp độ High, vượt ngân sách API).
* **Phê duyệt nhanh (1-Click Approval)**: 
  * CEO chỉ cần gõ lệnh Discord `/ceo approval.approve requestId=...` hoặc nhấn nút **Approve/Reject** trên Dashboard.
  * Dan ESR tự động kích hoạt workflow ứng xử tương ứng mà CEO không cần can thiệp thủ công.

### 3️⃣ Quản Lý Lịch Trình & Nhắc Nhở Thông Minh (Executive Scheduling & Time Management)
* **Quản lý Task & Schedule**: Tự động nhắc lịch họp, deadline công việc qua `ScheduleRepository` và Discord notification.
* **Smart Prioritization**: Tự động phân loại công việc theo ma trận Eisenhower (Khẩn cấp / Quan trọng) và nhắc nhở CEO theo khung giờ phù hợp.

### 4️⃣ Điều Phối 5 Agent Chuyên Môn (Departmental Delegation)
CEO chỉ cần ra lệnh ngôn ngữ tự nhiên:
> *"Dan ơi, kiểm tra xem tuần này chi phí AI tăng do đâu và đề xuất cách tối ưu?"*

**Luồng xử lý của Dan ESR**:
1. Dan ESR tiếp nhận lệnh $\rightarrow$ Giao việc cho **Agent Dan CFO** lấy số liệu token & chi phí từ MySQL.
2. Giao việc cho **Agent Dan R&D** kiểm tra log gọi model trong `AgentLoop`.
3. Dan ESR tổng hợp số liệu $\rightarrow$ Lập bảng so sánh $\rightarrow$ Trình CEO kèm 2 giải pháp tối ưu cụ thể.

### 5️⃣ Nghiên Cứu Thị Trường & Tin Tức Tự Động (Market Intelligence)
* Điều phối **OpenClaw Multi-Agent Scraper** cào tin tức công nghệ, xu hướng AI mới nhất, thông tin đối thủ cạnh tranh.
* Tóm tắt thành bản tin Executive Summary ngắn gọn kèm đường dẫn tham khảo minh bạch.

---

## 📋 3. Danh Sách Task Triển Khai Cho Dan ESR (Implementation Checklist)

### 🛠️ Group 1: Mở Rộng Router & Service Đội Ngũ ESR (`dan-api` & `openclaw`)
- [x] **Task 1.1**: Chuẩn hóa Enum `ExecutiveRole` (`CEO`, `RND`, `CFO`, `OPS`, `LOGISTICS`, `CSKH`) trong [`src/enums/user-role.enum.js`](file:///Volumes/Outdoor/docker/hp_platform/dan_ai/dan-api/src/enums/user-role.enum.js).
- [x] **Task 1.2**: Mở rộng `CeoCommandService` trong `dan-api` hỗ trợ thêm các lệnh: `daily.brief`, `weekly.review`, `department.delegate`, `schedule.create`.
- [x] **Task 1.3**: Tích hợp `DailyBriefBuilder` và `WeeklyReviewService` từ `openclaw` vào Discord Bot & Telegram Bot.

### 🧠 Group 2: Xây Dựng Engine Trợ Lý ESR (`dan-ai-engine`)
- [x] **Task 2.1**: Định nghĩa Prompt Persona `Dan ESR - Executive Secretary Agent` trong JSON schema (`src/config/schemas/esr-prompt.json`).
- [x] **Task 2.2**: Xây dựng LangGraph Node `ESR_Orchestrator` có khả năng router câu hỏi của CEO tới đúng 1 trong 5 Sub-Agent chuyên môn.
- [x] **Task 2.3**: Triển khai `ExceptionManagerNode` xử lý việc gửi cảnh báo tức thì tới CEO khi phát hiện sự cố hệ thống.

### 📊 Group 3: Dashboard Điều Hành Cho CEO (`dan-manager`)
- [x] **Task 3.1**: Xây dựng màn hình **CEO Executive Cockpit** trên `dan-manager` (Vite React).
- [x] **Task 3.2**: Hiển thị **Exception Inbox UI** cho phép CEO Approve / Reject sự cố bằng 1-Click.
- [x] **Task 3.3**: Hiển thị Widget **Daily Briefing & Cost Radar** (Doanh thu, Chi phí AI, Số lượng đòn bẩy học tập).

---

## 🗓️ 4. Lộ Trình Triển Khai (Roadmap 3 Tuần)

| Tuần | Trọng tâm công việc | Sản phẩm đầu ra |
| :--- | :--- | :--- |
| **Tuần 1** | Tích hợp Daily Briefing & Exception Inbox vào Discord/Telegram Bot | CEO nhận báo cáo tự động 08:00 AM mỗi ngày |
| **Tuần 2** | Xây dựng LangGraph `ESR_Orchestrator` điều phối 5 Sub-Agent | CEO có thể ra lệnh ngôn ngữ tự nhiên để điều phối 5 ban |
| **Tuần 3** | Ra mắt màn hình **CEO Executive Cockpit** trên `dan-manager` | Giao diện điều hành 1-Click Approval hoàn chỉnh |
