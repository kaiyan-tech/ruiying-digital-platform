import { LAB_SENSITIVE_BLACKLIST_FIELDS, SAMPLE_ORDER_STATUS } from "@ruiying/shared";
import { projectBlindLabTaskDto } from "./blind-redaction";

describe("M4 化验室盲样 DTO 物理脱敏投影", () => {
  it("必须物理裁剪客户名称、联系方式、地址、报价与原钉钉审批单号", () => {
    const projected = projectBlindLabTaskDto({
      id: "ord_001",
      blindSampleCode: "FS-W800-20261225-0001",
      flowType: "INBOUND_TEST",
      categoryPrimary: "防水剂",
      categorySecondary: "无氟防水",
      samplePhotosJson: ["https://cdn.rhyln.com/sample/1.jpg"],
      experimentFabrics: "涤纶梭织",
      fabricStructureJson: ["平纹"],
      fabricMaterialJson: ["100%涤纶"],
      experimentProjectsJson: ["初始防水", "洗后防水"],
      standardRequirements: "AATCC 22 >= 90",
      experimentDosage: "30g/L",
      expectReportDate: new Date("2026-12-30T00:00:00.000Z"),
      status: SAMPLE_ORDER_STATUS.LAB_PENDING,
      createdAt: new Date("2026-12-25T02:00:00.000Z"),
      // 敏感字段
      customerName: "福建某核心印染厂有限公司",
      contactName: "张总",
      contactPhone: "13800138000",
      contactEmail: "boss@factory.com",
      shippingAddress: "福建省石狮市XX工业区",
      referencePrice: 48.5,
      dingtalkBizInstanceId: "DING-INST-99999",
      crmCustomerId: "crm_cust_123",
      tempLeadCode: "LEAD-20261225-001",
    });

    expect(projected.blindSampleCode).toBe("FS-W800-20261225-0001");
    expect(projected.experimentProjects).toEqual(["初始防水", "洗后防水"]);

    const serialized = JSON.stringify(projected);
    for (const forbiddenKey of LAB_SENSITIVE_BLACKLIST_FIELDS) {
      expect(projected).not.toHaveProperty(forbiddenKey);
    }
    expect(serialized).not.toContain("福建某核心印染厂");
    expect(serialized).not.toContain("13800138000");
    expect(serialized).not.toContain("48.5");
    expect(serialized).not.toContain("DING-INST-99999");
  });

  it("禁止对子流 B（客户索样 OUTBOUND_SAMPLE）生成化验室盲样任务", () => {
    expect(() =>
      projectBlindLabTaskDto({
        id: "ord_002",
        blindSampleCode: "SHOULD-NOT-EXIST",
        flowType: "OUTBOUND_SAMPLE",
        categoryPrimary: "硅油",
        categorySecondary: null,
        samplePhotosJson: [],
        experimentFabrics: null,
        fabricStructureJson: [],
        fabricMaterialJson: [],
        experimentProjectsJson: [],
        standardRequirements: null,
        experimentDosage: null,
        expectReportDate: null,
        status: SAMPLE_ORDER_STATUS.WAREHOUSE_PENDING,
        createdAt: new Date(),
      }),
    ).toThrow("仅子流 A");
  });
});
