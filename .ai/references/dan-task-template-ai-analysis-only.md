---
name: dan-task-template-ai-analysis-only
description: Template skill để AI phân tích bug/issue từ title, description và discussion với client trước khi implement solution.
---

# Task template — AI analysis only (NO CODE)

Dùng template này khi đã có title, description hoặc trao đổi với client nhưng chưa muốn implement ngay.

Mục tiêu:
- Hiểu đúng yêu cầu của client.
- Xác định đây là bug hay change request.
- Phân tích workflow liên quan.
- Đề xuất hướng xử lý.
- Liệt kê rủi ro và test case cần kiểm tra.

---

## 1) Thông tin đầu vào

**Title**
- <paste title>

**Description**
- <paste description>

**Discussion with client**
- <paste discussion>

**Scope/Notes**
- Env: <prod/stg/local?>
- Role: <guest/member/admin?>
- Browser/Device: <Chrome/Safari/Mobile?>
- Related product/customer/order/company: <if any>

---

# 2) Phân tích yêu cầu

## Issue summary
- Vấn đề chính:
- Client đang muốn:
- Loại yêu cầu:
  - Bug
  - Change Request
  - Clarification Needed

---

## Business expectation
- Kết quả client mong muốn:
- Workflow mong muốn:
- Điều kiện áp dụng:

---

## Current workflow (suy luận từ mô tả)
1. User/Admin thực hiện:
2. Hệ thống xử lý:
3. UI/Data hiện tại:
4. Điểm phát sinh vấn đề:

---

# 3) Workflow bị ảnh hưởng

## Related pages
- URL:
- Screen:
- Role:

## Related business flow
- Flow hiện tại:
- Flow mong muốn:
- Điểm khác biệt:

---

## Related data/status
- User:
- Company:
- Product:
- Order:
- Status:
- Permission:
- Other:

---

# 4) Phân tích nguyên nhân khả thi

## Possibility A
- Khu vực có thể bị ảnh hưởng:
- Lý do:
- Cách verify:

## Possibility B
- Khu vực có thể bị ảnh hưởng:
- Lý do:
- Cách verify:

## Possibility C
- Khu vực có thể bị ảnh hưởng:
- Lý do:
- Cách verify:

---

# 5) Hướng xử lý đề xuất (KHÔNG CODE)

## Option A
- Ý tưởng:
- Ưu điểm:
- Nhược điểm:

## Option B
- Ý tưởng:
- Ưu điểm:
- Nhược điểm:

---

## Recommended approach
- Hướng xử lý đề xuất:
- Lý do chọn:

---

# 6) Impact analysis

## Affected area
- Frontend:
- Backend:
- API:
- DB:
- Admin:
- Batch/Cron:
- External service:

---

## Risk
- Risk 1:
- Risk 2:
- Risk 3:

---

# 7) Test checklist

## Normal cases
- [ ]

## Permission cases
- [ ]

## Status cases
- [ ]

## Edge cases
- [ ]

## Regression cases
- [ ]

---

# 8) Output handoff tối thiểu

- Tóm tắt issue.
- Workflow hiện tại.
- Workflow mong muốn.
- Nguyên nhân khả thi.
- Hướng xử lý đề xuất.
- Khu vực bị ảnh hưởng.
- Risk.
- Test checklist.

---

# AI Instructions

Không viết code.

Không đưa patch/code solution.

Chỉ phân tích:
- Business logic
- Workflow
- Impact
- Risk
- Verification approach
- Recommended solution direction

Nếu thông tin chưa đủ thì liệt kê chính xác những thông tin còn thiếu cần cung cấp.
