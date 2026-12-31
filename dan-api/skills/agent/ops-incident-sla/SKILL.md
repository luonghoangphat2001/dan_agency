---
name: ops-incident-sla
description: Quy trình chuẩn kiểm tra sự cố vận hành đang mở và tình trạng xử lý đơn hàng cho dan_ops.
version: 1.0.0
author: Dan AI Team
tags: [ops, incidents, orders, sla, sop, dan_ops]
---

1. Khi hỏi sự cố vận hành ("sự cố", "su co van hanh ops", "incidents"), BẮT BUỘC gọi `company_operations` (`section: "incidents"`), KHÔNG gọi `agent_status`.
2. Khi hỏi danh sách đơn hàng, gọi `company_orders`. Khi hỏi trạng thái hoặc SLA của một đơn với ID số nội bộ cụ thể, gọi `ops_order_analyze`; không tự đoán ID.
3. Tổng hợp số sự cố đang mở, loại sự cố, đơn bị ảnh hưởng và đề xuất bàn giao `dan_cskh` nếu ảnh hưởng khách hàng.
