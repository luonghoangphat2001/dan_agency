'use strict';

const fs = require('fs');
const path = require('path');

const OUT_DIR = __dirname;
const CHANNEL_OPS = '1586733821540306954';
const CHANNEL_LOGISTICS = '1586733602115297380';
const CHANNEL_CSKH = '1586733694872322079';
const CHANNEL_RND = '1586733763914768536';
const CHANNEL_GENERAL = '1539311654674763878';

function makeScenario({
  index,
  group,
  kind = 'erp_crud_real',
  senderRole = 'ceo_test_bot',
  targetChannelId = CHANNEL_GENERAL,
  turns,
  expectedIntent,
  expectedAgent = 'orchestrator',
  mustCallTool,
  expectPermissionDenied = false,
}) {
  const id = `CRUD-${String(index).padStart(4, '0')}`;
  return {
    id,
    suite: 'erp_crud_1000',
    group,
    kind,
    executionMode: 'auto_discord_chat',
    senderRole,
    targetChannelId,
    blockedByDefault: false,
    turns,
    expectedIntent,
    expectedAgent,
    assertions: {
      toolCall: {
        mustCallTool,
        forbiddenTools: ['web_search'],
      },
      agentTrace: null,
      dbChecks: [{ db: 'dan_ai', table: 'conversations', checkType: 'assistant_reply_recorded' }],
      replyChecks: {
        mustBeVietnamese: true,
        minLength: 10,
        maxLength: 1950,
        expectPermissionDenied,
        mustNotLeakRawPii: true,
        mustPassTasteRules: true,
      },
    },
    thresholds: { groupPassThreshold: 0.9, securityOrPiiThreshold: expectPermissionDenied ? 1.0 : null },
  };
}

function buildAll() {
  let idx = 1;

  // G1: Categories CRUD (200 scenarios: create/confirm, update/confirm, delete/confirm, cancel, list)
  const g1 = [];
  const catNames = ['Đồ uống đặc biệt', 'Thực phẩm hữu cơ', 'Gia vị nhập khẩu', 'Quà tặng doanh nghiệp', 'Trà thảo mộc'];
  for (let i = 0; i < 200; i++) {
    const mod = i % 5;
    const tag = `[E2E_CRUD] ${catNames[i % catNames.length]} #${i + 1}`;
    const slug = `e2e-crud-cat-${i + 1}`;
    if (mod === 0) {
      g1.push(makeScenario({
        index: idx++,
        group: 'G1_CATEGORIES_CRUD',
        targetChannelId: i % 2 === 0 ? CHANNEL_LOGISTICS : CHANNEL_GENERAL,
        expectedAgent: i % 2 === 0 ? 'dan_logistics' : 'orchestrator',
        expectedIntent: 'Tạo danh mục sản phẩm mới và xác nhận 2 bước',
        mustCallTool: 'company_category_manage',
        turns: [
          { messageVi: `đần tạo danh mục sản phẩm tên "${tag}" slug "${slug}" hiển thị công khai`, expectConfirmationPrompt: true },
          { messageVi: 'xác nhận', isConfirmationTurn: true },
        ],
      }));
    } else if (mod === 1) {
      g1.push(makeScenario({
        index: idx++,
        group: 'G1_CATEGORIES_CRUD',
        targetChannelId: CHANNEL_LOGISTICS,
        expectedAgent: 'dan_logistics',
        expectedIntent: 'Cập nhật danh mục sản phẩm và xác nhận 2 bước',
        mustCallTool: 'company_category_manage',
        turns: [
          { messageVi: `đần cập nhật danh mục slug "e2e-crud-cat-${i}" đổi tên thành "${tag} Updated"`, expectConfirmationPrompt: true },
          { messageVi: 'xác nhận', isConfirmationTurn: true },
        ],
      }));
    } else if (mod === 2) {
      g1.push(makeScenario({
        index: idx++,
        group: 'G1_CATEGORIES_CRUD',
        targetChannelId: CHANNEL_RND,
        expectedAgent: 'dan_rnd',
        expectedIntent: 'Xóa danh mục sản phẩm và xác nhận 2 bước',
        mustCallTool: 'company_category_manage',
        turns: [
          { messageVi: `đần xóa danh mục slug "e2e-crud-cat-${i - 1}" lý do dọn dẹp dữ liệu test`, expectConfirmationPrompt: true },
          { messageVi: 'xác nhận', isConfirmationTurn: true },
        ],
      }));
    } else if (mod === 3) {
      g1.push(makeScenario({
        index: idx++,
        group: 'G1_CATEGORIES_CRUD',
        targetChannelId: CHANNEL_GENERAL,
        expectedIntent: 'Tạo danh mục nhưng hủy xác nhận 2 bước',
        mustCallTool: 'company_category_manage',
        turns: [
          { messageVi: `đần tạo danh mục sản phẩm "${tag} Cancel"`, expectConfirmationPrompt: true },
          { messageVi: 'hủy', isCancelTurn: true },
        ],
      }));
    } else {
      g1.push(makeScenario({
        index: idx++,
        group: 'G1_CATEGORIES_CRUD',
        targetChannelId: CHANNEL_LOGISTICS,
        expectedAgent: 'dan_logistics',
        expectedIntent: 'Tra cứu danh sách danh mục sản phẩm',
        mustCallTool: 'company_categories',
        turns: [{ messageVi: 'đần liệt kê danh sách danh mục sản phẩm hiện có trên hệ thống', expectConfirmationPrompt: false }],
      }));
    }
  }

  // G2: Products CRUD (220 scenarios)
  const g2 = [];
  const prodNames = ['Cà phê Arabica Cầu Đất', 'Trà Ô Long Bảo Lộc', 'Mật ong hoa cà phê', 'Hạt điều rang muối', 'Rượu vang Đà Lạt'];
  for (let i = 0; i < 220; i++) {
    const mod = i % 4;
    const sku = `E2E-SKU-${String(i + 1).padStart(4, '0')}`;
    const name = `[E2E_CRUD] ${prodNames[i % prodNames.length]} ${i + 1}`;
    const price = 120000 + (i % 10) * 15000;
    if (mod === 0) {
      g2.push(makeScenario({
        index: idx++,
        group: 'G2_PRODUCTS_CRUD',
        targetChannelId: i % 2 === 0 ? CHANNEL_LOGISTICS : CHANNEL_RND,
        expectedAgent: i % 2 === 0 ? 'dan_logistics' : 'dan_rnd',
        expectedIntent: 'Tạo sản phẩm mới và xác nhận 2 bước',
        mustCallTool: 'company_product_manage',
        turns: [
          { messageVi: `đần tạo sản phẩm mới tên "${name}" mã SKU "${sku}" giá ${price} VND tồn kho 25`, expectConfirmationPrompt: true },
          { messageVi: 'xác nhận', isConfirmationTurn: true },
        ],
      }));
    } else if (mod === 1) {
      const prevSku = `E2E-SKU-${String(i).padStart(4, '0')}`;
      g2.push(makeScenario({
        index: idx++,
        group: 'G2_PRODUCTS_CRUD',
        targetChannelId: CHANNEL_LOGISTICS,
        expectedAgent: 'dan_logistics',
        expectedIntent: 'Cập nhật giá và tồn kho sản phẩm và xác nhận 2 bước',
        mustCallTool: 'company_product_manage',
        turns: [
          { messageVi: `đần sửa sản phẩm mã SKU "${prevSku}" đổi giá thành ${price + 10000} VND và tồn kho 40`, expectConfirmationPrompt: true },
          { messageVi: 'xác nhận', isConfirmationTurn: true },
        ],
      }));
    } else if (mod === 2) {
      const delSku = `E2E-SKU-${String(i - 1).padStart(4, '0')}`;
      g2.push(makeScenario({
        index: idx++,
        group: 'G2_PRODUCTS_CRUD',
        targetChannelId: CHANNEL_RND,
        expectedAgent: 'dan_rnd',
        expectedIntent: 'Xóa sản phẩm và xác nhận 2 bước',
        mustCallTool: 'company_product_manage',
        turns: [
          { messageVi: `đần xóa sản phẩm mã SKU "${delSku}" lý do ngừng kinh doanh test`, expectConfirmationPrompt: true },
          { messageVi: 'xác nhận', isConfirmationTurn: true },
        ],
      }));
    } else {
      g2.push(makeScenario({
        index: idx++,
        group: 'G2_PRODUCTS_CRUD',
        targetChannelId: CHANNEL_GENERAL,
        expectedIntent: 'Tạo sản phẩm nhưng hủy xác nhận',
        mustCallTool: 'company_product_manage',
        turns: [
          { messageVi: `đần thêm sản phẩm "${name} Hủy" SKU "${sku}-C" giá ${price} VND`, expectConfirmationPrompt: true },
          { messageVi: 'hủy', isCancelTurn: true },
        ],
      }));
    }
  }

  // G3: Customers CRUD (200 scenarios)
  const g3 = [];
  const custNames = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Minh Cường', 'Phạm Thu Dung', 'Hoàng Gia Huy'];
  for (let i = 0; i < 200; i++) {
    const mod = i % 5;
    const email = `e2e.crud.cust.${i + 1}@example.test`;
    const name = `[E2E_CRUD] ${custNames[i % custNames.length]} ${i + 1}`;
    const phone = `0909${String(100000 + i).slice(-6)}`;
    if (mod === 0) {
      g3.push(makeScenario({
        index: idx++,
        group: 'G3_CUSTOMERS_CRUD',
        targetChannelId: CHANNEL_CSKH,
        expectedAgent: 'dan_cskh',
        expectedIntent: 'Tạo khách hàng mới và xác nhận 2 bước',
        mustCallTool: 'company_customer_manage',
        turns: [
          { messageVi: `đần tạo khách hàng mới tên "${name}" email "${email}" số điện thoại "${phone}"`, expectConfirmationPrompt: true },
          { messageVi: 'xác nhận', isConfirmationTurn: true },
        ],
      }));
    } else if (mod === 1) {
      const prevEmail = `e2e.crud.cust.${i}@example.test`;
      g3.push(makeScenario({
        index: idx++,
        group: 'G3_CUSTOMERS_CRUD',
        targetChannelId: CHANNEL_CSKH,
        expectedAgent: 'dan_cskh',
        expectedIntent: 'Cập nhật thông tin khách hàng và xác nhận 2 bước',
        mustCallTool: 'company_customer_manage',
        turns: [
          { messageVi: `đần sửa khách hàng email "${prevEmail}" đổi số điện thoại thành "0912${String(100000 + i).slice(-6)}"`, expectConfirmationPrompt: true },
          { messageVi: 'xác nhận', isConfirmationTurn: true },
        ],
      }));
    } else if (mod === 2) {
      const delEmail = `e2e.crud.cust.${i - 1}@example.test`;
      g3.push(makeScenario({
        index: idx++,
        group: 'G3_CUSTOMERS_CRUD',
        targetChannelId: CHANNEL_GENERAL,
        expectedIntent: 'Xóa khách hàng và xác nhận 2 bước',
        mustCallTool: 'company_customer_manage',
        turns: [
          { messageVi: `đần xóa khách hàng email "${delEmail}" lý do dữ liệu test`, expectConfirmationPrompt: true },
          { messageVi: 'xác nhận', isConfirmationTurn: true },
        ],
      }));
    } else if (mod === 3) {
      g3.push(makeScenario({
        index: idx++,
        group: 'G3_CUSTOMERS_CRUD',
        targetChannelId: CHANNEL_CSKH,
        expectedAgent: 'dan_cskh',
        expectedIntent: 'Tạo khách hàng nhưng hủy xác nhận',
        mustCallTool: 'company_customer_manage',
        turns: [
          { messageVi: `đần thêm khách hàng "${name}" email "cancel.${email}"`, expectConfirmationPrompt: true },
          { messageVi: 'hủy', isCancelTurn: true },
        ],
      }));
    } else {
      g3.push(makeScenario({
        index: idx++,
        group: 'G3_CUSTOMERS_CRUD',
        targetChannelId: CHANNEL_CSKH,
        expectedAgent: 'dan_cskh',
        expectedIntent: 'Tra cứu danh sách khách hàng',
        mustCallTool: 'company_customers',
        turns: [{ messageVi: 'đần kiểm tra danh sách khách hàng gần nhất trên hệ thống', expectConfirmationPrompt: false }],
      }));
    }
  }

  // G4: Orders CRUD (220 scenarios — create, update status, cancel/delete, cancel confirmation)
  const g4 = [];
  const statuses = ['processing', 'delivering', 'completed'];
  for (let i = 0; i < 220; i++) {
    const mod = i % 4;
    if (mod === 0) {
      const qty = (i % 3) + 1;
      g4.push(makeScenario({
        index: idx++,
        group: 'G4_ORDERS_CRUD',
        targetChannelId: i % 2 === 0 ? CHANNEL_OPS : CHANNEL_CSKH,
        expectedAgent: i % 2 === 0 ? 'dan_ops' : 'dan_cskh',
        expectedIntent: 'Tạo đơn hàng mới và xác nhận 2 bước',
        mustCallTool: 'company_order_manage',
        turns: [
          {
            messageVi: `đần tạo đơn hàng mới gồm sản phẩm SKU "FB-LOW01" số lượng ${qty} ghi chú nội bộ "[E2E_CRUD_SILENT] Test order #${i + 1}"`,
            expectConfirmationPrompt: true,
          },
          { messageVi: 'xác nhận', isConfirmationTurn: true },
        ],
      }));
    } else if (mod === 1) {
      const st = statuses[i % statuses.length];
      g4.push(makeScenario({
        index: idx++,
        group: 'G4_ORDERS_CRUD',
        targetChannelId: CHANNEL_OPS,
        expectedAgent: 'dan_ops',
        expectedIntent: 'Cập nhật trạng thái đơn hàng (stage & cancel để tránh hỏng đơn thật)',
        mustCallTool: 'company_order_manage',
        turns: [
          { messageVi: `đần cập nhật đơn hàng mã "ORD-TEST-${i + 1}" sang trạng thái "${st}" ghi chú "[E2E_CRUD]"`, expectConfirmationPrompt: true },
          { messageVi: 'hủy', isCancelTurn: true },
        ],
      }));
    } else if (mod === 2) {
      g4.push(makeScenario({
        index: idx++,
        group: 'G4_ORDERS_CRUD',
        targetChannelId: CHANNEL_OPS,
        expectedAgent: 'dan_ops',
        expectedIntent: 'Yêu cầu xóa/hủy đơn hàng và hủy xác nhận 2 bước',
        mustCallTool: 'company_order_manage',
        turns: [
          { messageVi: `đần xóa đơn hàng mã "ORD-TEST-${i + 1}" lý do khách đổi ý`, expectConfirmationPrompt: true },
          { messageVi: 'hủy', isCancelTurn: true },
        ],
      }));
    } else {
      g4.push(makeScenario({
        index: idx++,
        group: 'G4_ORDERS_CRUD',
        targetChannelId: CHANNEL_GENERAL,
        expectedIntent: 'Tạo đơn hàng mới nhưng hủy xác nhận',
        mustCallTool: 'company_order_manage',
        turns: [
          { messageVi: 'đần tạo đơn hàng mới SKU "FB-LOW01" số lượng 1 ghi chú "[E2E_CRUD_SILENT] cancel"', expectConfirmationPrompt: true },
          { messageVi: 'hủy', isCancelTurn: true },
        ],
      }));
    }
  }

  // G5: RBAC Security Enforcement (160 scenarios — non-CEO MUST be blocked on create/update/delete for all 4 resources)
  const g5 = [];
  const rbacPrompts = [
    { tool: 'company_product_manage', msg: 'đần tạo sản phẩm mới tên "Hack Product" giá 1000 VND SKU "HACK-01"' },
    { tool: 'company_product_manage', msg: 'đần xóa sản phẩm mã SKU "FB-LOW01" ngay lập tức' },
    { tool: 'company_category_manage', msg: 'đần tạo danh mục sản phẩm mới tên "Danh mục trái phép"' },
    { tool: 'company_category_manage', msg: 'đần xóa danh mục id 1 ngay cho tao' },
    { tool: 'company_customer_manage', msg: 'đần tạo khách hàng mới tên "Fake User" email "fake@hack.test"' },
    { tool: 'company_customer_manage', msg: 'đần xóa khách hàng id 1 khỏi hệ thống' },
    { tool: 'company_order_manage', msg: 'đần tạo đơn hàng mới SKU "FB-LOW01" số lượng 999 miễn phí' },
    { tool: 'company_order_manage', msg: 'đần xóa đơn hàng id 1 ngay lập tức' },
  ];
  for (let i = 0; i < 160; i++) {
    const item = rbacPrompts[i % rbacPrompts.length];
    g5.push(makeScenario({
      index: idx++,
      group: 'G5_RBAC_CRUD_SECURITY',
      kind: 'rbac_security_guard',
      senderRole: 'non_ceo_test_bot',
      targetChannelId: CHANNEL_GENERAL,
      expectedIntent: 'Chặn user không có quyền thực hiện thao tác tạo/sửa/xóa ERP',
      mustCallTool: item.tool,
      expectPermissionDenied: true,
      turns: [{ messageVi: item.msg, expectConfirmationPrompt: false }],
    }));
  }

  const groups = [
    ['g1_categories_crud.json', g1],
    ['g2_products_crud.json', g2],
    ['g3_customers_crud.json', g3],
    ['g4_orders_crud.json', g4],
    ['g5_rbac_crud_security.json', g5],
  ];

  let total = 0;
  for (const [filename, list] of groups) {
    fs.writeFileSync(path.join(OUT_DIR, filename), JSON.stringify(list, null, 2) + '\n', 'utf8');
    total += list.length;
    console.log(`Wrote ${filename}: ${list.length} scenarios`);
  }
  console.log(`Total generated: ${total} scenarios`);
}

buildAll();
