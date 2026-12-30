# Hệ Sinh Thái Đần AI (Dan AI Platform)

**Dan AI Platform** là nền tảng trợ lý AI doanh nghiệp và điều phối đa tác tử (multi-agent). Hệ thống kết hợp trợ lý hội thoại trên Discord, Telegram và Web Quản trị với 5 agent chuyên trách theo phòng ban, tự động hóa vận hành Thương mại điện tử / ERP và cổng học tập tương tác trong cùng một monorepo.

---

## Tổng Quan Các Dịch Vụ

Hệ thống được chia thành 5 dịch vụ độc lập, giao tiếp hoàn toàn qua HTTP API:

| Dịch vụ | Vai trò & Mô tả | Tên miền Production |
| :--- | :--- | :--- |
| **`dan-api`** | Backend lõi và tiến trình bot (Discord & Telegram). Chịu trách nhiệm vòng lặp suy luận ReAct, định tuyến năng lực (capability routing), phân quyền RBAC, xác nhận 2 bước cho thao tác ghi/xóa, quản lý lịch nhắc và gửi thông báo. | `api.playerhub.io.vn` |
| **`dan-manager`** | Cổng quản trị và điều hành cho Admin/CEO. Cung cấp giao diện Web Chat kết nối trực tiếp Agent, quản lý người dùng & phân quyền, bảng điều khiển giám sát OpenClaw, cấu hình model/prompt, lịch sử hội thoại và thống kê vận hành. | `aichat.playerhub.io.vn` |
| **`dan-learning`** | Cổng học tập dành cho học viên: luyện phỏng vấn kỹ thuật theo nhiều stack, 50 chủ đề từ vựng, luyện thi IELTS và hệ thống câu hỏi trắc nghiệm. | `learning.hpdev.name.vn` |
| **`dan-ai-engine`** | Dịch vụ AI viết bằng Python chuyên xử lý suy luận mở rộng và tổng hợp báo cáo điều hành. | Dịch vụ nội bộ |
| **`openclaw`** | Hệ thống điều phối đa agent, tự động hóa trình duyệt/tìm kiếm web và cầu nối dữ liệu giữa Đần AI với hệ thống E-commerce/ERP doanh nghiệp (`ecm.playerhub.io.vn`). | `openclaw.playerhub.io.vn` |

> Các thư mục `plan/` và `docs/` ở gốc dự án chỉ lưu trữ tài liệu kế hoạch và ghi chú kỹ thuật cũ, không sử dụng khi hệ thống chạy thực tế.

---

## 5 Agent Chuyên Trách Theo Phòng Ban

Đần AI điều phối 5 agent độc lập, mỗi agent phụ trách một mảng nghiệp vụ riêng của doanh nghiệp:

| Agent | Phòng ban | Phạm vi phụ trách |
| :--- | :--- | :--- |
| **Dan R&D** (`dan_rnd`) | Nghiên cứu & Phát triển | Nghiên cứu sản phẩm, quản lý danh mục & sản phẩm, tra cứu thị trường trên web |
| **Dan Logistics** (`dan_logistics`) | Kho vận & Nhập hàng | Theo dõi tồn kho, đơn nhập hàng (PO), quản lý sản phẩm & danh mục |
| **Dan CFO** (`dan_cfo`) | Tài chính & Chỉ số điều hành | Báo cáo doanh thu, đề xuất tài chính, tổng hợp hợp đồng & bảng lương nhân sự |
| **Dan Ops** (`dan_ops`) | Vận hành | Quản lý đơn hàng, theo dõi sự cố vận hành, điều khiển trạng thái agent & workflow |
| **Dan CSKH** (`dan_cskh`) | Chăm sóc khách hàng | Quản lý khách hàng, hỗ trợ đơn hàng, theo dõi đánh giá khách hàng, sự cố & lịch nhắc |

---

## Các Năng Lực Chính

### Trợ Lý AI Đa Kênh
- Hỗ trợ tương tác đồng bộ qua **Discord**, **Telegram** và **Web Chat** trong `dan-manager`.
- Tự động phân loại yêu cầu (hỏi đáp thông thường, tra cứu web, ghi nhớ, đặt lịch, tra cứu ERP, tạo/sửa/xóa ERP, điều khiển agent) để gọi đúng công cụ cần thiết.
- Hỗ trợ nhiều nhà cung cấp AI (NVIDIA NIM, Gemini, Claude, ChatGPT, DeepSeek, Kimi, Cloudflare AI, vLLM, Ollama) kèm cơ chế tự động chuyển đổi nhà cung cấp và tự động chuyển sang API key dự phòng khi gặp giới hạn lưu lượng hoặc lỗi dịch vụ.

### Vận Hành E-commerce & ERP
- **Tra cứu & Báo cáo:** Truy xuất dữ liệu thời gian thực về doanh thu, sản phẩm, danh mục, tồn kho, khách hàng, đơn hàng, đơn nhập hàng, đề xuất tài chính, nhân sự, đánh giá khách hàng và sự cố vận hành.
- **Tạo, Sửa, Xóa (CRUD Cốt Lõi):** Cho phép người dùng có quyền thực hiện tạo mới, cập nhật và xóa mềm **Sản phẩm**, **Danh mục sản phẩm**, **Khách hàng** và **Đơn hàng** trực tiếp qua hội thoại.
- **Thông báo đơn hàng mới tức thời:** Khi có đơn hàng mới phát sinh từ bất kỳ nguồn nào (website bán hàng, trang quản trị hoặc tạo qua Đần AI), hệ thống tự động gửi thông báo (chống trùng lặp) về kênh Discord đã cấu hình.

### Bảo Mật, Phân Quyền & Kiểm Soát An Toàn
- **Phân quyền theo vai trò (RBAC):** Áp dụng thống nhất trên cả Discord, Telegram và Web Chat:
  - **CEO:** Toàn quyền đọc và tạo/sửa/xóa trên toàn bộ dữ liệu ERP và cả 5 agent.
  - **Thành viên được ủy quyền theo phạm vi:** Chỉ được thao tác trên đúng agent và tài nguyên ERP thuộc phạm vi được cấp.
  - **Người dùng thông thường:** Chỉ sử dụng hỏi đáp chung và tìm kiếm công khai; toàn bộ dữ liệu nội bộ và lệnh thay đổi dữ liệu đều bị chặn.
- **Xác nhận 2 bước:** Mọi lệnh làm thay đổi dữ liệu (điều khiển agent và thao tác Tạo / Sửa / Xóa trên Sản phẩm, Danh mục, Khách hàng, Đơn hàng) đều sinh mã xác nhận dùng một lần có thời hạn ngắn trước khi thực thi.
- **Bảo vệ thông tin bí mật:** Hệ thống tự động chặn việc lưu mật khẩu, token hoặc API key vào bộ nhớ hội thoại ngay từ tầng máy chủ.

---

## Triển Khai & Đảm Bảo Chất Lượng

- **Triển khai tự động:** Toàn bộ dịch vụ quản lý trên nhánh `main`; quy trình CI/CD tự nhận diện thư mục dịch vụ có thay đổi để chỉ triển khai lại đúng dịch vụ liên quan.
- **Kiểm thử:** Kết hợp kiểm thử đơn vị (unit tests), kiểm tra build giao diện và bộ kịch bản kiểm thử tự động quy mô lớn (1.000 kịch bản) bao phủ vận hành ERP, CRUD 2 bước và kiểm soát bảo mật RBAC.
- **Tiêu chuẩn kiến trúc:** Phát triển theo hướng OOP/SOLID mô-đun hóa, tách biệt rõ trách nhiệm giữa các lớp dịch vụ, dùng enum đóng băng cho hằng số dùng chung, tách riêng nội dung văn bản/prompt và giữ tính độc lập giữa các dịch vụ.
