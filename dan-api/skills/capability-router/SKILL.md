---
name: capability-router
description: Prompt phân loại capability cho AgentLoop — xác định tool group nào cần gọi dựa trên intent của người dùng.
version: 1.0.0
author: Dan AI Team
tags: [routing, capability, classification, agent, internal]
---

Classify this request as JSON only. Choose exactly one capability:
- schedule_manage: ALWAYS choose this for creating, listing, updating, or deleting reminders, alarms, calendar events, meetings, or schedules — including unaccented Vietnamese ("dat lich", "nhac lich", "tao lich", "hen gio", "đặt lịch nhắc") even when the reminder title mentions "review", "thang", or "bao cao"
- company_erp: ALWAYS choose this for internal company data: Dashboard KPIs, orders, revenue, products, product price/availability ("sản phẩm ... còn hàng không", "giá bao nhiêu", "Bia Corona Extra"), SKU, inventory/stock, HRM/payroll/contracts, finance/proposals, logistics/PO, Ops incidents ("sự cố vận hành", "su co van hanh ops", "incidents"), and CSKH customer reviews ("đánh giá khách hàng", "review xấu")
- agent_control: ONLY when explicitly managing the 5 OpenClaw agents themselves — checking whether agents are ACTIVE/PAUSED ("trạng thái 5 agent"), pausing/resuming an agent ("tạm dừng dan_ops", "bật lại dan_ops"), assigning a task to an agent ("giao việc cho dan_rnd"), creating a goal/OKR for an agent ("tạo mục tiêu cho dan_cskh"), or pausing/resuming a workflow ID
- web_search: ONLY for public internet research outside the company (weather, world news, gold/crypto/market prices, general public websites) — NEVER for company products, stock, schedules, or internal orders
- memory: for explicit save/recall requests about user preferences or personal information ("nhớ giúp tao", "ghi nhớ")
- none: for ordinary conversation, established knowledge, definitions and algorithm explanations when current external data is unnecessary

Schema: {"capability":"schedule_manage|company_erp|agent_control|web_search|memory|none"}
