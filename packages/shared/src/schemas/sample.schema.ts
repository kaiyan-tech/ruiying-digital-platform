import { z } from "zod";
import { LAB_CONCLUSION } from "../constants/samples";

export const createInboundTestOrderSchema = z.object({
  sourceChannel: z.enum(["MINIAPP", "INTL_WEB"]),
  applicantType: z.enum(["CUSTOMER", "SALES"]),
  customerName: z.string().trim().min(1, "公司/客户名称不能为空"),
  crmCustomerId: z.string().trim().optional(),
  contactName: z.string().trim().min(1, "联系人不能为空"),
  contactPhone: z.string().trim().optional(),
  contactEmail: z.string().email("邮箱格式不正确").optional(),
  categoryPrimary: z.string().trim().min(1, "助剂/样品一级品类不能为空"),
  categorySecondary: z.string().trim().optional(),
  sampleName: z.string().trim().min(1, "样品名称不能为空"),
  samplePhotos: z.array(z.string().url()).min(1, "请至少上传一张样品照片"),
  experimentFabrics: z.string().trim().optional(),
  fabricStructure: z.array(z.string().trim()).default([]),
  fabricMaterial: z.array(z.string().trim()).default([]),
  experimentProjects: z.array(z.string().trim()).min(1, "请至少选择一项检测项目"),
  standardRequirements: z.string().trim().optional(),
  experimentDosage: z.string().trim().optional(),
  expectReportDate: z.string().optional(),
  inboundTrackingNo: z.string().trim().optional(),
  referencePrice: z.number().nonnegative().optional(),
});

export const createOutboundSampleOrderSchema = z.object({
  sourceChannel: z.enum(["MINIAPP", "INTL_WEB"]),
  applicantType: z.enum(["CUSTOMER", "SALES"]),
  customerName: z.string().trim().min(1, "公司/客户名称不能为空"),
  crmCustomerId: z.string().trim().optional(),
  customerCategory: z.enum(["A", "B", "C"]).optional(),
  samplePurpose: z
    .enum(["NEW_PRODUCT_VERIFY", "IMPROVED_VERIFY", "CUSTOMER_TRIAL"])
    .default("CUSTOMER_TRIAL"),
  warehouse: z.string().trim().default("石狮本仓"),
  isUrgent: z.boolean().default(false),
  urgentPickupDate: z.string().optional(),
  deliveryMethod: z.enum(["MAIL", "SELF_PICKUP"]).default("MAIL"),
  freightMode: z.enum(["PREPAID", "COLLECT"]).default("PREPAID"),
  contactName: z.string().trim().min(1, "联系人不能为空"),
  contactPhone: z.string().trim().min(1, "联系电话不能为空"),
  contactEmail: z.string().email("邮箱格式不正确").optional(),
  shippingAddress: z.string().trim().optional(),
  attachedItems: z.array(z.string().trim()).default([]),
  attachments: z.array(z.string().url()).default([]),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        productModel: z.string().trim().min(1),
        productTitle: z.string().trim().min(1),
        projectGroup: z.string().trim().optional(),
        weightGrams: z.number().positive(),
      }),
    )
    .min(1, "请至少选择一个索样产品"),
  remark: z.string().trim().optional(),
});

export const submitLabTestResultSchema = z.object({
  conclusion: z.enum([LAB_CONCLUSION.PASS, LAB_CONCLUSION.FAIL, LAB_CONCLUSION.RETEST]),
  params: z
    .array(
      z.object({
        key: z.string().trim().min(1),
        label: z.string().trim().min(1),
        value: z.string().trim().min(1),
        unit: z.string().trim().optional(),
      }),
    )
    .min(4, "化验室须完整录入 4 项标准检测参数"),
  reportFiles: z
    .array(
      z.object({
        fileName: z.string().trim().min(1),
        ossKey: z.string().trim().min(1),
        mimeType: z.string().trim().min(1),
      }),
    )
    .default([]),
  remark: z.string().trim().optional(),
});

export type CreateInboundTestOrderInput = z.infer<typeof createInboundTestOrderSchema>;
export type CreateOutboundSampleOrderInput = z.infer<typeof createOutboundSampleOrderSchema>;
export type SubmitLabTestResultInput = z.infer<typeof submitLabTestResultSchema>;
