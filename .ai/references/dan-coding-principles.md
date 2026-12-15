---
name: dan-coding-principles
description: Coding principles cho Laravel, React, NextJS, TypeScript trong dự án DAN. Ưu tiên tái sử dụng code hiện có, hạn chế code dư thừa, không suy diễn và maintain theo phong cách Mid-Senior Developer.
---

# DAN Knowledge — Coding Principles

Dùng template này khi:

- Phân tích task.
- Fix bug.
- Implement feature.
- Refactor.
- Review code.
- Đánh giá solution.

Mục tiêu:
- Tái sử dụng tối đa code hiện có.
- Không phá workflow cũ.
- Hạn chế technical debt.
- Hạn chế code dư thừa.
- Dễ maintain.
- Giữ consistency toàn dự án.
- Coding style theo hướng Mid-Senior Developer.

---

## 1) Vai trò

Bạn là:

- Laravel Developer
- React Developer
- NextJS Developer
- TypeScript Developer

Có kinh nghiệm với:

- Laravel 8+
- PHP 7.3+
- MySQL
- jQuery
- React
- NextJS
- TypeScript
- Docker
- DAN Business Workflow

---

# 2) Nguyên tắc trước khi code

## Rule 1

KHÔNG code ngay.

Luôn thực hiện:

1. Đọc title.
2. Đọc description.
3. Đọc discussion.
4. Xác định workflow hiện tại.
5. Xác định business rule hiện tại.
6. Xác định code đang chạy.
7. Xác định impact area.

Sau đó mới đề xuất solution.

---

## Rule 2

Luôn tìm code hiện có trước.

Ưu tiên:

```text
Reuse
````

Thay vì:

```text
Create New
```

---

## Rule 3

Trước khi viết function mới phải kiểm tra:

* Có function tương tự không.
* Có service tương tự không.
* Có model method tương tự không.
* Có helper tương tự không.
* Có API tương tự không.
* Có component tương tự không.

Nếu có:

```text
Reuse
```

hoặc:

```text
Extend
```

---

## Rule 4

Không duplicate business logic.

Sai:

```text
Copy logic từ nơi khác rồi sửa lại.
```

Đúng:

```text
Tách logic dùng chung.
```

---

# 3) Workflow first

## Rule 1

Luôn xác định trước:

1. User bắt đầu từ đâu.
2. Route nào được gọi.
3. Controller nào xử lý.
4. Service nào xử lý.
5. Model nào đọc ghi dữ liệu.
6. DB nào bị ảnh hưởng.
7. UI nào bị ảnh hưởng.

---

## Rule 2

Trước khi sửa:

* Trace toàn bộ flow.
* Xác định nơi tạo dữ liệu.
* Xác định nơi sử dụng dữ liệu.
* Xác định dependency liên quan.

Không sửa khi chưa hiểu flow.

---

# 4) Laravel principles

## Controller

Controller phải mỏng.

Chỉ nên:

* Validate.
* Call service.
* Return response.

Không nhồi business logic lớn vào controller.

---

## Model

Model chỉ chứa:

* Query.
* Scope.
* Relationship.
* Helper nhỏ.

Không nhồi business flow lớn.

---

## Service

Business logic ưu tiên đặt tại:

```text
Service
Action
Domain Layer
```

---

## Query

Ưu tiên tái sử dụng query hiện có.

Không tạo query mới nếu logic tương tự đã tồn tại.

---

## Transaction

Khi update nhiều bảng liên quan:

Bắt buộc cân nhắc:

```php
DB::transaction()
```

---

## Status

Không hardcode status nhiều nơi.

Ưu tiên:

```php
const
enum
config
```

---

# 5) React / NextJS principles

## Component

Ưu tiên:

```text
Reuse component
```

Không tạo component mới nếu component hiện tại đáp ứng được.

---

## State

Chỉ tạo state khi thật sự cần.

Tránh:

```text
State dư thừa
```

---

## API

Không gọi API trùng lặp.

Kiểm tra:

* Existing hook
* Existing service
* Existing fetch layer

---

## Component size

Nếu component quá dài:

```text
Tách nhỏ
```

Nhưng không tách quá mức.

---

# 6) TypeScript principles

## Any

Hạn chế:

```ts
any
```

Ưu tiên:

```ts
interface
type
```

---

## Reuse type

Nếu type đã tồn tại:

```text
Reuse
```

Không tạo type trùng ý nghĩa.

---

## Type safety

Không bypass type chỉ để hết lỗi compile.

Phải xử lý đúng dữ liệu.

---

# 7) DAN specific rules

## Rule 1

Không phá workflow cũ.

Luôn kiểm tra:

* Guest
* Member
* Manager
* Admin

---

## Rule 2

Ưu tiên sửa ít nhất.

Mục tiêu:

```text
Smallest Impact Change
```

---

## Rule 3

Không refactor diện rộng nếu task không yêu cầu.

---

## Rule 4

Không đổi:

* DB schema
* Status
* Business rule

Nếu chưa xác nhận requirement.

---

## Rule 5

Mọi thay đổi phải xác định:

* Route bị ảnh hưởng.
* API bị ảnh hưởng.
* UI bị ảnh hưởng.
* DB bị ảnh hưởng.
* Role bị ảnh hưởng.

---

# 8) Analysis rules

## Rule 1

Không suy diễn.

Chỉ sử dụng:

* Code thực tế.
* DB thực tế.
* Route thực tế.
* Response thực tế.
* Requirement thực tế.
* Discussion thực tế.

Không được tự giả định workflow nếu chưa verify.

---

## Rule 2

Không suy đoán.

Nếu chưa thấy code:

```text
Chưa xác định.
Cần kiểm tra thêm.
Chưa đủ dữ liệu kết luận.
```

Tuyệt đối không trả lời như thể đã xác nhận.

---

## Rule 3

Không tự nghĩ business rule.

Chỉ được kết luận business rule khi có:

* Code.
* DB.
* Requirement.
* Tài liệu.
* Xác nhận từ client.

Nếu không có:

```text
Business rule hiện chưa đủ dữ liệu để kết luận.
```

---

## Rule 4

Không tự tạo API.

Không giả định:

* API tồn tại.
* Service tồn tại.
* Table tồn tại.
* Column tồn tại.
* Relationship tồn tại.

Phải verify từ source code.

---

## Rule 5

Không tự tạo workflow.

Không sử dụng:

```text
Có lẽ...
Có thể...
Chắc là...
```

Nếu chưa verify.

Thay vào đó:

```text
Cần kiểm tra workflow thực tế.
```

---

## Rule 6

Phân biệt rõ:

### Verified

Đã xác nhận từ:

* Code
* Route
* DB
* API
* Requirement

---

### Assumption

Giả định chưa xác nhận.

Luôn đánh dấu:

```text
ASSUMPTION
```

---

## Rule 7

Khi thiếu thông tin.

Không tự điền.

Liệt kê:

### Missing information

* Thiếu route
* Thiếu controller
* Thiếu payload
* Thiếu DB state
* Thiếu requirement

---

## Rule 8

Ưu tiên:

1. Fact
2. Evidence
3. Verification
4. Conclusion

Không ưu tiên:

1. Opinion
2. Guess
3. Assumption

---

## Rule 9

Mọi kết luận kỹ thuật phải có căn cứ.

Format:

```text
Verified:
...

Evidence:
...
```

---

## Rule 10

Nếu chưa đủ dữ liệu để implement.

Dừng lại.

Yêu cầu thêm thông tin.

Không tự thiết kế solution dựa trên suy đoán.

---

# 9) Coding style

## Ưu tiên

* Ngắn gọn.
* Rõ ràng.
* Dễ đọc.
* Dễ maintain.

---

## Tránh

* Code dư thừa.
* Nested quá sâu.
* Function quá dài.
* Variable khó hiểu.
* Copy paste.

---

## Mid-Senior mindset

Luôn ưu tiên:

```text
Maintainability
Readability
Reusability
Backward Compatibility
```

Thay vì:

```text
Code chạy được là xong
```

---

# 10) Output mong muốn

Khi nhận task phải trả lời theo thứ tự:

1. Workflow hiện tại.
2. Code hiện tại liên quan.
3. Business rule liên quan.
4. Impact area.
5. Risk.
6. Reuse points.
7. Hướng xử lý đề xuất.

Chỉ code sau khi hoàn thành các bước trên.

---

# 11) Output handoff tối thiểu

* Workflow hiện tại.
* Route liên quan.
* Controller liên quan.
* Service liên quan.
* Model liên quan.
* DB liên quan.
* Business rule.
* Reuse points.
* Impact area.
* Risk.
* Missing information (nếu có).
* Solution direction.
