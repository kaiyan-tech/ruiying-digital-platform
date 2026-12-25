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

## 2. T18：双企微主体（`tenant_corp_id`）隔离升级与外部协会角色（已对照 `ry-crm` 真实源码排雷）

### 2.1 Prisma 模型增量改造（`apps/server/prisma/schema.prisma`）

1. **新增 `WecomTenant` 表（双密钥 + 多版本私钥 + 独立游标）**：
   - 字段：`id`、`tenantType`（`COMPANY` | `ASSOCIATION`）、`corpId`（unique）、`name`、`archiveSecretEnc`（会话存档 Secret，AES-256-GCM）、**`customerContactSecretEnc`**（客户联系 Secret，可空——企微两套权限分离，不可混用）、**`privateKeysJsonEnc`**（多版本私钥 Map `Record<version, base64Pem>`，支持公钥轮换解密历史消息）、`seqCursor`（BigInt，独立拉取游标）、`dailySummaryEnabled`、`dailySummaryCron`（默认 `0 18 * * *`）、`dailySummaryRecipientsJson`、`status`（`TESTING` | `ACTIVE` | `DISABLED`）。
   - 支持单主体下挂载多个存档员工号表 `WecomArchiveSeat`（客服一号、二号…），避免单号群数超限。
2. **存量表全量补 `tenantId` 并改复合唯一键（防两主体 `seq=0` 撞主键）**：
   - 给 `WecomArchiveConversation`、`WecomArchiveParticipant`、`WecomExternalContact`、`WecomArchiveMessage`、`WecomArchiveAnalysisVersion` 及 **`WecomArchiveSyncRun`** 全部增加 `tenantId`（老数据默认回填瑞鹰公司主体 ID）；
   - 将原单列全局 `@unique` 改为复合唯一键：`WecomArchiveMessage` → `@@unique([tenantId, sequence])` & `@@unique([tenantId, msgId])`；`WecomArchiveConversation` → `@@unique([tenantId, roomId])` & `@@unique([tenantId, directKey])`；同步更新 `wecom-archive-ingestion.ts` 查重条件携带 `tenantId`。
3. **改造 SDK、客户联系客户端、进程锁与下游公司隔离**：
   - `wecom-archive.service.ts`：移除全局单锁 `processRunning` 与单 `SyncState`，改为按 `tenantId` 独立加锁并读 `WecomTenant.seqCursor`；自动客户匹配仅对 `tenantType === 'COMPANY'` 执行；
   - `wecom-customer-contact.client.ts`：改为接收 `tenant` 参数、按 `Map<corpId, tokenCache>` 隔离 token；**`refreshGroupMetadataInternal` 中拉群成员详情改用 `Promise.allSettled`**（单个未加好友陌生群友报错跳过详情、保留群名与成员基础信息，防止协会大群全军覆没）；
   - **下游存量公司模块强隔离**：在既有 `WecomArchiveController`、`ai-analysis-nightly-planner.service.ts`、`ai-analysis-facts.service.ts`、`ai-analysis-invalidation`、`kingdee-company-context.service.ts` 的企微查询中统一补 `tenant: { tenantType: 'COMPANY' }`，严防协会大群消息进入公司夜间分析烧 Token 或污染公司追尾水位证明。

### 2.2 外部「协会运营」双层隔离（对齐 `ry-crm` 真实 `Employee` + `OAuth/MCP` + `PERMISSION_REGISTRY`）

- **账号落表**：`ry-crm` 已无 `User` 表，登录/JWT/Role 全挂在 `Employee` 表。在 `Employee` 新增 `isExternal Boolean @default(false)`；协会外部运营账号设 `isExternal = true`、`dingtalkUserId = null`（不会被钉钉通讯录同步停用），同时在 `auth.service.ts` 的 `dingtalkLogin` 及公司员工/负责人下拉查询中过滤 `isExternal: false`。
- **权限注册（防 403）**：所有新增企微公司/协会权限键必须同步登记到 `packages/shared/src/constants/permission-registry.ts`。
- **第一层（路由守卫 + 封死 `/oauth` & `/mcp` 逃逸口）**：
  - 将 `AssocTenantIsolationGuard` 注册为全局 `APP_GUARD`（紧跟 `JwtAuthGuard`），对拥有 `ASSOC_OPS` 角色的用户仅放行 `/api/v1/auth/*` 与 `/api/v1/wecom-association/*`，访问任何公司业务路由一律返回 `403 Forbidden`；
  - 在 `OAuthConsentService` 与 `OAuthAuthGuard` 中显式拒绝 `ASSOC_OPS` 角色，一刀切封死 `/oauth/*` 与 `/mcp` 非 `/api/v1` 路由逃逸口。
- **第二层（查询层租户锁定）**：所有 `/api/v1/wecom-association/*` 服务查询强制注入 `where: { tenant: { tenantType: 'ASSOCIATION' } }`，即使篡改入参传入公司 `tenantId`/`conversationId` 也返回 404/403。
- **必写渗透单测**（`__tests__/企微协会外部角色隔离越权防护.spec.ts`）：用 `ASSOC_OPS` JWT 尝试访问公司客户列表、公司群原文、`/oauth`、`/mcp` 与越权 `conversationId`，全部断言 403/空集。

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

- **群聊与 CRM 客户绑定防串客户门禁（兼容存量 24 个单测）**：
  - 复用并增强 `wecom-archive.controller.ts` 既有 `PUT /api/v1/wecom-archive/conversations/:id/match`；
  - **保留既有 `WECOM_ARCHIVE_MATCH_STATUS` 枚举（`UNMATCHED | MATCHED | AMBIGUOUS`）**，不改枚举字面量以防打挂既有单测与前端；仅在 `findCustomerCandidate` 中**去掉 `Customer.shortName` 简称回退**（仅当群名称完整包含唯一客户全称时自动 `MATCHED`，否则保持 `UNMATCHED/AMBIGUOUS` 且 `customerId = null`），并按需增加 `groupCategory: 'TECH_EXCHANGE' | 'PROCUREMENT_RECON'`；
  - **强门禁断言**：对 `customerId === null` 的群聊商机调用「一键入 CRM 商机」接口必须拒绝并返回明确错误提示「请先完成群聊与 CRM 客户档案的人工绑定，防止串客户」。
- **商机看板 API（`/api/v1/wecom-company/*`）**：
  - `GET /api/v1/wecom-company/kanban`：按状态列（`PENDING_CONTACT` 待联系 → `QUOTED_OR_SAMPLED` 报价/寄样 → `TRIAL_DYEING` 试缸 → `WON` 签约 / `LOST` 流失）返回卡片（含 S/A 级标识、原文高亮跳转定位、关联客户）；
  - `PATCH /api/v1/wecom-company/signals/:id/stage`：拖拽流转阶段；
  - `POST /api/v1/wecom-company/signals/:id/convert-opportunity`：**直接复用既有 `OpportunitiesService.create` + `KeepRecordsService.create`**（自动生成必填唯一 `serialNumber` 并触发既有业务联动），在 `WecomBusinessSignal.crmOpportunityId` 上做条件幂等防重。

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
- **AI Agent 自然语言自由追问（独立双租户端点，复用 `StructuredAiModule`）**：
  - 因 `ry-crm` 主 `crm-agent` 实际走外部 KY Agent 平台且多用户共享平台记忆，**严禁将外部 `ASSOC_OPS` 接入主 `crm-agent`**；
  - 直接在 `wecom-archive` 模块内新增两个受租户与权限强约束的追问接口（复用已引入的 `StructuredAiModule`，零外部 Skill 改造、零跨租户记忆泄露）：
    - `POST /api/v1/wecom-company/ask`（公司管理层与权限内业务员使用，仅检索 `COMPANY` 租户 + 员工数据范围的 `WecomBusinessSignal`、`WecomContactProfile` 与群聊原文）；
    - `POST /api/v1/wecom-association/ask`（管理层与 `ASSOC_OPS` 使用，严格锁定 `ASSOCIATION` 租户）；
  - 服务端按问题意图检索结构化信号与原文消息拼装受控上下文，Prompt 强制要求每条结论附带 `[群名 · 时间 · 发言人]` 原文引用，禁止编造。
- **双测试号上线前置验收**：
  - 先用公司测试号 + 协会测试号配置 `status = 'TESTING'` 跑通完整拉取、去噪、两表导出、每日总结与 Agent 追问，输出实测报告后再切换正式主体 `status = 'ACTIVE'`。
