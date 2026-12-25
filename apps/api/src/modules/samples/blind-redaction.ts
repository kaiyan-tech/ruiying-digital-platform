import type { BlindLabTaskDto, SampleOrderStatus } from "@ruiying/shared";

export interface RawSampleOrderForLabProjection {
  id: string;
  blindSampleCode: string | null;
  flowType: "INBOUND_TEST" | "OUTBOUND_SAMPLE";
  categoryPrimary: string | null;
  categorySecondary: string | null;
  samplePhotosJson: unknown;
  experimentFabrics: string | null;
  fabricStructureJson: unknown;
  fabricMaterialJson: unknown;
  experimentProjectsJson: unknown;
  standardRequirements: string | null;
  experimentDosage: string | null;
  expectReportDate: Date | null;
  status: SampleOrderStatus;
  createdAt: Date;
  // 敏感字段仅在类型上可能存在于原始 ORM 记录，投影时必须物理丢弃
  customerName?: string;
  contactName?: string;
  contactPhone?: string | null;
  contactEmail?: string | null;
  shippingAddress?: string | null;
  referencePrice?: unknown;
  dingtalkBizInstanceId?: string | null;
  crmCustomerId?: string | null;
  tempLeadCode?: string | null;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0);
}

/**
 * M4-02/M4-03 核心安全防线：后端 DTO 层物理裁剪敏感字段，生成化验室盲样白名单视图
 */
export function projectBlindLabTaskDto(order: RawSampleOrderForLabProjection): BlindLabTaskDto {
  if (order.flowType !== "INBOUND_TEST") {
    throw new Error("仅子流 A（来样检测 INBOUND_TEST）允许生成化验室盲样任务");
  }
  if (!order.blindSampleCode) {
    throw new Error("盲样编号尚未生成，禁止推送至化验室工作台");
  }

  return {
    id: order.id,
    blindSampleCode: order.blindSampleCode,
    categoryPrimary: order.categoryPrimary ?? "",
    categorySecondary: order.categorySecondary,
    samplePhotos: toStringArray(order.samplePhotosJson),
    experimentFabrics: order.experimentFabrics,
    fabricStructure: toStringArray(order.fabricStructureJson),
    fabricMaterial: toStringArray(order.fabricMaterialJson),
    experimentProjects: toStringArray(order.experimentProjectsJson),
    standardRequirements: order.standardRequirements,
    experimentDosage: order.experimentDosage,
    expectReportDate: order.expectReportDate
      ? order.expectReportDate.toISOString().slice(0, 10)
      : null,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
  };
}
