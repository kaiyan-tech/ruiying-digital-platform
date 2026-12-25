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
| **T04** | M1 | `packages/legacy-bridge`：老库 `ruiying_tech` 存量导入 + 勾选小程序单向 Outbox 同步 | R1 | T03 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | 本地测试 MySQL 导入 391 产品幂等无重复；修改产品可单向写回 |
| **T05** | M1 | 纺织印染术语词库（导入 75 条中越/中英种子 + Excel 批导入）+ AI 文案/营销图翻译服务 | R1 | T03 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | `qwen-mt-plus/turbo` + `TranslateImage` 适配器 + 锁定字段不覆盖单测 |
| **T06** | M1 | CMS 配置（双端轮播、导航改名/开关、案例、国内新闻资讯、海外收件箱配置）API | R1 | T02 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | 所有前端模块开关与导航名称可动态下发，无硬编码 |
| **T07** | M1 | 云课堂双轨异步译制引擎（轨道 A `qwen3.8-livetranslate` + 轨道 B `SeedASR/CosyVoice`/小语种降级 + FFmpeg） | R1 | T05 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | 手动勾选确认防误烧校验 + 费用预估接口 + 双轨状态机与 MP4 下载 |
| **T08** | M1 | `apps/admin-web`（Vue 3 + Element Plus）统一管理后台全页面实现 | R1 | T02–T07 | [M1 规范](./agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md) | 7 角色菜单动态渲染、产品双栏译文校对、译图替换、云课堂弹窗确认、监控台可用 |
| **T09** | M2/M3 | 门户访客认证（海外 Google/FB/邮箱 + 国内手机号短信验证码）与 4 类服务单 API | R1 | T05, T06 | [M2-M3 规范](./agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md) | OAuth + 邮箱/短信频控 + 4 类表单自动译中文 + SPF/DKIM 发信 Outbox |
| **T10** | M2/M3 | `ruiYing-ai` 增量改造：Web 访客换签、`locale`/产品上下文透传、Web 客服工单与 CRM 回调扩展 | R4 | T09 | [M2-M3 规范](./agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md) | 不破坏 `/api/mp/*`；`POST /api/web/auth/exchange` + SSE 流式多语种回答通过 |
| **T11** | M2 | `apps/portal-web`（`SITE_MODE=intl`）海外多语种国际站全页面开发 | R1 | T06, T09, T10 | [M2-M3 规范](./agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md) | 响应式 PC/H5、多语种路由/UTM、GDPR、详情强制登录、红字 Request Sample + WhatsApp、AI 问答与云课堂 |
| **T12** | M3 | `apps/portal-web`（`SITE_MODE=cn`）国内中文官网重构 + 中企动力旧官网文章全量迁移脚本 | R1 | T06, T09, T10 | [M2-M3 规范](./agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md) | 基础图文开放利好百度 SEO、下载/咨询触发手机号登录、红字按钮弹小程序码、旧文章配图 100% 转存 OSS + 301 |
| **T13** | M2/M3 | `ry-crm` 扩展 Web 访客轨迹与线索接入（`INTL_WEB` / `CN_WEB` 匹配规则与线索池） | R2 | T09 | [M2-M3 规范](./agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md) | `POST /api/v1/integrations/portal/events/batch` 幂等落库 + 优先级归并单测 |
| **T14** | M4 | `apps/api` M4 送样/检测双子流状态机、钉钉 OA 审批发起/回调/对账、盲样编号与 PDF 标签生成 | R1 | T02, T09 | [M4 规范](./agent-dev-spec/M4-送样检测闭环与化验盲样开发规范.md) | 子流 A/B 完整状态机 + 盲样编号/`LEAD-`兜底 + 物理脱敏对抗测试 + 化验工作量统计 |
| **T15** | M4 | `apps/lab-h5` 钉钉内嵌化验室盲样 H5 工作台（任务列表、PDF 标签打印、4 参数录入、报告上传） | R1 | T14 | [M4 规范](./agent-dev-spec/M4-送样检测闭环与化验盲样开发规范.md) | 钉钉免密进入、前端零敏感字段渲染、PDF 标签打印与 4 参数校验通过 |
| **T16** | M4 | `ruiYing-membership-miniapp` 小程序送样/检测双入口改造（直连 R1 API + 国内官网扫码落地页） | R3 | T14 | [M4 规范](./agent-dev-spec/M4-送样检测闭环与化验盲样开发规范.md) | `pages/sampleApply` 与 `pages/service/check/add` 对齐新字段、多图上传、扫码预填产品、旧功能回归无损 |
| **T17** | M4 | `ry-crm` 客户 360 新增「取样/送样」页签 + 历史钉钉 OA 报告代理预览 + 线索转正事务性合并 | R2 | T14 | [M4 规范](./agent-dev-spec/M4-送样检测闭环与化验盲样开发规范.md) | 接收回写接口、新旧报告一键在线打开、线索转正全量合并事务测试通过 |
| **T18** | M5 | `ry-crm` `wecom-archive` 多主体（`tenant_corp_id`）架构升级 + 外部 `ASSOC_OPS` 隔离角色与权限门禁 | R2 | 无（可与 M1 并行） | [M5 规范](./agent-dev-spec/M5-企微双号AI商机CRM二开规范.md) | 公司号与协会号物理隔离存储；外部协会账号越权访问公司接口 100% 返回 403/空集 |
| **T19** | M5 | `ry-crm` 企微群聊 AI 去噪评级（S/A/B/C）、甲乙方抽取、原文高亮溯源与 `external_userid` 跨群画像 | R2 | T18 | [M5 规范](./agent-dev-spec/M5-企微双号AI商机CRM二开规范.md) | 碎消息合并 + 严格区分买方/卖方 + 人物画像聚合 + 单元测试覆盖 |
| **T20** | M5 | `ry-crm` 公司号群绑定门禁 + 商机看板一键入 CRM；协会号每日两表 Excel 导出与同品横向比价 | R2 | T19 | [M5 规范](./agent-dev-spec/M5-企微双号AI商机CRM二开规范.md) | 未绑定群严禁写入 CRM；两表导出字段与横向比价准确 |
| **T21** | M5 | `ry-crm` 企微每日定时 AI 总结推送（默认 18:00 可配）+ CRM Agent 自由追问接入 + 双测试号实测 | R2 | T20 | [M5 规范](./agent-dev-spec/M5-企微双号AI商机CRM二开规范.md) | 定时任务可按主体配置；Agent 回答附群聊原文引用；输出双测试号实测报告 |
| **T22** | M6 | 联调测试脚本、跨系统 Outbox 重试监控台与全链路 E2E 冒烟套件 | R1–R4 | T08, T11–T17, T21 | [M6 规范](./agent-dev-spec/M6-双节点部署与联调验收规范.md) | 覆盖海外获客、国内获客、子流 A/B 送样、企微双号 5 条核心 E2E 链路 |
| **T23** | M6 | 双节点部署配置（国内 ECS + OSS/CDN + 海外节点 + SSE 反代/GA + HTTPS + 域名平滑切换） | R1–R4 | T22 | [M6 规范](./agent-dev-spec/M6-双节点部署与联调验收规范.md) | 首屏 ≤ 3s、接口 P95 ≤ 800ms、国内 ECS 内存安全、老 `rui-admin` 可平滑下线 |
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
