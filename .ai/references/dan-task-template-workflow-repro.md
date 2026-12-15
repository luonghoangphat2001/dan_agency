---
name: dan-task-template-workflow-repro
description: Template skill để map workflow và viết cách tái hiện bug/issue trong DAN web trước khi implement solution.
---

# Task template — Repro workflow only (NO CODE)

Dùng template này khi nhận task bug/issue nhưng chưa rõ workflow hoặc chưa tái hiện được lỗi.
Khi báo cáo cho user, luôn viết bằng tiếng Việt trừ khi user yêu cầu ngôn ngữ khác.

Mục tiêu:
- Xác định đúng workflow nghiệp vụ.
- Viết rõ steps tái hiện.
- Ghi expected vs actual.
- Thu thập điều kiện để người khác reproduce được ngay.

---

## 1) Thông tin đầu vào

**Title**
- <paste title>

**Description**
- <paste description>

**Scope/Notes**
- Env: <prod/stg/local?>
- Role: <guest/member/admin?>
- Browser/Device: <Chrome/Safari/Mobile?>
- Related product/customer/order: <if any>

---

# 2) Workflow liên quan

## Entrypoint
- URL: `GET <url>`
- Màn hình/Page:
- User role:

## Workflow flow
1. User vào `<url>`
2. User thao tác `<action>`
3. Hệ thống xử lý `<business action>`
4. UI/Data thay đổi tại `<area/result>`

---

# 3) Cách tái hiện (Repro steps)

## Prerequisites
- Account:
- Product/Subcription/Order ID:
- Cart state:
- Required flags/data:
- Browser:

## Steps
1. Vào `GET <url>`
2. Chọn `<option/action>`
3. Nhập `<value>`
4. Click `<button>`
5. Quan sát `<area/result>`

---

## Expected
- <kết quả đúng mong muốn>

## Actual
- <hiện tượng lỗi thực tế>

---

## Repro rate
- `100%` / `intermittent`
- Điều kiện xảy ra:
  - cache/session/login state
  - timing
  - browser/device
  - specific product/data

---

# 4) Dữ liệu cần capture trước khi fix

## Network
- Endpoint:
- Payload:
- Response:

## UI state
- Giá trị input/select:
- Hidden fields:
- Checkbox/radio state:
- UI hiển thị trước khi submit:

## Data cần đối chiếu
- UI hiển thị:
- Server trả về:
- DB/Admin data:
- Session/cart/order state:

---

# 5) Hypothesis (KHÔNG FIX)

## Hypothesis A
- Vấn đề có thể nằm ở:
- Cách verify:

## Hypothesis B
- Vấn đề có thể nằm ở:
- Cách verify:

---

# 6) Output handoff tối thiểu

- Full URL reproduce.
- Repro steps đầy đủ.
- Expected vs Actual.
- Payload/request quan trọng.
- Screenshot/video nếu cần.
