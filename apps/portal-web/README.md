# apps/portal-web（海外国际站 + 国内中文官网双站点同构前端）

- 技术栈：Next.js（App Router + SSR/ISR，兼顾海外多语种 SEO 与国内百度 SEO）
- 运行模式：通过环境变量 `SITE_MODE=intl | cn` 切换站点能力：
  - `intl`（M2 海外国际站）：多语种前缀路由、GDPR Cookie 同意条、产品详情强制三选一登录拦截、吸底双按钮（红色 `Request Sample` + `Chat on WhatsApp`）、独立「AI 印染知识解答」（直接复用 `ruiYing-ai` + 边缘 SSE 加速）、4 类服务单、碳盘查专区、多语种云课堂
  - `cn`（M3 国内中文官网）：全站开放浏览利好百度 SEO、下载/咨询触发国内手机号登录、红色「样品申请」弹微信小程序码直达 M4 唯一入口、新闻资讯与中企动力历史文章展示
