# 01 · Gate 0 源码审计与解耦架构方案

> 审计日期：2026-12-25  
> 审计对象：老小程序 Java 后端（`源码20261127` / `瑞鹰小程序后台.zip`）、微信小程序前端（`ruiYing-membership-miniapp`）、瑞鹰 CRM（`ry-crm`）、瑞鹰 AI 助手（`ruiYing`）  
> 对应 PRD：V1.2 第 1.3 节、第 3 章、第 10 节（Q2）

---

## 一、Gate 0 源码盘点与审计结论

### 1.1 老小程序后台（`源码20261127` vs `瑞鹰小程序后台.zip`）

| 审计维度 | 实测结果 | 结论与影响 |
| :--- | :--- | :--- |
| **压缩包与目录关系** | `瑞鹰小程序后台.zip` 解压内容与 `源码20261127` 完全一致，均包含 `正式版/RuiYingTech` 与 `测试版/RuiYingTech` | 无需重复保存两份；归档仅以 `正式版` 为基线 |
| **正式版 vs 测试版差异** | 仅 5 个 Java 文件 + 3 个脚本 + 配置文件有差异；测试版差异全部是 `// TODO 测试代码`（mock 钉钉 OA 实例、mock 微信手机号登录、临时 `/audit` 测试接口） | **确认 `正式版` 为真实线上基准代码** |
| **技术栈与编译验证** | Java 8（Zulu 8）+ Spring Boot 2.5.14 + 若依架构（7 个 Maven 模块：`rui-admin/app/system/global/common/quartz/generator`）+ MySQL 8.0；本机实测 `mvn -q -DskipTests compile` **退出码 0（编译全通过，无缺失私有 Jar）** | 应急可维护，但技术栈陈旧且与团队现有 TS/NestJS 主栈割裂 |
| **关键缺口 ①：缺管理后台前端** | 源码包内**没有任何 `.vue` / `package.json`**，仅含 Java 后端 | 需向客户确认是否漏发 RuoYi-Vue2 后台前端；按解耦方案，**无需强依赖老前端，直接新建现代统一 Web 后台** |
| **关键缺口 ②：缺数据库 DDL** | 源码包内没有任何 `.sql` 建表文件 | 需从国内生产服务器（ECS）无锁导出 `ruiying_tech`（44.8 MB，77 张表）建表结构与测试副本供 `legacy-bridge` 对接 |
| **高危安全发现** | `application-prod.yml`、`application-dev.yml`、`application-common.yml` 明文硬编码 DB 密码、OSS AK/SK、微信/钉钉密钥与支付密钥 | **严禁原样推入任何 Git 仓库**；所有新代码仓彻底使用环境变量与 `.env.example` |
| **现网服务器内存约束** | 国内生产服务器（ECS，15 GB RAM）已运行 8 个 Java 进程 + MySQL + 4 个 Node 进程，**剩余可用内存仅 ~4.0 GB** | 切忌在老 Java 8 上继续堆重业务；前端走 OSS+CDN，且新后台上线后可下线老 `rui-admin` Java 进程释放内存 |

### 1.2 现有三大可复用资产核查

1. **微信小程序（`ruiYing-membership-miniapp`，`kaiyan-tech/ry-miniapp`）**
   - **关键发现**：小程序**原生就是多后端架构**！目前已按模块分别直连 4 个后端：
     - `api.rhyln.com/api/prod/RuiYingTech/app`（老 Java 后端：产品、方案、名片、轨迹、旧送样）
     - `api-ruiying.kaiyan.net/api`（`ruiYing` AI NestJS 后端）
     - `crm-api.rhyln.com`（`ry-crm` NestJS 后端）
     - `fc.kaiyan.net/ry-yanbuji/api/v1`（验布机看板后端）
   - **解耦利好**：M4 小程序送样/检测入口改造时，只需新增一个 `constants/platform.js` 指向新平台 API，即可**完全绕开老 Java 后端**，原名片/轨迹/送货反馈零风险！
2. **瑞鹰 CRM（`ry-crm`，`kaiyan-tech/ry-crm`）**
   - NestJS + Prisma + PostgreSQL，**已内建极高复用度模块**：
     - `dingtalk-oa`：已实现钉钉 OA 增量同步与归一化，且**已内置 `样品申请表`（`SampleApplicationNormalizer`）与 `取样登记表`（`SamplingRegistrationNormalizer`）控件映射**；
     - `wecom-archive`：已实现单主体企微会话存档拉取/解密、外部联系人查询、客户名称自动匹配、AI 日分析，本期只需做**多主体（`tenant_corp_id`）隔离扩展** + 商机看板 + 协会两表导出 + 外部协会隔离角色；
     - `mini-program`：已实现访客/事件/线索/跟进信号接收，本期只需扩展支持 Web 渠道（海外国际站 + 国内官网）与线索转正合并。
3. **瑞鹰 AI 助手（`ruiYing`，`kaiyan-tech/ruiYing-ai`）**
   - NestJS 10 + Prisma + PostgreSQL 17（pgvector）+ Vue 3，已有完整染织 `KnowledgeBase` / `DocumentChunk` / `ProductCore` / `SpecKv` / `Escalation` 客服工单与 `CrmAiCallbackDelivery`。
   - **直接复用策略**：不重做第二套 AI 问答引擎或复制知识库索引；国内外官网的「AI 印染知识解答」与悬浮客服直接复用现有 `ruiYing-ai`（增量补充 Web 访客鉴权、站点 `locale` 与产品上下文透传，海外经边缘 SSE 反代/跨境加速直连，直接复用既有转人工工单与 CRM 回调）。

---

## 二、最终解耦架构决策（零新代码入老 Java 8）

结合「尽量与老后端解耦」的原则，采用 **「新平台独立建库 + 单向隔离桥接 + 存量渐进退场」** 架构：

```text
┌───────────────────┐  ┌───────────────────┐  ┌──────────────────────┐
│ 海外多语种国际站    │  │  国内中文官网       │  │  微信小程序（既有）    │
│ (海外节点+CDN)     │  │  (国内OSS+CDN)     │  │ ·产品/名片/轨迹→老app │
└─────────┬─────────┘  └─────────┬─────────┘  │ ·M4新送样/检测→新API  │
          │ 只读缓存/异步回传      │            └───────┬──────┬───────┘
          ▼                      ▼                    │      │
┌─────────────────────────────────────────────────────▼──┐   │
│     新统一数字化平台（ruiying-digital-platform）          │   │
│  NestJS + Prisma + PostgreSQL（独立主库 ruiying_platform）│   │
│  · M1 统一后台（7 角色 RBAC + 钉钉免密 + AI 翻译/配音）   │   │
│  · M2/M3 站点内容、轮播、导航、新闻、海外/国内登录         │   │
│  · M4 送样闭环状态机 + 钉钉审批 + 后端 DTO 物理脱敏拆单    │   │
│  · 化验室盲样 H5 工作台 + PDF 盲样标签打印 + 化验统计     │   │
└───────┬──────────────────────────┬──────────────────┬──┘   │
        │ packages/legacy-bridge   │ 内部集成 API      │      │
        │（唯一触碰老 MySQL 的隔离层）│                  │      │
        ▼                          ▼                  ▼      ▼
┌──────────────────┐   ┌───────────────────┐   ┌─────────────────┐
│ 老库 ruiying_tech │   │ 瑞鹰 CRM (ry-crm) │   │ 老 Java rui-app │
│ (MySQL 8.0)      │◄──│ · 线索/轨迹/转正   │   │ (只读兼容旧接口, │
│ 仅做：            │   │ · 客户取样送样页签 │   │  不改一行 Java)  │
│ ①一次性导入存量产品│   │ · 历史OA报告预览   │   │                 │
│ ②勾选小程序时单向  │   │ · M5企微双号AI商机 │   │ 老 rui-admin    │
│   同步产品/视频   │   └───────────────────┘   │ (切换后可下线省内存)│
└──────────────────┘                            └─────────────────┘
```

### 为什么这套解耦方案最优？
1. **研发效率最高**：全链路统一 TypeScript（NestJS + Prisma + Vue 3/Next.js），与 `ry-crm`、`ruiYing-ai` 共享工程体系、类型契约和团队技能栈，告别 Java 8 老旧依赖（Fastjson/Swagger2/若依 JSP/Vue2 历史债）。
2. **线上零风险**：老 Java 8 `rui-app` 一行代码不改，现有微信小程序 1,495 名用户的产品浏览、电子名片、访问轨迹、送货反馈 100% 平滑运行。
3. **一次维护三端生效**：运营只需在新统一后台维护中文产品，勾选 `[x] 微信小程序` 时由 `packages/legacy-bridge` 幂等单向同步回写 `ruiying_tech` 产品/分类/案例/视频表，三端即刻生效。
4. **内存减负**：老后台前端及老 `rui-admin` Java 进程在新统一后台上线验收后可安全停机，反而能帮国内生产服务器（ECS）释放宝贵内存。

---

## 三、多仓库与本地工作区拓扑

- **新建主仓（公有仓）**：`kaiyan-tech/ruiying-digital-platform`（即本仓库），包含 `apps/api`、`apps/admin-web`、`apps/portal-web`、`apps/lab-h5`、`packages/shared`、`packages/legacy-bridge`、`docs/`。
- **既有独立仓（各自拉分支 `feat/digital-upgrade-v1`）**：
  - `kaiyan-tech/ry-crm`（M4 客户取样送样页签/报告预览 + Web 线索归并 + M5 双企微 AI 商机）
  - `kaiyan-tech/ry-miniapp`（M4 小程序送样/检测双入口改造）
  - `kaiyan-tech/ruiYing-ai`（直接复用小程序既有 AI 问答，仅增量扩展 Web 访客鉴权、语种/产品上下文与 Web 渠道回调）
- **老 Java 8 源码**：仅本地留存脱敏参考，**不并入新主仓**。
