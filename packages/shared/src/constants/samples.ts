/**
 * PRD V1.2 第 7 章（M4）：送样/检测闭环枚举与化验室盲样物理脱敏契约
 */
export const SAMPLE_FLOW_TYPE = {
  /** 子流 A：来样检测 / 取样分析（进化验室 + 盲样脱敏） */
  INBOUND_TEST: "INBOUND_TEST",
  /** 子流 B：客户索样 / 寄出样品（不进化验室 + 不走盲样） */
  OUTBOUND_SAMPLE: "OUTBOUND_SAMPLE",
} as const;

export type SampleFlowType = (typeof SAMPLE_FLOW_TYPE)[keyof typeof SAMPLE_FLOW_TYPE];

export const SAMPLE_RECORD_TYPE = {
  SAMPLING: "SAMPLING",
  TESTING: "TESTING",
  /** 预留二期中试/上机试样扩展位 */
  TRIAL: "TRIAL",
} as const;

export type SampleRecordType = (typeof SAMPLE_RECORD_TYPE)[keyof typeof SAMPLE_RECORD_TYPE];

export const SAMPLE_ORDER_STATUS = {
  PENDING_APPROVAL: "PENDING_APPROVAL",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  CANCELLED: "CANCELLED",
  LAB_PENDING: "LAB_PENDING",
  LAB_TESTING: "LAB_TESTING",
  LAB_COMPLETED: "LAB_COMPLETED",
  WAREHOUSE_PENDING: "WAREHOUSE_PENDING",
  SHIPPED: "SHIPPED",
  DELIVERED: "DELIVERED",
} as const;

export type SampleOrderStatus = (typeof SAMPLE_ORDER_STATUS)[keyof typeof SAMPLE_ORDER_STATUS];

export const LAB_CONCLUSION = {
  PASS: "PASS",
  FAIL: "FAIL",
  RETEST: "RETEST",
} as const;

export type LabConclusion = (typeof LAB_CONCLUSION)[keyof typeof LAB_CONCLUSION];

/**
 * 严格物理脱敏后的化验室盲样任务 DTO（仅允许白名单字段）
 * 绝对禁止包含：客户名称、联系人、电话、邮箱、收件地址、参考价格、原业务审批实例 ID
 */
export interface BlindLabTaskDto {
  id: string;
  blindSampleCode: string;
  categoryPrimary: string;
  categorySecondary: string | null;
  samplePhotos: string[];
  experimentFabrics: string | null;
  fabricStructure: string[];
  fabricMaterial: string[];
  experimentProjects: string[];
  standardRequirements: string | null;
  experimentDosage: string | null;
  expectReportDate: string | null;
  status: SampleOrderStatus;
  createdAt: string;
}

export const LAB_SENSITIVE_BLACKLIST_FIELDS = [
  "customerName",
  "customerCategory",
  "crmCustomerId",
  "crmCustomerSerialNumber",
  "tempLeadCode",
  "contactName",
  "contactPhone",
  "contactEmail",
  "shippingAddress",
  "referencePrice",
  "dingtalkBizInstanceId",
  "applicantPhone",
  "applicantEmail",
] as const;
