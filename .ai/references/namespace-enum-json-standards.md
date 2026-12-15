---
name: namespace-enum-json-standards
description: Quy chuẩn kiến trúc bắt buộc: Không dùng đường dẫn tương đối (./, ../), bắt buộc dùng Module Alias Namespace (@models, @enums, @services), dùng Enums đóng băng, không hardcode text/prompts trong code (dùng JSON/Localization).
---

# 🛡️ Quy Chuẩn Kiến Trúc: Namespace, Enum & JSON Standard

> **Nguyên tắc vàng**: "Zero Relative Paths, Zero Hardcoded Text, 100% Enums & Module Aliases"

---

## 1. Không dùng đường dẫn tương đối (`./`, `../`, `../../..`)

Tất cả các file JS/TS trong hệ sinh thái **bắt buộc 100% sử dụng Module Alias Namespace** đã được đăng ký trong `package.json` (`_moduleAliases` & Jest `moduleNameMapper`).

### ❌ SAI (Tránh tuyệt đối):
```javascript
const BaseRepository = require('./BaseRepository');
const UserRole = require('../enums/user-role.enum');
const Logger = require('../../utils/Logger');
```

### ✅ ĐÚNG (Chuẩn mực):
```javascript
const BaseRepository = require('@models/BaseRepository');
const UserRole       = require('@enums/user-role.enum');
const Logger         = require('@utils/Logger');
```

### 📍 Danh Sách Namespaces Được Đăng Ký:
| Namespace | Thư mục thực tế | Ví dụ require |
| :--- | :--- | :--- |
| **`@models`** | `src/models` | `require('@models/UserRepository')` |
| **`@enums`** | `src/enums` | `require('@enums/user-role.enum')` |
| **`@services`** | `src/services` | `require('@services/ai/AIService')` |
| **`@controllers`** | `src/controllers` | `require('@controllers/UserController')` |
| **`@middleware`** | `src/middleware` | `require('@middleware/AuthMiddleware')` |
| **`@utils`** | `src/utils` | `require('@utils/PaginationUtils')` |
| **`@config`** | `src/config` | `require('@config/index')` |
| **`@bootstrap`** | `src/bootstrap` | `require('@bootstrap/repositories')` |
| **`@database`** | `src/database` | `require('@database/resolveRoot')` |
| **`@cache`** | `src/cache` | `require('@cache/MemoryCache')` |
| **`@bots`** | `src/bots` | `require('@bots/discord')` |
| **`@lang`** | `src/lang` | `require('@lang/index')` |

---

## 2. Kéo các giá trị hằng số / Mappings ra làm Enum (`@enums/`)

Tất cả các trạng thái, loại dữ liệu, định dạng file, provider AI, và danh sách mapping biến môi trường (**Env Mappings**) **bắt buộc kéo ra file Enum độc lập** nằm trong `src/enums/` dạng `<kebab-case>.enum.js` và đóng băng bằng `Object.freeze(...)`.

### ❌ SAI (Hardcode Object / Magic String trong Class):
```javascript
class ConfigRepository extends BaseRepository {
  static #ENV_MAPPINGS = Object.freeze({
    active_model: 'ACTIVE_MODEL',
    // ... hardcode hàng chục dòng trong file repository
  });
}
```

### ✅ ĐÚNG:
1. Tạo file enum độc lập: `src/enums/env-mapping.enum.js`
   ```javascript
   'use strict';

   const EnvMapping = Object.freeze({
     active_model: 'ACTIVE_MODEL',
     learning_active_model: 'LEARNING_ACTIVE_MODEL',
     // ...
   });

   module.exports = EnvMapping;
   ```

2. Require và sử dụng qua Namespace:
   ```javascript
   const BaseRepository = require('@models/BaseRepository');
   const EnvMapping      = require('@enums/env-mapping.enum');

   class ConfigRepository extends BaseRepository {
     static #ENV_MAPPINGS = EnvMapping;
   }
   ```

---

## 3. Không ghi Text/Strings trực tiếp vào Code Logic (Dùng JSON)

Tất cả các thông điệp người dùng (UI text), thông báo lỗi (error messages), hệ thống prompts (system prompts), câu hỏi mẫu hay cấu hình dữ liệu tĩnh **TUYỆT ĐỐI KHÔNG ghi chuỗi text cứng (hardcoded text) vào trong code logic**.

### ❌ SAI (Hardcode text vào controller/service):
```javascript
if (!user) {
  return res.status(404).json({ error: 'Người dùng không tồn tại trên hệ thống!' });
}
```

### ✅ ĐÚNG (Lưu vào file JSON & dùng Localization / Schema):
1. Khai báo trong `src/lang/vi.json` hoặc file JSON config:
   ```json
   {
     "errors": {
       "user_not_found": "User not found on system"
     }
   }
   ```
2. Gọi trong code via Namespace:
   ```javascript
   const localization = require('@lang');
   
   if (!user) {
     return ApiResponse.error(res, localization.t('errors.user_not_found'), 404);
   }
   ```

---

## 4. Tích hợp & Quản lý Skill

Khi phát triển tính năng mới hoặc refactor:
1. Đọc skill `.ai/SKILL.md` hoặc `.agents/skills/reusable-architecture/SKILL.md` trước khi code.
2. Đảm bảo mọi class Repository kế thừa `BaseRepository`.
3. Đảm bảo mọi xử lý Import/Export dùng `ImportService` / `ExportService`.
4. Đảm bảo mọi Pagination dùng `PaginationUtils`.
5. Đảm bảo 100% test suites pass xanh (`npm test`) trước khi hoàn thành.
