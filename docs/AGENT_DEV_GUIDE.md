# 瑞鹰数字化升级项目 · Agent Executable 开发总指南（AGENT_DEV_GUIDE）

> **目标读者**：AI Coding Agent（Antigravity / Claude Code / Codex）及研发工程师。  
> **使用方式**：Agent 每次承接一个任务（如 `T04`），必须先读本文的 **红线 + 任务卡**，再读对应的 `docs/agent-dev-spec/M*.md` 模块详细规范，严格按契约编码、自测、跑通本地 CI 并提交。

---

## 一、开发上下文与工作区地图

### 1.1 四仓库协同边界

| 编号 | 仓库名 | 本地路径 | 开发分支 | 负责范围 | 禁止触碰 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **R1** | `ruiying-digital-platform`（本仓） | `/Users/kaiyan001/code/ruiying-digital-platform` | `main`（或子任务特性分支） | `apps/api`、`apps/admin-web`、`apps/portal-web`、`apps/lab-h5`、`packages/shared`、`packages/legacy-bridge` | 严禁写入老 Java 代码或真实密钥 |
| **R2** | `ry-crm` | `/Users/kaiyan001/code/ry-crm` | `feat/digital-upgrade-v1` | M4 客户 360「取样/送样」页签、历史 OA 报告预览、线索转正合并、Web 轨迹接入、M5 企微双号 AI 商机与协会隔离角色 | 严禁建供应商库或将供应商采购数据写入 CRM |
| **R3** | `ruiYing-membership-miniapp` | `/Users/kaiyan001/code/ruiYing-membership-miniapp` | `feat/digital-upgrade-v1` | 仅改造 `pages/sampleApply` 与 `pages/service/check` 对接 R1 新 API + 隐私指引更新 | 严禁破坏原产品展示、电子名片、轨迹、送货反馈；严禁开发商城 |
| **R4** | `ruiYing`（`ruiYing-ai`） | `/Users/kaiyan001/code/ruiYing` | `feat/digital-upgrade-v1` | 增量新增 Web 访客令牌换签、透传 `locale`/产品上下文、Web 渠道 CRM 回调与客服工单衔接 | 严禁重写第二套 AI 问答引擎或破坏小程序 `/api/mp/*` |

> **老 Java 8 后端（`源码20261127`）**：**只读参考，零新代码写入**。任何对老 MySQL 库 `ruiying_tech` 的读写均严格隔离在 `R1/packages/legacy-bridge`。

### 1.2 本地数据库与运行环境约定

- **主库 PostgreSQL**：容器 `local-postgres`，数据库名 `ruiying_platform`，连接串主机**必须用 `localhost:5432`**（本机 IPv4 `127.0.0.1:5432` 为 Homebrew PG，Docker 映射在 `localhost` IPv6）。
- **包管理与运行时**：`Node >= 20`（实测 v22.21.1）+ `pnpm 10.23.0`。
- **本地质量门禁**：每个任务完成后在 R1 必须执行 `pnpm ci:local`（`typecheck` + `build` + `jest` + `prettier --check`）全部通过后再提交。
- **公有仓安全红线**：`kaiyan-tech/ruiying-digital-platform` 为 **GitHub Public 仓库**，严禁提交 `.env`、API Key、数据库密码、真实生产公网 IP、客户隐私数据或 `.sql` 生产转储。

---

## 二、Agent 不可违背的 10 条架构红线（Hard Invariants）

1. **零 Java 8 耦合**：严禁修改老 Java 8 代码；小程序产品三端同步只走 `packages/legacy-bridge` 单向 Outbox。
2. **严守范围边界**：严禁实现「小程序新品商城」「直播同传桌面软件」「AI 验布机硬件看板」「CRM 供应商库」「跨境支付/海外仓」「阿拉伯语 RTL（除非客户书面新增工时）」。
3. **M4 物理脱敏红线**：子流 A（来样检测）推送给化验室 H5 的接口 DTO 必须经过 `projectBlindLabTaskDto()` 白名单投影，**物理裁剪**客户名、联系人、电话、邮箱、地址、参考价与原钉钉业务审批单号；原钉钉业务审批单绝不抄送化验室。
4. **M4 双子流严禁混流**：`INBOUND_TEST`（子流 A）走盲样+化验室；`OUTBOUND_SAMPLE`（子流 B）走样品室寄样，绝不生成盲样码、绝不进化验室。
5. **合格样品严禁上架前台**：M4 化验结论 `PASS` 的内部样品仅归档至 CRM，严禁写入 `Product` 前台发布表。
6. **技术文档严禁 AI 翻译**：`ProductDocument`（检测报告、TDS/白皮书、合规包）严禁触发任何 AI 翻译任务，仅直传原件 PDF 并支持按语种回退。
7. **云课堂防误烧红线**：上传视频后严禁自动触发全语种配音，必须由运营手动勾选 `targetLocales` + 展示 `estimatedCostCny` 并经二次确认记录 `confirmedByUserId` 后才允许入队。
8. **直接复用 `ruiYing-ai`**：严禁在 R1 或海外节点重建第二套 RAG 知识库或对话引擎。
9. **M5 企微双主体与外部协会隔离**：`ry-crm` 中公司号与协会号按 `tenant_corp_id` 强隔离；外部 `ASSOC_OPS` 角色在路由与查询层双层强制过滤，绝不可越权访问瑞鹰公司任何数据；未绑定 CRM 客户的群聊商机禁止自动写入 CRM 正式表。
10. **全链路幂等与可重试**：所有写钉钉 OA、写 CRM、发邮件、写老 MySQL 的动作必须先落本地 `IntegrationOutbox`（携带唯一 `idempotencyKey`），指数退避重试 ≥ 3 次，超限进监控台人工重推。

---

## 三、全量任务拆解表（WBS：`T01` ~ `T24`）

> Agent 按下方依赖顺序逐个领单执行；每张任务卡都明确了目标仓、前置依赖、对应详细规范文档与完成判定标准（DoD）。

| 任务 ID | 所属模块 | 任务名称 | 目标仓 | 前置依赖 | 详细规范 | 完成判定（DoD） |
| :---: | :---: | :--- | :---: | :---: | :--- | :--- |
| **T01** | 基建 | 主仓骨架、Shared 契约、NestJS + Prisma 首次迁移与种子 | R1 | 无 | 已完成 | `b944d4a` 已合入 `main`，`pnpm ci:local` & `/api/v1/health` 200 |
| **T02** | M1 | 后台认证（账密 + 登录锁定 + 审计日志）、钉钉免密登录与 7 角色 RBAC Guard | R1 | T01 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | 7 角色权限单测 + 钉钉免密换签单测 + 离职禁用校验通过 |
| **T03** | M1 | 三端产品中心（助剂 + AI 验布机）、分类、HTML 参数与技术文档原件管理 API | R1 | T02 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | CRUD + 三端渠道开关 + 文档回退/水印接口 + 集成测试通过 |
| **T04** | M1 | `packages/legacy-bridge`：老库 `ruiying_tech`（`rui_*` 表）存量导入 + 单向同步与老 Redis 缓存清理 | R1 | T03 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | 保留 7 字段 `specification`/`fabric_ids`、`status` 反转（0上架/1下架）并 `DEL/UNLINK` 老 Redis 6 组 Key |
| **T05** | M1 | 纺织印染术语词库（导入 75 条中越/中英种子 + Excel 批导入）+ AI 文案/营销图翻译服务 | R1 | T03 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | `qwen-mt-plus/turbo` + `TranslateImage` 适配器 + 锁定字段不覆盖单测 |
| **T06** | M1 | CMS 配置（双端轮播、导航改名/开关、案例、国内新闻资讯、海外收件箱配置）API | R1 | T02 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | 所有前端模块开关与导航名称可动态下发，无硬编码 |
| **T07** | M1 | 云课堂双轨异步译制引擎（≤3分钟短视频走轨道 A `qwen3.8-livetranslate`；>3分钟课程强制走轨道 B `SeedASR/CosyVoice` + FFmpeg 对齐） | R1 | T05 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | 手动勾选确认防误烧 + 元/分钟预估费用 + 双轨时长分流 + 改字幕重配音 + MP4 下载 |
| **T08** | M1 | `apps/admin-web`（Vue 3 + Element Plus）统一管理后台全页面实现 | R1 | T02–T07 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | 7 角色菜单动态渲染、产品双栏译文校对、译图替换、云课堂弹窗确认、监控台可用 |
| **T09** | M2/M3 | 门户访客认证（海外 OAuth 换签/邮箱 + 国内手机号）、短 `scene` 小程序码与 4 类服务单 API | R1 | T05, T06 | [M2-M3 规范](./agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md) | Google/FB OAuth 放海外 Next.js Route Handler 过 GFW 后换签 + 小程序码 `scene` ≤ 32 字符 + 4 类表单译中文与发信 |
| **T10** | M2/M3 | `ruiYing-ai` 增量改造：Web 换签/配额豁免、`templateLang+targetLocale` 多语种、`/api/internal/escalations/*` 与 CRM 回调 | R4 | T09, T13 | [M2-M3 规范](./agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md) | **依赖 T13 先放开 `ry-crm` `.strict()` Schema**；不破坏 `/api/mp/*`；非三语可正常按目标语种作答 |
| **T11** | M2 | `apps/portal-web`（`SITE_MODE=intl`）海外国际站（严格参照 `Demo_V4.html` 视觉 + 海外 OAuth Route Handler + ISR 刷新） | R1 | T06, T09, T10 | [M2-M3 规范](./agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md) | 还原 `docs/references/瑞鹰国际站Demo_V4.html` 商务工业风（严禁带入验布机看板/商城）、海外完成 Google/FB OAuth、详情强登、红字 Request Sample + WhatsApp |
| **T12** | M3 | `apps/portal-web`（`SITE_MODE=cn`）国内中文官网（基本 1:1 复刻 `www.rhyln.com` 视觉 + 中企动力旧文章全量迁移） | R1 | T06, T09, T10 | [M2-M3 规范](./agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md) | 视觉与板块基本 1:1 复刻原国内官网 `www.rhyln.com`、基础图文开放利好百度 SEO、下载/咨询手机号登录、红字弹短 `scene` 小程序码、旧图 100% 转 OSS + 301 |
| **T13** | M2/M3 | `ry-crm` 扩展 Web 访客轨迹与线索接入 + 扩展 `aiCustomerServiceConversationCallbackSchema` 支持 Web 邮箱回调 | R2 | T09 | [M2-M3 规范](./agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md) | `POST /api/v1/integrations/portal/events/batch` 幂等落库 + 先放行 `channel?/visitorEmail?/zhSummary?` 防打挂小程序回调 |
| **T14** | M4 | `apps/api` 小程序换签（`wxCode+legacyToken`）、OSS 预签名上传、M4 双子流状态机、钉钉 OA 与盲样 PDF 标签 | R1 | T02, T09 | [M4 规范](./agent-dev-spec/M4-送样检测闭环与化验盲样开发规范.md) | 新建/验证标准化 OA 模板 + `DailySequence` 防撞号 + `projectBlindLabTaskDto` 脱敏测试 + 化验统计 |
| **T15** | M4 | `apps/lab-h5` 钉钉内嵌化验室盲样 H5 工作台（任务列表、PDF 标签打印、4 参数录入、预签名报告上传） | R1 | T14 | [M4 规范](./agent-dev-spec/M4-送样检测闭环与化验盲样开发规范.md) | 钉钉免密进入、前端零敏感字段渲染、PDF 标签打印与 4 参数校验通过 |
| **T16** | M4 | `ruiYing-membership-miniapp` 小程序送样/检测双入口改造（`wxCode+legacyToken` 换签 + 短 `scene` 扫码落地页） | R3 | T14 | [M4 规范](./agent-dev-spec/M4-送样检测闭环与化验盲样开发规范.md) | 解析 `decodeURIComponent(scene)` 调 R1 产品预填、对齐新字段、直传 OSS、旧功能回归无损 |
| **T17** | M4 | `ry-crm` 客户 360/线索抽屉「取样/送样」页签 + 新建线索转正接口 + 历史 OA 报告预览与 3–5 年回填 | R2 | T14 | [M4 规范](./agent-dev-spec/M4-送样检测闭环与化验盲样开发规范.md) | 新建 `convert-customer` 原子更新 `MiniProgramVisitor.customerId`、按客户权限代理预览 `rawPayload` 附件 |
| **T18** | M5 | `ry-crm` `wecom-archive` 多主体（含双密钥/多版本私钥/`allSettled`）升级 + `Employee.isExternal` 外部 `ASSOC_OPS` 隔离 | R2 | 无（可与 M1 并行） | [M5 规范](./agent-dev-spec/M5-企微双号AI商机CRM二开规范.md) | 复合唯一键 + 公司下游 `ai-analysis` 限定 `COMPANY` + 封死 `/oauth`&`/mcp` + 注册 `PERMISSION_REGISTRY` |
| **T19** | M5 | `ry-crm` 企微群聊 AI 去噪评级（S/A/B/C）、甲乙方抽取、原文高亮溯源与 `external_userid` 跨群画像 | R2 | T18 | [M5 规范](./agent-dev-spec/M5-企微双号AI商机CRM二开规范.md) | 碎消息合并 + 严格区分买方/卖方 + 人物画像聚合 + 单元测试覆盖 |
| **T20** | M5 | `ry-crm` 公司号群绑定门禁（保留既有枚举）+ 复用 `OpportunitiesService` 入 CRM；协会号两表 Excel 与比价 | R2 | T19 | [M5 规范](./agent-dev-spec/M5-企微双号AI商机CRM二开规范.md) | 仅客户全称自动匹配（去 `shortName` 回退）、未绑定禁止入 CRM、两表导出与比价准确 |
| **T21** | M5 | `ry-crm` 企微每日定时 AI 总结推送 + `StructuredAiModule` 双租户自然语言追问端点 + 双测试号实测 | R2 | T20 | [M5 规范](./agent-dev-spec/M5-企微双号AI商机CRM二开规范.md) | `/wecom-company/ask` 与 `/wecom-association/ask` 严格租户隔离带原文引用（不走共用 KY Agent 防串记忆） |
| **T22** | M6 | 联调测试脚本、跨系统 Outbox 重试监控台与全链路 E2E 冒烟套件 | R1–R4 | T08, T11–T17, T21 | [M6 规范](./agent-dev-spec/M6-双节点部署与联调验收规范.md) | 覆盖海外获客、国内获客、子流 A/B 送样、企微双号 5 条核心 E2E 链路 |
| **T23** | M6 | 双节点部署配置（国内 ECS + OSS/CDN + 海外 Nginx 同域反代 `/api/v1/portal/*` & `/api/ai-proxy/*` + ISR 刷新） | R1–R4 | T22 | [M6 规范](./agent-dev-spec/M6-双节点部署与联调验收规范.md) | 首屏 ≤ 3s、接口 P95 ≤ 800ms、国内 ECS 内存安全、老 `rui-admin` 可平滑下线 |
| **T24** | M6 | 6 套分角色操作手册与最终交付验收包 | R1 | T23 | [M6 规范](./agent-dev-spec/M6-双节点部署与联调验收规范.md) | IT/品宣/业务/化验室/客服/协会运营 6 份手册归档验收 |

---

## 四、Agent 单任务标准执行协议（Execution Loop）

Agent 每次领取一个任务 ID（例如 `T02`），按以下 6 步闭环执行，不得跳步：

1. **读规范与查现状**：打开对应的 `docs/agent-dev-spec/M*.md` 及相关已有代码，确认 Prisma Schema 与 `@ruiying/shared` 类型是否需要增量更新。
2. **先契约后实现**：先在 `packages/shared` 定义 DTO/Zod Schema/常量并运行 `pnpm --filter @ruiying/shared build`，再写后端 Service/Controller 或前端页面。
3. **写防回归与安全单测**：每个涉及权限、脱敏、状态机、幂等或数据隔离的任务，**必须同步编写对抗性单元测试**（例如越权访问、非法状态跳转、敏感字段泄露断言、重复幂等键测试）。
4. **运行本地质量门禁**：
   - R1 执行：`pnpm ci:local`
   - R2（`ry-crm`）执行：`pnpm quality:static` + 对应模块 `jest`
   - R4（`ruiYing`）执行：`pnpm ci:local`
5. **实测接口/页面冒烟**：启动本地服务，用 `curl`/测试脚本验证新增端点真实 HTTP 状态码与数据库落库结果。
6. **规范提交并回报**：按 Conventional Commits 提交（如 `feat(m1): 实现钉钉免密登录与7角色RBAC权限守卫`），汇报 commit hash、变更文件清单、测试结果与未决依赖。

---

## 五、模块详细开发规范索引

- [M1 · 统一 Web 管理后台与多语种 AI 引擎开发规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md)
- [M2 & M3 · 海外国际站与国内中文官网开发规范](./agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md)
- [M4 · 送样检测双子流闭环与化验盲样开发规范](./agent-dev-spec/M4-送样检测闭环与化验盲样开发规范.md)
- [M5 · 企微双号 AI 商机 CRM 二开规范](./agent-dev-spec/M5-企微双号AI商机CRM二开规范.md)
- [M6 · 双节点部署、联调与上线验收规范](./agent-dev-spec/M6-双节点部署与联调验收规范.md)
