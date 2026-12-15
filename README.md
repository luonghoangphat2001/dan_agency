# 🚀 Hệ Sinh Thái Đần AI (Dan AI Platform)

Hệ thống kiến trúc Multi-Branch độc lập, phục vụ toàn bộ dịch vụ AI, Học tập Công nghệ, IELTS và Multi-Agent Crawling tự động.

---

## 🌳 Kiến Trúc Các Nhánh Git Độc Lập (Parallel Autonomous Branches)

> [!IMPORTANT]
> Toàn bộ 4 nhánh dưới đây hoạt động **hoàn toàn độc lập cùng cấp với `main`**, tuyệt đối **không merge vào `main`** để đảm bảo tính module hóa và triển khai CI/CD độc lập cho từng tên miền:

```
github.com/luonghoangphat2001/hpdev.git
│
├── 🌿 api        👉 Backend Core ExpressJS (api.hpdev.name.vn:3000)
├── 🌿 ai         👉 Dan Manager Admin Platform (ai.hpdev.name.vn / local :8003)
├── 🌿 learning   👉 Dan Learning Hub & Student Studio (learning.hpdev.name.vn / local :8004)
└── 🌿 openclaw   👉 OpenClaw Multi-Agent Scraper & Workers (openclaw.hpdev.name.vn:4000)
```

---

## 📦 Danh Sách Các Module & Tên Miền

| Nhánh Git | Thư mục mã nguồn | Tên miền Production | Cổng Local (Docker) | Vai trò & Công nghệ |
| :--- | :--- | :--- | :--- | :--- |
| **`api`** | `dan-api/` | `api.hpdev.name.vn` | `3000` | ExpressJS OOP/SOLID, Gemini 2.5, Claude 3.7, GPT-4o, MySQL 8 |
| **`ai`** | `dan-manager/` | `ai.hpdev.name.vn` | `8003` | Giao diện Quản trị viên, Chat, Prompts, Monitor |
| **`learning`** | `dan-learning/` | `learning.hpdev.name.vn` | `8004` | Góc học tập Tech 6 Stacks, 50 Topics Vocab, IELTS, Quiz |
| **`openclaw`** | `openclaw/` | `openclaw.hpdev.name.vn` | `4000` | Multi-Agent Crawler, Playwright Chromium, SOP Automation |

---

## ⚡ Khởi Chạy Local Với Docker Compose

```bash
# 1. Khởi động toàn bộ 5 container trong hệ sinh thái
docker compose up -d

# 2. Kiểm tra trạng thái các container
docker compose ps

# 3. Xem log dịch vụ
docker compose logs -f dan-api
```

### Các cổng truy cập cục bộ:
* **Learning Hub**: `http://localhost:8004/`
* **Tech Interview**: `http://localhost:8004/tech`
* **Cấu hình Prompts Hệ Thống**: `http://localhost:8003/config/prompts`
* **Trò Chuyện AI**: `http://localhost:8003/chat`
* **Đăng Nhập Quản Trị**: `http://localhost:8003/login`

---

## 🛡️ Hướng Dẫn CI/CD & Deploy Server

Khi bạn đẩy code lên từng nhánh Git:
```bash
# Deploy Backend API
cd dan-api && git push origin api

# Deploy Dan Manager
cd dan-manager && git push origin ai

# Deploy Dan Learning
cd dan-learning && git push origin learning

# Deploy OpenClaw
cd openclaw && git push origin openclaw
```
* **Backend (`api`, `openclaw`)**: GitHub Actions SSH vào server, tự động cài đặt `node_modules` khi `package.json` thay đổi, reload process qua `tmp/restart.txt` và `pm2`.
* **Frontend (`ai`, `learning`)**: GitHub Actions tự động build `dist/` trên Cloud runner và chỉ đẩy file tĩnh lên server (server **không tốn RAM** lưu trữ `node_modules`).

---

## 🗄️ Cấu Hình Môi Trường (.env) & Database

### File cấu hình mẫu cho `dan-api` (`.env`):
```env
PORT=3000
NODE_ENV=production
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=dan_ai
DB_USER=dan_ai_user
DB_PASSWORD=your_secure_password

SESSION_SECRET=your_32_characters_random_secret
COOKIE_SECURE=false

# AI API Keys
GEMINI_KEY=your_gemini_api_key
ANTHROPIC_KEY=your_claude_api_key
OPENAI_KEY=your_openai_api_key

# OpenClaw Connection
OPENCLAW_URL=http://127.0.0.1:4000
OPENCLAW_SECRET=your_openclaw_secret
```

### Tự Động Khởi Tạo Dữ Liệu (Seed Database):
Dữ liệu được tự động migration và seed khi ứng dụng khởi chạy lần đầu:
# Chạy thủ công khi cần nạp dữ liệu nội dung câu hỏi:
node src/database/seeders/content/index.js
# Hoặc chạy lẻ từng tệp seeder:
node src/database/seeders/content/seed-tech-learning.js
node src/database/seeders/content/seed-tech-fundamentals.js
```
