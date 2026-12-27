---
name: logistics-inventory-report
description: Quy trình chuẩn lập báo cáo tồn kho, cảnh báo thiếu hàng (threshold=10) và tổng hợp PO cho dan_logistics.
version: 1.0.0
author: Dan AI Team
tags: [logistics, inventory, po, sop, dan_logistics]
---

1. Gọi `company_inventory` (mặc định `threshold=10`) để lấy tổng sản phẩm, còn hàng, sắp hết (`1..10`), hết hàng (`<= 0`) và tổng đơn vị tồn.
2. Nếu CEO hỏi kèm đơn nhập hàng, gọi thêm `company_logistics` để liệt kê số PO, nhà cung cấp, tổng giá trị VND và trạng thái.
3. Trình bày ngắn gọn bằng tiếng Việt (≤ 1.900 ký tự), không bịa số liệu, bàn giao đề xuất nhập hàng vượt ngân sách sang `dan_cfo`.
