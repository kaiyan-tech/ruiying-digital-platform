# M1 · 统一 Web 管理后台与多语种 AI 引擎开发规范（`T02` ~ `T08`）

> **目标仓**：`ruiying-digital-platform`（`apps/api`、`apps/admin-web`、`packages/shared`、`packages/legacy-bridge`）  
> **技术栈**：NestJS 10 + Prisma 5 + PostgreSQL + BullMQ/Redis（异步队列）+ Vue 3 + Element Plus + Pinia  
> **前置模型**：已在 `apps/api/prisma/schema.prisma` 定义 `AdminUser`、`Role`、`Permission`、`ProductCategory`、`Product`、`ProductDocument`、`SiteLanguage`、`TerminologyEntry`、`I18nTranslation`、`SiteBanner`、`SiteNavigation`、`NewsArticle`、`CaseStudy`、`AcademyVideo`、`AcademyDubbingJob`、`IntegrationOutbox`。

---

## 1. `apps/api` 模块目录结构规范

```text
apps/api/src/
├── common/
│   ├── auth/          # JwtAuthGuard, RolesGuard, PermissionsGuard, @CurrentUser(), @RequirePermissions()
│   ├── crypto/        # AES-256-GCM 密钥加解密（与 ruiYing-ai 一致格式 iv:authTag:ciphertext）
│   ├── dto/           # 通用分页 PaginationQueryDto, ApiResponse<T>
│   ├── filters/       # GlobalExceptionFilter（统一错误码，屏蔽内部堆栈）
│   └── pipes/         # ZodValidationPipe
├── modules/
│   ├── health/        # 已实现
│   ├── auth/          # T02: 账密登录、失败锁定、钉钉免密/扫码登录、钉钉组织同步、审计日志
│   ├── rbac/          # T02: 7 角色管理、权限点分配、后台用户管理
│   ├── catalog/       # T03: 产品分类、产品 CRUD（助剂+AI验布机）、三端开关、原件 PDF 文档管理
│   ├── i18n-ai/       # T05: 多语种启停、术语词库 CRUD/Excel 批导、文案/HTML 翻译、常规营销图译图
│   ├── cms/           # T06: 轮播图、导航栏/模块开关、新闻资讯、合作案例、邮件/系统参数配置
│   ├── academy/       # T07: 云课堂中文母版上传、手动选语种费用预估、双轨异步配音与成品下载
│   ├── samples/       # T14: M4 送样/检测闭环与化验统计（见 M4 规范）
│   ├── portal/        # T09: M2/M3 前台公开查询、访客认证、4 类服务单（见 M2-M3 规范）
│   ├── cs-workbench/  # M1-08: 代理/聚合 ruiYing-ai 转人工工单 + 中外实时辅助翻译回复
│   └── outbox/        # 通用跨系统幂等 Outbox 调度器 + 监控台查询与人工重推 API
```

---

## 2. T02：账号体系、钉钉免密登录与 7 角色 RBAC

### 2.1 API 契约

| 方法 | 路径 | 权限 | 说明与核心逻辑 |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/auth/login` | Public | 账密登录：校验密码复杂度策略；连续失败 ≥ 5 次锁定 `lockedUntil = now + 15min`；写 `AdminAuditLog` |
| `POST` | `/api/v1/admin/auth/dingtalk/sso` | Public | 钉钉 PC 工作台免密 / 扫码回调：接收 `authCode` → 换取钉钉 `unionId`/`userId` → 匹配 `AdminUser`（`status === ACTIVE`）签发 JWT |
| `POST` | `/api/v1/admin/auth/dingtalk/sync-org` | `SUPER_ADMIN` | 手动/定时同步瑞鹰钉钉通讯录，**钉钉离职人员自动置 `status = DISABLED`** 并撤销活跃会话 |
| `GET` | `/api/v1/admin/auth/me` | Auth | 返回当前用户信息、角色数组、扁平化 `permissions[]` 与前端菜单树 |
| `GET/POST/PATCH` | `/api/v1/admin/users` | `SUPER_ADMIN` | 管理员账号 CRUD、角色绑定、启停与重置密码 |
| `GET/PATCH` | `/api/v1/admin/roles` | `SUPER_ADMIN` | 7 类系统角色权限微调（禁止删除 `isSystem = true` 的标准角色） |
| `GET` | `/api/v1/admin/audit-logs` | `SUPER_ADMIN` | 操作审计日志分页检索（按操作人、模块、时间区间） |

### 2.2 权限点命名规范（`module:action`）

- `catalog:read|write|publish` · `i18n:read|write|translate` · `cms:read|write` · `academy:read|write|dubbing` · `samples:read|config|stats|retry` · `lab:read|write` · `cs:read|reply` · `system:config|users|roles|audit`
- **硬断言测试**：
  - `MARKETING_OPS` 调用 `/api/v1/admin/system/*` 或 `/api/v1/admin/samples/config` 必须返回 `403`；
  - `LAB_TECH` 调用任何非盲样接口（如业务订单完整客户明细）必须返回 `403`；
  - 钉钉同步离职后原有效 JWT 再次请求必须被拦截返回 `401`。

---

## 3. T03 & T04：三端产品中心 + `packages/legacy-bridge` 老库单向同步

### 3.1 产品与原件技术文档 API（`apps/api`）

| 方法 | 路径 | 说明 |
| :---: | :--- | :--- |
| `GET/POST/PATCH/DELETE` | `/api/v1/admin/categories` | 分类树（支持 `kind = AUXILIARY | EQUIPMENT`） |
| `GET/POST/PATCH/DELETE` | `/api/v1/admin/products` | 中文主数据 CRUD；`specsHtmlZh` 强制经 `DOMPurify` 白名单清洗（仅保留 `table/thead/tbody/tr/th/td/p/ul/li/strong/br`） |
| `POST` | `/api/v1/admin/products/:id/publish` | Body: `{ publishCnWeb, publishIntlWeb, publishMiniapp, triggerRetranslate?: boolean }`；① 事务更新发布开关；② 若 `publishMiniapp` 变化或为 `true`，同事务写一条 `IntegrationOutbox(targetSystem="LEGACY_MYSQL", eventType="PRODUCT_UPSERT")`；③ 若 `publishIntlWeb && triggerRetranslate`，入队异步翻译 |
| `GET/POST/DELETE` | `/api/v1/admin/products/:id/documents` | 技术文档原件管理（`TEST_REPORT | TDS_WHITEPAPER | COMPLIANCE_PACK`）；**严格禁止触发任何 AI 翻译任务**；支持配置 `locale`、`isFallback`、`requireLogin`、`allowDownload`、`applyWatermark` |
| `GET` | `/api/v1/portal/products/:id/documents/:docId/access` | 前台预览/下载鉴权接口：校验站点登录态，若 `applyWatermark = true`，动态叠加访客邮箱/手机号水印（`pdf-lib`）后返回短期签名流 |

### 3.2 `packages/legacy-bridge` 隔离桥接层详细规格（已对照老 Java 源码核实 4 个硬约束）

- **依赖**：仅本包安装 `mysql2` 与 `ioredis`（`apps/api` 其他模块禁止直接操作老 MySQL / 老 Redis）。
- **老库真实表名与字段约束（严禁踩坑）**：
  1. **真实表名带 `rui_` 前缀**：`rui_product`、`rui_product_category`、`rui_successful_case`、`rui_video`；
  2. **老库上下架语义反转 & 逻辑删除**：`rui_product.status` 为 **`0 = 上架 / 1 = 下架`**（映射必须写 `publishMiniapp ? 0 : 1`），新增行必须写 `del_flag = 0`；
  3. **7 字段 JSON 规格与多分类/面料数组保护**：老小程序产品详情页直接反序列化 `rui_product.specification`（Fastjson2 7 字段 JSON：`ingredient / appearance / ph / ionicity / solubleness / storage / rosh`，**绝不可写入 HTML 字符串，否则老 Java 直接 500**），且 `category_ids` / `fabric_ids` 为 MySQL JSON 数组。R1 `Product` 通过 `legacySyncMetaJson` 完整保存该 7 字段结构化规格、多分类 ID 与 `fabric_ids`（后台产品表单提供 7 项结构化输入并自动生成 `specsHtmlZh`）；`legacy-bridge` 写回存量行时仅白名单 UPDATE 变动字段，不覆写未维护的 `fabric_ids`；
  4. **老 Java 24 小时 Redis 强缓存清理（关键）**：老后台 `ProductCacheManages` 缓存产品/分类 1 天，只写 MySQL 小程序 24 小时内不生效！每次写回 `rui_product` / `rui_product_category` 成功后，必须连老库同实例 Redis（匹配老配置 `cacheName` 前缀），对 `product-id:{id}`、`product-list-v2`、`product-recommend-list`、`product-category-v2` 等 6 组 Key 执行 `DEL/UNLINK`。
- **存量导入边界（`import-legacy-catalog.ts`）**：
  - 对 `rui_product.model` 为空或重复的存量数据，按确定性兜底码 `LEGACY-${id}` 写入 `Product.modelCode` 并输出待核对清单（防 Prisma P2002 中断）；
  - `rui_video` 支持 `video_url` 为空（视频号跳转型 `type=0` 同步导入 `wechatFinderUserName = video_no_id` + `wechatFeedId = feed_id`）；
  - `rui_successful_case` 导入 `CaseStudy` 时 `brandName` 可为空，默认 `isPublicAuthorized = false` 防止未经授权的外显。
- **严格禁止**：绝不向 `ruiying_tech` 写入多语种翻译、新闻资讯、海外用户、M4 送样/盲样/化验数据。

---

## 4. T05：印染术语词库与 AI 文案/营销图翻译引擎

### 4.1 术语词库冷启动与 API

- **冷启动导入脚本**：编写 `apps/api/prisma/seed-terminology.ts`，解析本机已有资产（或打包进 `docs/gate0/seed-data/` 的脱敏词表）`ry-live-translate/config/glossary.json`（75 条中越）与 `glossary_en.json`（75 条中英），合并写入 `TerminologyEntry`。
- **API**：
  - `GET/POST/PATCH/DELETE /api/v1/admin/terminology`
  - `POST /api/v1/admin/terminology/import`（Excel `.xlsx` 批量导入，支持按 `termZh` 幂等覆盖/增量）
  - `GET /api/v1/admin/terminology/export`（导出 `.xlsx`）

### 4.2 多语种文案翻译服务（`AiTranslationService`）

- **Provider 抽象**：`apps/api/src/modules/i18n-ai/providers/`
  - `dashscope-mt.provider.ts`：主通道，调用阿里云百炼 **`qwen-mt-plus`**（产品/HTML/栏目批量翻译）与 **`qwen-mt-turbo`**（表单转中文/客服双向实时翻译），通过 API `translation_options.terms` 注入命中的印染术语词条。
  - `ark-llm.provider.ts`：备选通道，调用火山方舟 **`doubao-seed-2.0-pro`** / **`doubao-seed-2.0-lite`**（System Prompt 强制注入术语表 + 保留所有 HTML 标签属性仅译文本节点）。
- **人工锁定保护逻辑（必测）**：
  - 批量重译某产品时，查询 `I18nTranslation(entityType, entityId, locale)`：若 `isLocked === true`，**必须跳过覆盖**并在任务结果中标记 `SKIPPED_LOCKED`。
  - 后台接口：`PATCH /api/v1/admin/translations/:id`（运营手动编辑译文，支持置 `isLocked = true` 与 `status = REVIEWED`）。

### 4.3 常规营销图 AI 翻译与人工替换闭环

- `POST /api/v1/admin/translations/image`：
  - Body: `{ entityType, entityId, sourceImageUrl, targetLocales: string[] }`
  - 调用 **阿里云机器翻译 `TranslateImage`（电商图模式 `Scene=general/ecommerce`）** 生成译图初稿，下载后转存至我方 OSS（不直接外链临时 URL），写入 `I18nTranslation.translatedMediaJson`：
    ```json
    {
      "sourceUrl": "https://cdn.rhyln.com/prod/a_zh.jpg",
      "aiDraftUrl": "https://cdn.rhyln.com/i18n/en/a_draft.jpg",
      "manualOverrideUrl": null,
      "activeUrl": "https://cdn.rhyln.com/i18n/en/a_draft.jpg"
    }
    ```
- `PUT /api/v1/admin/translations/:id/image-override`：运营手工上传成品图覆盖，更新 `manualOverrideUrl` 与 `activeUrl`，前台永远优先读取 `activeUrl`。

---

## 5. T07：云课堂双轨异步译制流水线（防误烧 + 原声克隆/降级 + 成品下载）

### 5.1 强制防误烧两步确认接口

1. **上传母版**：`POST /api/v1/admin/academy/videos`（传中文 MP4 至 OSS，自动用 `ffprobe` 读取 `durationSeconds`；**绝对不自动创建任何 `AcademyDubbingJob`**）。
2. **费用预估**：`POST /api/v1/admin/academy/videos/:id/dubbing/estimate`
   - Body: `{ targetLocales: string[], track?: "AUTO" | "TRACK_A_LIVETRANSLATE" | "TRACK_B_OFFLINE_PIPELINE" }`
   - **自动时长与语种分流规则（核心避坑）**：
     - 轨道 A（`qwen3.8-livetranslate-flash-realtime`）强制 1x 实时推流且无原时间戳对齐，**仅适用于 `durationSeconds <= 180`（≤ 3 分钟短视频）且目标语种在 `TRACK_A_SUPPORTED_LOCALES`（`en/vi/id/th`）内**；
     - **所有 `durationSeconds > 180` 的云课堂课程视频**及轨道 A 未覆盖语种，一律路由至**轨道 B 离线精细管线**（同时避免 BullMQ 长锁超时与长视频音画漂移）；
   - 按 `SystemConfig` 中可配置的轨道 A/B「元/分钟」系数结合视频时长计算预估费用区间，并返回每个语种的音色模式（`VOICE_CLONE` / `STANDARD_FALLBACK` + 明示原因）。
3. **二次确认提交**：`POST /api/v1/admin/academy/videos/:id/dubbing/submit`
   - Body: `{ targetLocales: string[], confirmedEstimateToken: string, trackOverrides?: Record<string, string> }`
   - 必须校验 `targetLocales.length >= 1` 与 `confirmedEstimateToken` 有效，写入 `confirmedByUserId = currentUser.id` 与确定后的 `track`，逐语种创建 `AcademyDubbingJob(status="QUEUED")` 入 BullMQ 队列。

### 5.2 双轨异步 Worker 执行流程

- **轨道 A（仅限 ≤ 3 分钟短视频，快速原声复刻出片）**：
  1. FFmpeg 抽取音频为 `16kHz 16-bit mono PCM`，按 1x 实时流推给阿里云百炼 **`qwen3.8-livetranslate-flash-realtime`**（Worker 任务需设置 `lockDuration >= 300_000` 并开启心跳续期防重入重复烧费）；
  2. 开启 `speaker_detection` + `enable_voice_clone: true` + `corpus.phrases` 注入印染术语库；
  3. 收集 24kHz 外语 PCM 与分句译文，落盘 `subtitleSegmentsJson` 与 `.vtt`，FFmpeg 合成成品 MP4 上传 OSS/VOD 并记录真实 Token。
- **轨道 B（> 3 分钟长视频主路径 & 人工改字幕重配音 & 小语种降级）**：
  1. 首次运行：调用 **`volc-seed-asr`** 提取带词级时间戳中文字幕 → **`qwen-mt-plus`**（注入术语库）译为目标语种分段数组并持久化至 `AcademyDubbingJob.subtitleSegmentsJson`；
  2. 人工微调后重跑（`POST /api/v1/admin/academy/dubbing-jobs/:jobId/re-synthesize`）：直接读取运营修改后的 `subtitleSegmentsJson`，跳过 ASR 与翻译仅重跑 TTS + FFmpeg 封装；
  3. 逐句调用 TTS：支持原声克隆语种走百炼 **`cosyvoice-v2`**（使用讲师声音样本）；小语种自动降级为该语种标准高质量神经音色（阿里云 / Azure Neural TTS）；
  4. **长视频音画防错位封装**：计算每句外语音频时长 vs 原中文时间槽，自动裁剪句内多余静音并对超出时间槽的句子应用 FFmpeg `atempo` 温和语速压缩（**硬上限 `1.25x`**），合成对齐音轨 + VTT 外挂字幕 + 成品 MP4 上传 OSS/VOD。
- **成品下载与手工覆盖**：
  - `GET /api/v1/admin/academy/dubbing-jobs/:jobId/download`（返回带 `Content-Disposition: attachment` 的成品 MP4 签名下载链接供分发 TikTok/YouTube）；
  - `PUT /api/v1/admin/academy/videos/:id/manual-locale-video`（运营手工上传已制作好的外语 MP4 直接覆盖指定语种版本，`isManualOverride = true`）。

---

## 6. T08：`apps/admin-web`（Vue 3 + Element Plus）页面清单

- **技术栈**：Vue 3 + TypeScript + Vite + Element Plus + Pinia + Vue Router（与 `ruiYing/apps/admin-web` 完全同构，打包产物纯静态托管至阿里云 OSS + CDN）。
- **必建路由与页面**：
  1. `/login`：账密登录 + 钉钉扫码登录 + 钉钉工作台免密自动跳转页
  2. `/catalog/products` & `/catalog/products/:id`：产品列表（三端发布状态标签、快速开关）、产品编辑（HTML 表格编辑器、技术文档原件管理、**双栏多语种译文校对 + 锁定按钮**、**AI 译图预览与手工替换**）
  3. `/catalog/categories`：助剂 & 设备分类树
  4. `/i18n/languages` & `/i18n/terminology`：语种启停管理（标注 RTL/原声克隆支持度）、印染术语词库表格 + Excel 导入导出
  5. `/cms/banners` · `/cms/navigation` · `/cms/news` · `/cms/cases`：双端轮播图（PC/H5 分传）、导航改名与模块开关、国内新闻资讯富文本、授权合作品牌案例
  6. `/academy/videos`：中文视频上传、**手动勾选语种 + 预估费用二次确认弹窗**、任务进度列表、字幕微调编辑器、成品 MP4 一键下载、手工上传外语覆盖
  7. `/samples/monitor` · `/samples/lab-stats` · `/samples/config`：M4 送样单监控与同步失败一键重试台、盲样编码规则/4 项参数模板配置、化验室工作量量化统计图表 + Excel 导出
  8. `/cs/workbench`：在线客服转人工工作台（左侧会话列表、中间聊天区带中文→外文实时辅助翻译发送、右侧访客当前浏览产品/国家/来源/历史轨迹）
  9. `/system/users` · `/system/roles` · `/system/settings` · `/system/audit-logs`：账号权限、海外收件箱/发信域名/WhatsApp 号配置、CRM 线索同步日志、审计日志
