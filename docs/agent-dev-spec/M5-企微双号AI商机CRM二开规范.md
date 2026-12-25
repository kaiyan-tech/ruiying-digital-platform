# M5 · 企微双号 AI 商机抓取与每日总结 CRM 二开规范（`T18` ~ `T21`）

> **宿主仓库**：`R2` `ry-crm`（`/Users/kaiyan001/code/ry-crm`，分支 `feat/digital-upgrade-v1`）  
> **既有锚点**：
> - 后端：`apps/server/src/modules/wecom-archive/`（已有 `wecom-archive.controller.ts`、`wecom-archive.service.ts`、`wecom-archive-sdk.client.ts`、`wecom-archive-analysis.service.ts`、`wecom-customer-contact.client.ts`）
> - 前端：`apps/web/src/pages/crm/wecom/WecomCustomerConversationsPage.tsx`、`apps/web/src/hooks/use-wecom-evidence-message-locator.ts`

---

## 1. 企微平台硬约束（Agent 设计数据结构与提示文案前必读）

1. **绝无原始微信号**：企微 API 永远不返回外部用户的原始微信号（WeChat ID）。
2. **未加好友的陌生群友无详细资料 + 跨主体 ID 不互通**：`external_userid` 仅在**同一企微主体内**唯一；协会大群中未加好友的群友查不到手机号/企业详情；同一微信用户在公司企微和协会企微下的 `external_userid` 不同，**严禁做跨主体强行合并**。
3. **群迁移与存档公开提醒**：普通微信群无法转企微群，须由企微存档号新建外部群拉人迁移；开启存档后群内外部成员会收到系统弹窗，点击「不同意」的消息微信不存档。

---

## 2. T18：双企微主体（`tenant_corp_id`）隔离升级与外部协会角色

### 2.1 Prisma 模型增量改造（`apps/server/prisma/schema.prisma`）

1. **新增 `WecomTenant` 表（多主体独立配置与独立游标）**：
   - 字段：`id`、`tenantType`（`COMPANY` | `ASSOCIATION`）、`corpId`（unique）、`name`、`secretEnc`（AES-256-GCM 加密）、`privateKeyEnc`、`publicKeyVer`、`seqCursor`（BigInt，独立拉取游标）、`dailySummaryEnabled`、`dailySummaryCron`（默认 `0 18 * * *`）、`dailySummaryRecipientsJson`、`status`（`TESTING` | `ACTIVE` | `DISABLED`）。
   - 支持单主体下挂载多个存档员工号表 `WecomArchiveSeat`（客服一号、二号…），避免单号群数超限。
2. **存量表加 `tenantId` / `tenantCorpId` 强制隔离列**：
   - 给 `WecomArchiveConversation`、`WecomArchiveParticipant`、`WecomExternalContact`、`WecomArchiveMessage`、`WecomArchiveAnalysisVersion` 全部增加 `tenantId`（非空，老数据默认回填瑞鹰公司主体 ID）与复合唯一索引 `@@unique([tenantId, ...])`。
3. **改造 `wecom-archive-sdk.client.ts` 与 `wecom-archive.scheduler.ts`**：
   - 彻底移除单一环境变量 `WECOM_ARCHIVE_CORP_ID` 硬编码，改为轮询所有 `status IN ('TESTING', 'ACTIVE')` 的 `WecomTenant`，各自独立实例化 SDK 客户端、使用各自私钥解密并推进各自 `seqCursor`，互不干扰。

### 2.2 外部「协会运营」双层隔离（安全最高优先级）

- **角色定义**：在 `ry-crm` RBAC 新增角色 `ASSOC_OPS`（外部协会运营，独立账密登录，**不依赖瑞鹰钉钉架构**）。
- **第一层（路由守卫隔离）**：新增 `AssocTenantIsolationGuard` — 若当前登录用户拥有 `ASSOC_OPS` 角色：
  - **仅允许访问白名单前缀**：`/api/v1/auth/*`、`/api/v1/wecom-association/*`；
  - 访问任何 `/api/v1/customers/*`、`/api/v1/opportunities/*`、`/api/v1/wecom-company/*`、`/api/v1/dingtalk-oa*`、`/api/v1/sale-orders/*` 等公司业务接口一律**硬拦截返回 `403 Forbidden`**。
- **第二层（查询层租户锁定）**：所有协会接口的服务层强制注入 `where: { tenant: { tenantType: 'ASSOCIATION' } }`，即使请求参数篡改传入公司 `tenantId` 或公司 `conversationId` 也返回 `404/403`。
- **必写渗透单测**（`__tests__/企微协会外部角色隔离越权防护.spec.ts`）：用 `ASSOC_OPS` JWT 尝试拉取公司客户列表、公司群聊天原文、传参越权读取公司 `conversationId`，全部断言 403/空集。

---

## 3. T19：AI 去噪、甲乙方实体抽取、意向评级与跨群人物画像

### 3.1 新增 Prisma 模型

- **`WecomBusinessSignal`**（群聊结构化商机/供需抽取记录）：
  - `id`、`tenantId`、`conversationId`、`messageDate`、`side`（`BUYER_DEMAND` 甲方采购需求 | `SELLER_QUOTE` 乙方卖方报价）、`intentGrade`（`S` | `A` | `B` | `C`）、`productName`、`modelCode`、`solidContent`（固含）、`quantity`、`specPackaging`、`deliveryTime`、`priceText`、`unitPriceNumeric`（Decimal，供横向比价）、`speakerExternalUserId`、`speakerDisplayName`、`speakerPhoneHint`、`summaryText`、`sourceMessageIds`（JSON 数组，支持一键定位高亮原文）、`crmOpportunityId`（已转商机回填）。
- **`WecomContactProfile`**（同主体内按 `external_userid` 聚合的人物画像）：
  - 复合唯一键 `@@unique([tenantId, externalUserId])`；
  - 聚合字段：昵称、头像、是否已加好友、备注名/企业/手机号（已加好友自动同步，陌生群友留空或存群内自报联系方式）、活跃群列表、近 30/90 天询价品名高频词、历史发单数与意向分布。

### 3.2 碎消息合并与 LLM 抽取契约

- **预处理**：按「同一发言人 + 连续时间间隔 ≤ 180 秒」合并群内碎消息，合并 OCR 解析的图片报价单/文件文本，过滤纯表情/寒暄/群公告/广告。
- **结构化输出 Zod Schema**（强校验防幻觉）：
  - 强制要求模型返回每条记录对应的 `sourceMessageIds`（必须全部真实存在于输入窗口内，借鉴 `ry-crm` 既有证据真实性校验，不合法证据直接丢弃）；
  - **意向分级标准**：
    - `S`：明确品名/型号 + 数量/急单/明确要货；
    - `A`：明确品名/型号询价或明确报出单价；
    - `B`：泛工艺/助剂咨询；
    - `C`：弱相关。

---

## 4. T20：场景一（公司号商机看板）& 场景二（协会号每日两表与比价）

### 4.1 场景一：瑞鹰公司号（一客一群 → CRM 商机看板）

- **群聊与 CRM 客户绑定防串客户门禁**：
  - 复用并增强 `wecom-archive.controller.ts` 既有 `PUT /api/v1/wecom-archive/conversations/:id/match`；
  - 新增群职能标签 `groupCategory: 'TECH_EXCHANGE' | 'PROCUREMENT_RECON'`；
  - 自动匹配规则：**仅当群名称完整包含唯一 CRM 客户全称时自动绑定**；仅含简称（如“福田”命中多条）或未命中时状态置为 `UNBOUND_PENDING_MANUAL`；
  - **强门禁断言**：对 `customerId === null` 的群聊商机调用「一键入 CRM 商机」接口必须拒绝并返回明确错误提示「请先完成群聊与 CRM 客户档案的人工绑定，防止串客户」。
- **商机看板 API（`/api/v1/wecom-company/*`）**：
  - `GET /api/v1/wecom-company/kanban`：按状态列（`PENDING_CONTACT` 待联系 → `QUOTED_OR_SAMPLED` 报价/寄样 → `TRIAL_DYEING` 试缸 → `WON` 签约 / `LOST` 流失）返回卡片（含 S/A 级标识、原文高亮跳转定位、关联客户）；
  - `PATCH /api/v1/wecom-company/signals/:id/stage`：拖拽流转阶段；
  - `POST /api/v1/wecom-company/signals/:id/convert-opportunity`：一键创建 `ry-crm` 正式 `Opportunity` + 写入客户跟进记录（幂等防重）。

### 4.2 场景二：印染协会号（行业大群 → 每日两表导出与横向比价）

- **API（`/api/v1/wecom-association/*`，供管理层与 `ASSOC_OPS` 访问）**：
  - `GET /api/v1/wecom-association/demands`（筛选日期、群、品名/型号、S/A 等级）
  - `GET /api/v1/wecom-association/quotes`（筛选日期、群、品名/型号）
  - `GET /api/v1/wecom-association/price-compare?keyword=YY508&dateFrom=...&dateTo=...`：按同品名/同型号输出**甲方目标价 vs 乙方各报价方单价横向对比表**（含最高/最低/均价及每条原文溯源链接）
  - `GET /api/v1/wecom-association/export/demands.xlsx`：导出 **表 1《每日采购需求汇总表》**（列：日期、来源群、发言人昵称/`external_userid`/备注手机、需求品名、型号、固含/规格、需求数量、目标价/交期、意向等级、原文摘要）
  - `GET /api/v1/wecom-association/export/quotes.xlsx`：导出 **表 2《每日卖方报价汇总表》**（列：日期、来源群、报价方/发言人、甲乙方标识、品名、型号、固含/规格、报价单价、包装/交期说明、原文摘要）

---

## 5. T21：每日定时 AI 总结推送、Agent 追问与双测试号实测

- **每日定时 AI 总结**：
  - 基于 `WecomTenant.dailySummaryCron`（默认每日 `18:00`，后台可按主体分别调整时间与接收人/钉钉/企微群）自动汇总当日有效需求、S/A 急单 Top 列表与主流产品报价波动，写入 `WecomDailySummary` 并经 `dingtalk-messenger` / 企微机器人推送。
- **CRM Agent 自由追问接入**：
  - 在 `ry-crm` 现有 `crm-agent` 工具集中新增受租户权限约束的只读查询工具 `queryWecomBusinessSignals` / `queryWecomContactProfile` / `compareWecomPrices`；
  - **强约束**：管理层可查 `COMPANY + ASSOCIATION`，业务员仅查权限内公司客户群，`ASSOC_OPS` 仅查 `ASSOCIATION`；Prompt 强制要求每条结论附带 `[群名 · 时间 · 发言人]` 原文引用，禁止编造。
- **双测试号上线前置验收**：
  - 先用公司测试号 + 协会测试号配置 `status = 'TESTING'` 跑通完整拉取、去噪、两表导出、每日总结与 Agent 追问，输出实测报告后再切换正式主体 `status = 'ACTIVE'`。
