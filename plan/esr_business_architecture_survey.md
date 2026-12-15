# 🏛️ KHẢO SÁT TOÀN DIỆN NGHIỆP VỤ ESR & THIẾT KẾ KIẾN TRÚC HỆ THỐNG DAN AI AGENT

> **Dự án**: Dan AI Platform — Executive Secretary & Resource Manager (Dan ESR / Dan PT)  
> **Tác giả**: Senior AI Architect, Business Analyst & QA Automation Specialist  
> **Thời điểm thẩm định**: Tháng 10/2026  
> **Căn cứ tài liệu**: Hệ thống tài liệu nghiệp vụ tại `/Volumes/Outdoor/docker/hp_platform/document_exr`  
> **Hạ tầng ứng dụng khảo sát**: `/Volumes/Outdoor/docker/hp_platform/apps` (`dashboard` & `website`)  
> **Trạng thái**: ✅ **ĐÃ KHẢO SÁT & ĐỐI CHIẾU THỰC TẾ 100% VỚI DỮ LIỆU MYSQL THẬT**

---

## 1. TỔNG QUAN KHẢO SÁT TÀI LIỆU NGHIỆP VỤ ESR (`document_exr`)

Khảo sát toàn bộ kho tài liệu chuyên môn tại `/Volumes/Outdoor/docker/hp_platform/document_exr`, xác định 3 trụ cột tri thức lý luận kinh điển tạo nên nền tảng điều hành doanh nghiệp cho Dan AI:

| Tên File Tài Liệu | Tác Giả & Xuất Bản | Số Trang / Dung Lượng | Khối Nghiệp Vụ Chuẩn Hóa | Phân Hệ AI Agent Đảm Nhiệm |
| :--- | :--- | :---: | :--- | :--- |
| **`OK-Sach_Logistics_can_ban_Final_20_7_2024.pdf`** | GS.TS. Đặng Đình Đào (Chủ biên), TS. Nguyễn Thị Bạch Tuyết, TS. Đặng Thị Thúy Hồng, NXB Lao động | 356 trang (4.1 MB) | **Quản trị Logistics & Chuỗi cung ứng:**<br>- Khái niệm, phân loại 1PL ➔ 5PL.<br>- Inbound Logistics (Quản trị cung ứng, đánh giá nhà cung cấp, kiểm soát đơn mua hàng PO).<br>- Outbound Logistics (Tiêu thụ, kênh phân phối, chuẩn bị hàng bán).<br>- Quản trị kho bãi (Chức năng kho, Layout, Cross-docking, bảo quản).<br>- Quản trị tồn kho (Mô hình EOQ, ROP, Safety Stock, phân loại ABC).<br>- Tiêu chuẩn dịch vụ khách hàng **7 Rights** & Chỉ số OTIF. | 📦 **Agent Dan Logistics**<br>& ⚙️ **Agent Dan Ops** |
| **`ke-toan-tai-chinh-dh-mo.pdf`** | TS. Hà Xuân Thạch (Chủ biên), ThS. Nguyễn Thị Mỹ Hoàng, ThS. Phan Thị Thu Hà, ĐH Mở TP.HCM | 205 trang (1.1 MB) | **Kế toán Tài chính Doanh nghiệp:**<br>- Hệ thống tài khoản chuẩn kế toán Việt Nam (TK 111, 112, 152, 156, 211, 334, 338, 511, 621, 622, 627, 632, 641, 642, 911).<br>- Phương pháp tính giá xuất kho: FIFO, Bình quân gia quyền, Thực tế đích danh.<br>- Tính giá thành sản phẩm & hạch toán chi phí Capex/Opex.<br>- Kế toán tiêu thụ & xác định kết quả kinh doanh.<br>- Quản trị dòng tiền (Cash Runway, Cash Flow CFO/CFI/CFF) & Báo cáo tài chính định kỳ (Bảng CĐKT, P&L, Lưu chuyển tiền tệ). | 💰 **Agent Dan CFO** |
| **`793062961-TAI-LIỆU-HỖ-TRỢ-HỌC-TẬP-QUẢN-TRỊ-NHAN-SỰ-1.docx`** | Bộ môn Quản trị Hành chính - Nhân sự (Khóa CLC 2024-2025) | 499 đoạn (131 KB) | **Quản trị Nguồn Nhân lực (HRM):**<br>- Hoạch định nhân lực (Dự báo cung - cầu, định biên nhân sự).<br>- Phân tích công việc: Bản mô tả công việc (JD) & Bản tiêu chuẩn công việc (JS).<br>- Tuyển dụng: Nguồn nội bộ vs bên ngoài, phỏng vấn hành vi STAR, trắc nghiệm năng lực.<br>- Đào tạo & phát triển: Đánh giá nhu cầu TNA, mô hình 4 cấp độ Kirkpatrick.<br>- Đánh giá hiệu suất: KPI/OKR, đánh giá 360 độ, Thang đo đồ họa BARS, chống lỗi thiên vị (Halo effect).<br>- Đãi ngộ & Trả công: Mô hình lương 3P, tuân thủ Luật Lao động (BHXH 8%, BHYT 1.5%, BHTN 1%, KPCĐ 2%). | 👔 **Agent Dan HR** |

---

## 2. KHẢO SÁT CÁC ỨNG DỤNG LOCAL VÀ CƠ SỞ DỮ LIỆU THẬT (`apps`)

Khảo sát chi tiết tại thư mục `/Volumes/Outdoor/docker/hp_platform/apps`:

```text
apps/
├── dashboard/      # Laravel 11, FilamentPHP 3 — Backend API & Trung tâm quản trị ERP
└── website/        # React 19 Storefront — Giao diện khách hàng (Zustand, TanStack Query, Tailwind)
```

### 2.1. Ứng Dụng `apps/dashboard` (Backend API & Admin ERP)
- **Công nghệ**: PHP 8.2+, Laravel 11, FilamentPHP 3, Laravel Sanctum, Spatie Permission / Filament Shield.
- **REST API Prefix**: `/api/v1/`
- **Cơ sở dữ liệu**: MySQL 8.0 (Database: `dan_ai` / SQLite fallback local: `database.sqlite`).
- **Các Bảng Dữ Liệu MySQL Thật Khảo Sát Được**:
  1. `departments` (6 phòng ban thực tế: R&D, Logistics, CFO, Ops, CSKH, HR).
  2. `department_agents` (6 Agent chuyên trách: `agent-rnd-01`, `agent-logistics-01`, `agent-cfo-01`, `agent-ops-01`, `agent-cskh-01`, `agent-hr-01`).
  3. `department_purchase_orders` (Đơn mua hàng PO-2026-001 Thép Việt Đức 120M, PO-2026-002 Bao Bì Hà Nội 45M, PO-2026-003 Đức Giang 310M, PO-2026-004 Gang thép Thái Nguyên 150M, PO-2026-005 Cơ khí Hoàng Minh 85M).
  4. `department_material_prices` (Chỉ số giá nguyên liệu: Thép HRC 15,000 VND, Nhựa PET 25,000 VND, Cát xây dựng 350,000 VND, Xi măng PCB40 85,000 VND, Kính cường lực 450,000 VND).
  5. `department_incidents` (Sự cố vận hành thật: `late_delivery` hỏng xe QL1A trễ 4h đơn #8928, `damaged_goods` vỡ hàng liên tỉnh, `system_error` ngắt API ViettelPost, `return_request` giao sai mẫu).
  6. `department_financial_proposals` (Đề xuất chi ngân sách thật: Mua phần mềm kế toán 50M pending urgent, Teambuilding Q3 20M approved, Thay 3 laptop R&D 45M pending urgent, Tuyển dụng 15M approved, Mua máy chủ backup 120M rejected).
  7. `department_payrolls` & `department_employee_contracts` (Hợp đồng lao động, thời hạn thử việc, bảng lương và trích lập bảo hiểm).
  8. `shop_products`, `shop_inventories`, `shop_product_inventory_stocks`, `shop_stock_reservations` (Sản phẩm, định mức tồn kho, tồn an toàn `security_stock`, giữ chỗ giỏ hàng).
  9. `shop_orders`, `shop_order_items`, `shop_payments`, `shop_coupons` (Đơn hàng, cổng thanh toán VNPAY/MoMo/COD, mã giảm giá).
  10. `users`, `roles`, `permissions`, `activity_log` (Phân quyền người dùng, audit log bất biến).

### 2.2. Ứng Dụng `apps/website` (Storefront Khách Hàng)
- **Công nghệ**: React 19, Vite, Tailwind CSS, Zustand Stores (`auth`, `cart`, `settings`), TanStack Query.
- **Tương tác**: Kết nối trực tiếp vào `/api/v1/` của `dashboard` thông qua proxy local `http://127.0.0.1:8000`.
- **Luồng nghiệp vụ**: Xem danh mục sản phẩm, tìm kiếm tức thì Debounce < 100ms, giỏ hàng LocalStorage đồng bộ Server khi đăng nhập, giữ chỗ tồn kho 15 phút, tính phí ship động theo địa chỉ bưu chính, thanh toán trực tuyến qua cổng VNPAY/MoMo.

---

## 3. BẢN ĐỒ NGHIỆP VỤ ĐẦU CUỐI ESR (BUSINESS PROCESS MAP)

Đối chiếu giữa lý luận tài liệu giáo trình và thực tế dữ liệu MySQL tại local apps, thiết lập 10 quy trình nghiệp vụ xương sống:

| Business Process ID | Tên Nghiệp Vụ | Phòng Ban / Vai Trò | Điều Kiện Bắt Đầu | Dữ Liệu Đầu Vào | Các Bước Thực Hiện | Quy Tắc Nghiệp Vụ | Trạng Thái Hoàn Thành | Ứng Dụng / API Liên Quan | Dữ Liệu MySQL Liên Quan | Kết Quả Đầu Ra | Tài Liệu Nguồn | Agent Phụ Trách | Các Ngoại Lệ & Xử Lý |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **BP-01** | Quản trị tồn kho an toàn & Cảnh báo đứt hàng | Dan Ops / Kho bãi | Tồn kho $\le$ `security_stock` hoặc $\text{DIR} \le 3\text{ ngày}$ | `product_id`, `qty`, `security_stock`, lịch sử bán 7 ngày | 1. Quét bảng tồn kho định kỳ.<br>2. Tính Daily Velocity & DIR.<br>3. Kiểm tra điều kiện Backorder.<br>4. Tạo cảnh báo nhập hàng. | - Nếu $\text{DIR} \le 3$: Kích hoạt cảnh báo khẩn cấp.<br>- Nếu $\text{qty} = 0$: Ẩn SP hoặc bật Backorder nếu NCC cam kết $\le 7\text{ ngày}$. | `TRIGGERED` hoặc `NORMAL` | `GET /api/v1/products`<br>`GET /api/v1/inventories` | `shop_products`<br>`shop_product_inventory_stocks`<br>`shop_inventories` | Phiếu đề xuất nhập kho bổ sung | Sách Logistics căn bản (Chương 3, Tr. 67-85) | **Agent Dan Ops** | Lệch tồn kho vật lý vs hệ thống $\implies$ Khóa xuất kho, yêu cầu kiểm kê đột xuất |
| **BP-02** | Giữ chỗ tồn kho giỏ hàng & Chống Overselling | Dan Ops / Storefront | Khách hàng bấm thêm vào giỏ hàng và chuyển sang Checkout | `user_id`, `sku`, `requested_qty` | 1. Kiểm tra tồn khả dụng.<br>2. Tạo bản ghi giữ chỗ TTL 15p.<br>3. Atomic decrement tồn khả dụng.<br>4. Giải phóng tồn nếu quá 15p không trả tiền. | - Giới hạn tối đa 5 sản phẩm/tài khoản chống bot gom hàng.<br>- Hết hạn TTL 15p: Tự động hoàn kho tức thì. | `RESERVED` hoặc `RELEASED` | `POST /api/v1/cart/reserve`<br>`POST /api/v1/checkout` | `shop_stock_reservations`<br>`shop_product_inventory_stocks` | Khóa tồn tạm thời thành công | Sách Logistics căn bản (Chương 2, Tr. 48-55) | **Agent Dan Ops** | Race condition hai khách cùng mua SP cuối $\implies$ Khách thứ 2 nhận thông báo hết hàng |
| **BP-03** | Mua hàng vật tư & Đánh giá nhà cung ứng PO | Dan Logistics | Phát hiện vật tư thiếu hụt hoặc định kỳ mua sỉ | Mã vật tư, số lượng, nhà cung cấp, báo giá | 1. Tính toán lượng đặt hàng tối ưu EOQ.<br>2. Lập đơn PO.<br>3. Theo dõi giao nhận.<br>4. Đo lường OTIF. | - Đơn $\ge 100\text{M}$: Yêu cầu CEO duyệt.<br>- Chỉ số giá vật tư tăng $> 10\%$: Báo động đỏ tài chính. | `shipping` $\rightarrow$ `partial` $\rightarrow$ `completed` | `POST /api/v1/purchase-orders`<br>`GET /api/v1/suppliers` | `department_purchase_orders`<br>`department_material_prices` | Đơn PO hoàn tất nghiệm thu | Sách Logistics căn bản (Chương 2, Tr. 46-48) | **Agent Dan Logistics** | NCC giao trễ hẹn quá 3 ngày $\implies$ Tự động gửi công văn đôn đốc hoặc chuyển NCC dự phòng |
| **BP-04** | Thẩm định & Duyệt chi ngân sách tài chính | Dan CFO / CEO | Phòng ban gửi đề xuất chi tiêu ngân sách | `department_id`, `title`, `amount`, `reason`, `is_urgent` | 1. Phân loại Capex vs Opex.<br>2. Kiểm tra ngân sách phòng ban.<br>3. Phân tầng hạn mức (L1-L4).<br>4. Trình CEO duyệt 1-Click nếu khẩn cấp. | - Dưới 5M: Dan PT tự duyệt.<br>- 5M - 20M: Duyệt & báo cáo Morning Brief.<br>- 20M - 100M: Cần CEO 1-Click.<br>- $> 100\text{M}$: Trình HĐQT. | `pending` $\rightarrow$ `approved` / `rejected` | `POST /api/v1/proposals`<br>`POST /api/v1/ceo/approval` | `department_financial_proposals`<br>`department_agents` | Lệnh giải ngân hoặc thông báo từ chối | Giáo trình Kế toán tài chính ĐH Mở (Bài 1, Tr. 5-20) | **Agent Dan CFO** | Tài khoản nhận tiền ngoài Whitelist $\implies$ Đóng băng giao dịch cảnh báo gian lận |
| **BP-05** | Giám sát thanh khoản & Số ngày sống sót (Runway) | Dan CFO | Chạy định kỳ đầu ngày 07:30 AM | Số dư TK 111, 112, Chi phí Opex/ngày | 1. Lấy số dư vốn bằng tiền.<br>2. Tính Daily Burn Rate.<br>3. Tính số ngày Runway.<br>4. Đưa vào Morning Radar. | - Runway $\ge 90\text{ ngày}$: Vùng xanh an toàn.<br>- $45 \le \text{Runway} < 90$: Vùng vàng thận trọng.<br>- $\text{Runway} < 45\text{ ngày}$: Vùng đỏ báo động khẩn. | `CALCULATED` | `GET /api/v1/finance/cash-runway` | `department_financial_proposals`<br>`department_payrolls` | Chỉ số Runway trên Cockpit | Giáo trình Kế toán tài chính ĐH Mở (Bài 2, Tr. 21-35) | **Agent Dan CFO** | Doanh thu thu hộ COD bị đối tác giữ chậm $\implies$ Cảnh báo tắc nghẽn dòng tiền |
| **BP-06** | Xử lý sự cố giao vận & Bồi thường khách hàng | Dan Ops / Dan CSKH | Tiếp nhận thông tin hỏng hàng, chậm trễ | `order_id`, `type`, `description`, `severity` | 1. Phân loại loại sự cố.<br>2. Giao nhân sự phụ trách (`assignee_id`).<br>3. Giám sát SLA 4h.<br>4. Kích hoạt bồi thường. | - Phản hồi khách trong 15 phút.<br>- Giải quyết trong 4 giờ.<br>- Đơn hỏng/trễ: Cấp voucher 20% và gửi đơn hỏa tốc đổi hàng. | `open` $\rightarrow$ `in_progress` $\rightarrow$ `resolved` | `POST /api/v1/incidents`<br>`POST /api/v1/incidents/resolve` | `department_incidents`<br>`shop_orders`<br>`shop_order_refunds` | Sự cố khắc phục & khách hàng hài lòng | Sách Logistics căn bản (Chương 3, Tr. 56-66) | **Agent Dan Ops** & **Dan CSKH** | Vượt SLA 4h không giải quyết $\implies$ Tự động leo thang cảnh báo đỏ lên CEO Exception Inbox |
| **BP-07** | Phân tích cảm xúc & Chống mất khách hàng (Anti-churn) | Dan CSKH | Khách hàng đánh giá sản phẩm hoặc ngừng mua | `customer_id`, `rating`, `review_text`, ngày mua cuối | 1. NLP phân tích sắc thái review.<br>2. Phát hiện 1-2 sao báo động.<br>3. Tính chỉ số Churn Risk Index.<br>4. Kích hoạt chiến dịch Win-back. | - Review 1 sao có ảnh: Tạo ticket khẩn cấp.<br>- Không phát sinh đơn $> 3 \times$ chu kỳ mua TB $\implies$ Gửi ưu đãi độc quyền giữ chân. | `ANALYZED` | `GET /api/v1/reviews`<br>`POST /api/v1/cskh/tickets` | `department_customer_reviews`<br>`shop_loyalty_points`<br>`users` | Khách hàng được xoa dịu, điểm CSAT duy trì | Sách Logistics căn bản (Chương 6, Tr. 110-125) | **Agent Dan CSKH** | Phát hiện đánh giá bôi nhọ spam $\implies$ Kiểm duyệt ẩn tạm thời chờ xác minh đơn mua thật |
| **BP-08** | Khóa kiểm soát biên lợi nhuận danh mục sản phẩm | Dan R&D / Dan CFO | Thêm mới hoặc chỉnh sửa giá bán sản phẩm | `cost`, `price`, `sale_price` | 1. Tính toán giá thành đầy đủ (TK 621, 622, 627).<br>2. So sánh giá bán với giá vốn.<br>3. Kiểm tra ngưỡng an toàn. | - `price` $\ge$ `cost` $\times 1.25$ (Biên gộp tối thiểu 20%).<br>- Tuyệt đối cấm `sale_price` $<$ `cost` (Bán phá giá lỗ vốn). | `VALIDATED` hoặc `BLOCKED` | `POST /api/v1/products`<br>`PUT /api/v1/products/{id}` | `shop_products`<br>`shop_coupons` | Sản phẩm được phê duyệt niêm yết | Giáo trình Kế toán tài chính ĐH Mở (Bài 7 & 8, Tr. 95-120) | **Agent Dan R&D** | Người dùng cố tình nhập giá sai lệch $\implies$ Hệ thống chặn ghi dữ liệu, trả mã lỗi HTTP 422 |
| **BP-09** | Quản trị vòng đời hợp đồng lao động & Đãi ngộ | Dan HR | Hợp đồng nhân sự sắp hết hạn hoặc hết thử việc | `employee_id`, `contract_type`, `start_date`, `end_date` | 1. Quét ngày hết hạn hợp đồng.<br>2. Cảnh báo trước 30 ngày.<br>3. Đánh giá thử việc 60 ngày.<br>4. Áp dụng thang lương 3P & bảo hiểm. | - Nhắc nhở HR tái ký trước 30 ngày.<br>- Thử việc đạt điểm $\ge 80$: Chuyển hợp đồng chính thức.<br>- Đảm bảo trích nộp đủ BHXH 8%, BHYT 1.5%, BHTN 1%. | `ACTIVE`, `RENEWAL_ALERT`, `TERMINATED` | `GET /api/v1/hr/contracts`<br>`POST /api/v1/hr/evaluate` | `department_employee_contracts`<br>`department_payrolls`<br>`users` | Hợp đồng gia hạn & quyền lợi nhân sự bảo đảm | Tài liệu Quản trị nhân sự CLC (Chương 4 & 7, Tr. 40-75) | **Agent Dan HR** | Nhân sự thôi việc $\implies$ Tự động thu hồi quyền, hủy phiên làm việc và tài sản bàn giao |
| **BP-10** | Bản tin điều hành CEO 08:00 AM & Cổng 1-Click | Dan ESR (Dan PT) | Hàng ngày lúc 08:00 AM hoặc khi có sự kiện L3-L4 | Báo cáo từ 6 Giám đốc phân hệ | 1. Thu thập metrics từ 6 Sub-Agents.<br>2. Lọc 3 điểm nóng cần CEO chú ý.<br>3. Tạo bản tin Morning Radar 45s.<br>4. Gửi Discord / Portal và chờ lệnh duyệt. | - Format súc tích đọc trong 45 giây.<br>- Điểm nóng phải kèm 2 giải pháp đối sánh.<br>- Lệnh thoại hoặc bấm nút 1-Click là thực thi ngay. | `PUBLISHED` & `AWAITING_APPROVAL` | `GET /api/v1/ceo/daily-brief`<br>`POST /api/v1/ceo/approval` | `department_agents`<br>`activity_log` | Quyết định điều hành được kích hoạt tức thì | Kế hoạch Dan ESR (Chief of Staff Strategy) | **Dan ESR (Dan PT)** | CEO từ chối đề xuất $\implies$ Hệ thống rollback trạng thái, gửi thông báo yêu cầu làm lại |

---

## 4. MA TRẬN 6 GIÁM ĐỐC SUB-AGENTS & PHÂN CÔNG TRÁCH NHIỆM

```mermaid
classDiagram
    class DanESROrchestrator {
        +ExecutiveSecretary
        +ResourceMaster
        +dailyBriefing()
        +exceptionInboxRouter()
        +oneClickApproval()
    }
    class AgentDanLogistics {
        +PO_Manager
        +EOQ_Calculator
        +SupplierEvaluator
        +InboundTracker()
    }
    class AgentDanOps {
        +WarehouseController
        +IncidentResolver
        +StockReservationManager
        +FulfillmentTracker()
    }
    class AgentDanCFO {
        +CashflowWatcher
        +LedgerAuditor
        +RunwayProjector
        +BudgetProposalAssessor()
    }
    class AgentDanRD {
        +BOM_Validator
        +ProductPricer
        +CampaignDesigner
        +MarginGuardrail()
    }
    class AgentDanCSKH {
        +SentimentAnalyzer
        +NPS_CSAT_Tracker
        +CompensationIssuer
        +ChurnPredictor()
    }
    class AgentDanHR {
        +ContractMonitor
        +RecruitmentSTAR
        +KirkpatrickEvaluator
        +PayrollCompliance()
    }

    DanESROrchestrator --> AgentDanLogistics : Điều phối Thu mua & Cung ứng
    DanESROrchestrator --> AgentDanOps : Điều phối Kho bãi & Vận hành
    DanESROrchestrator --> AgentDanCFO : Điều phối Tài chính & Dòng tiền
    DanESROrchestrator --> AgentDanRD : Điều phối Sản phẩm & Biên lợi nhuận
    DanESROrchestrator --> AgentDanCSKH : Điều phối Trải nghiệm & Giữ chân KH
    DanESROrchestrator --> AgentDanHR : Điều phối Nhân sự & Hợp đồng lao động
```

---

