/**
 * PRD V1.2 第 3.2 节：7 类标准角色（不含已剔除的商城运营）
 */
export const PLATFORM_ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  MARKETING_OPS: "MARKETING_OPS",
  SALES: "SALES",
  LAB_TECH: "LAB_TECH",
  CUSTOMER_SERVICE: "CUSTOMER_SERVICE",
  ASSOC_OPS: "ASSOC_OPS",
  EXECUTIVE: "EXECUTIVE",
} as const;

export type PlatformRoleCode = (typeof PLATFORM_ROLES)[keyof typeof PLATFORM_ROLES];

export interface RoleDefinition {
  code: PlatformRoleCode;
  name: string;
  description: string;
  dataScope: "ALL" | "DEPT_OR_SELF" | "BLIND_LAB_ONLY" | "CS_SESSION_ONLY" | "ASSOC_TENANT_ONLY";
}

export const STANDARD_ROLE_DEFINITIONS: readonly RoleDefinition[] = [
  {
    code: PLATFORM_ROLES.SUPER_ADMIN,
    name: "超级管理员 / IT 管理员",
    description: "全模块权限、角色配置、三端域名缓存、钉钉/CRM/企微接口配置、盲样规则与重试日志",
    dataScope: "ALL",
  },
  {
    code: PLATFORM_ROLES.MARKETING_OPS,
    name: "品宣 / 运营",
    description:
      "产品维护与三端同步、AI 文案/图文翻译校对、技术文档原件、术语库、轮播导航、新闻资讯、云课堂与案例",
    dataScope: "ALL",
  },
  {
    code: PLATFORM_ROLES.SALES,
    name: "业务人员 / 业务主管",
    description: "查看负责范围线索轨迹、取样/送样记录与报告、处理客服转人工",
    dataScope: "DEPT_OR_SELF",
  },
  {
    code: PLATFORM_ROLES.LAB_TECH,
    name: "实验室 / 技术管理员",
    description:
      "仅查看后端物理脱敏后的盲样任务、打印盲样 PDF 标签、录入 4 项参数与实验报告、化验统计",
    dataScope: "BLIND_LAB_ONLY",
  },
  {
    code: PLATFORM_ROLES.CUSTOMER_SERVICE,
    name: "客服专员",
    description: "全站悬浮在线客服转人工工作台、查看访客浏览上下文与多语种辅助回复",
    dataScope: "CS_SESSION_ONLY",
  },
  {
    code: PLATFORM_ROLES.ASSOC_OPS,
    name: "协会运营（外部独立账号）",
    description: "仅限 CRM 企微协会号隔离入口操作，严禁访问瑞鹰公司任何客户与商机数据",
    dataScope: "ASSOC_TENANT_ONLY",
  },
  {
    code: PLATFORM_ROLES.EXECUTIVE,
    name: "管理层（总经理/副总）",
    description: "查看全量经营数据、化验室工作量考核报表、公司与协会双号汇总",
    dataScope: "ALL",
  },
] as const;
