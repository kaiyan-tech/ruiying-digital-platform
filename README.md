# 瑞鹰数字化升级项目主仓（ruiying-digital-platform）

本仓库为 **瑞鹰（福建）新材料科技有限公司 · 数字化升级项目（PRD V1.2）** 的主开发仓库，采用 **TypeScript Monorepo（pnpm）** 架构，**与老 Java 8（若依）小程序后端彻底解耦**，并遵循与既有 `ry-crm`、`ruiYing-ai` 一致的技术栈规范。

## 仓库与系统全景（多仓协同，边界清晰）

| 仓库 | 本地路径 | Git 远端 | 本期职责 |
| :--- | :--- | :--- | :--- |
| **本仓库** `ruiying-digital-platform` | `../ruiying-digital-platform` | `https://github.com/kaiyan-tech/ruiying-digital-platform`（公有仓） | **M1** 统一 Web 管理后台、**M2** 海外多语种国际站、**M3** 国内中文官网重构、**M4** 送样/检测闭环编排与化验室盲样 H5、**老 MySQL 单向同步桥接层** |
| **CRM 仓** `ry-crm` | `../ry-crm` | `kaiyan-tech/ry-crm` | **M4** 客户档案「取样/送样」页签 + 历史 OA 实验报告预览 + 线索转正合并、海外/国内 Web 轨迹入库、**M5** 企微双号 AI 商机看板与协会两表（外部隔离角色） |
| **小程序前端仓** `ry-miniapp` | `../ruiYing-membership-miniapp` | `kaiyan-tech/ry-miniapp` | **M4** 送样/检测两个入口字段对齐并直连本平台新 API；原产品/名片/轨迹/送货反馈零破坏 |
| **AI 问答仓** `ruiYing-ai` | `../ruiYing` | `kaiyan-tech/ruiYing-ai` | **直接复用小程序既有 AI 问答引擎**（染织 RAG / 多语种回复 / 转人工 / CRM 回调），仅增量补齐 Web 访客鉴权与站点上下文透传 |

> 本地统一开发视图：用 VS Code / Cursor 打开根目录下的 [ruiying-digital-upgrade.code-workspace](./ruiying-digital-upgrade.code-workspace) 即可在一个窗口内同时浏览与编辑上述 4 个仓库。

## 目录规划

```text
ruiying-digital-platform/
├── apps/
│   ├── api/                 # NestJS + Prisma：统一后台 API / 多语种 AI 翻译与配音 / M4 送样闭环与盲样脱敏
│   ├── admin-web/           # Vue 3 + Element Plus：统一 Web 管理后台（7 角色 RBAC + 钉钉免密）
│   ├── portal-web/          # 双站点同构前端：海外国际站（海外节点）+ 国内中文官网（国内节点）
│   └── lab-h5/              # 钉钉工作台内嵌化验室盲样 H5 工作台（物理脱敏 + PDF 标签打印 + 4 参数录入）
├── packages/
│   ├── shared/              # 跨端共享 TypeScript 类型、Zod 契约、多语种常量与错误码
│   └── legacy-bridge/       # 唯一与老 Java 8 MySQL 库（ruiying_tech）交互的隔离适配/单向同步层
├── docs/
│   ├── prd/                 # PRD V1.2 定稿文档归档
│   └── gate0/               # Gate 0 源码审计、解耦架构、小程序 vs 钉钉 OA 字段对照、跨仓契约、启动前待办
├── .env.example             # 环境变量模板（严禁提交真实密钥）
└── ruiying-digital-upgrade.code-workspace
```

## 开发文档索引（Agent 与研发必读）

### 🤖 Agent 直接照着开发的详细规范（推荐入口）
- **[AGENT_DEV_GUIDE · Agent 开发总指南与 24 张任务卡（T01–T24）](./docs/AGENT_DEV_GUIDE.md)**
  - [M1 · 统一 Web 管理后台与多语种 AI 引擎开发规范](./docs/agent-dev-spec/M1-统一后台与多语种AI引擎开发规范.md)
  - [M2 & M3 · 海外多语种国际站与国内中文官网开发规范](./docs/agent-dev-spec/M2-M3-海外国际站与国内官网开发规范.md)
  - [M4 · 送样检测双子流闭环与化验盲样开发规范](./docs/agent-dev-spec/M4-送样检测闭环与化验盲样开发规范.md)
  - [M5 · 企微双号 AI 商机 CRM 二开规范](./docs/agent-dev-spec/M5-企微双号AI商机CRM二开规范.md)
  - [M6 · 双节点部署、联调与上线验收规范](./docs/agent-dev-spec/M6-双节点部署与联调验收规范.md)

### 📋 方案与前置基线文档
1. [瑞鹰数字化升级项目实施方案（管理/架构总览）](./docs/瑞鹰数字化升级项目实施方案.md)
2. [PRD V1.2 研发需求文档](./docs/prd/瑞鹰数字化升级项目研发需求文档PRD-V1.2.md)
3. [海外国际站视觉基准 Demo V4（HTML 原型）](./docs/references/瑞鹰国际站Demo_V4.html)（国内官网视觉基准为 1:1 复刻 `https://www.rhyln.com/`）
4. [01 - Gate 0 源码审计与解耦架构方案](./docs/gate0/01-Gate0源码审计与解耦架构方案.md)
5. [02 - 小程序与钉钉 OA 字段对照表](./docs/gate0/02-小程序与钉钉OA字段对照表.md)
6. [03 - 跨系统接口契约草案](./docs/gate0/03-跨系统接口契约草案.md)
7. [04 - 开发启动前待办与客户卡点追踪表](./docs/gate0/04-开发启动前待办与客户卡点追踪表.md)
