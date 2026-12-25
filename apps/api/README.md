# apps/api（统一后台与门户后端服务）

- 技术栈：NestJS + Prisma + PostgreSQL（独立主库 `ruiying_platform`）+ Redis / BullMQ
- 核心模块规划：
  - `auth`：账号密码登录、钉钉免密登录、7 角色 RBAC、海外三选一登录（Google/Facebook/邮箱）、国内手机号短信验证码登录
  - `catalog`：三端产品（助剂 + AI 验布机）、HTML 结构化参数、技术文档 PDF 原件、三端渠道发布开关
  - `i18n-ai`：纺织印染术语词库、多语种文案/常规营销图 AI 异步翻译与人工锁定校对
  - `cms`：双端轮播图、顶部导航与模块开关、新闻资讯/旧站迁移内容、碳盘查与案例
  - `academy`：云课堂中文视频上传、手动选语种 + 预估费用确认、AI 异步原声克隆/小语种降级配音与字幕封装、成品下载与海外 VOD 推送
  - `samples`：M4 送样/检测闭环状态机（子流 A 来样检测 / 子流 B 客户索样）、钉钉 OA 发起与回调、后端 DTO 物理脱敏拆单、盲样编码与标签 PDF 生成、化验 4 项参数留痕、化验室工作量报表
  - `integrations`：CRM 异步回写 Outbox、海外节点只读副本同步、老库 `legacy-bridge` 触发与监控重试台
