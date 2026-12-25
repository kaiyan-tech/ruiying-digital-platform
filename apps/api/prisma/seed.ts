import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { CANDIDATE_LANGUAGES, PLATFORM_ROLES, STANDARD_ROLE_DEFINITIONS } from "@ruiying/shared";

const prisma = new PrismaClient();

async function main() {
  // 1. 初始化 7 类标准角色（PRD V1.2 第 3.2 节）
  for (const roleDef of STANDARD_ROLE_DEFINITIONS) {
    await prisma.role.upsert({
      where: { code: roleDef.code },
      update: {
        name: roleDef.name,
        description: roleDef.description,
        dataScope: roleDef.dataScope,
        isSystem: true,
      },
      create: {
        code: roleDef.code,
        name: roleDef.name,
        description: roleDef.description,
        dataScope: roleDef.dataScope,
        isSystem: true,
      },
    });
  }

  // 2. 初始化多语种候选池（默认启用 zh-CN / en / vi，待 Q1 客户拍板后后台一键开关）
  for (const [index, lang] of CANDIDATE_LANGUAGES.entries()) {
    await prisma.siteLanguage.upsert({
      where: { code: lang.code },
      update: {
        nameZh: lang.nameZh,
        nativeName: lang.nativeName,
        isRtl: lang.isRtl,
        supportsVoiceClone: lang.supportsVoiceClone,
        sortOrder: index,
      },
      create: {
        code: lang.code,
        nameZh: lang.nameZh,
        nativeName: lang.nativeName,
        isRtl: lang.isRtl,
        supportsVoiceClone: lang.supportsVoiceClone,
        enabled: lang.defaultEnabled,
        sortOrder: index,
      },
    });
  }

  // 3. 初始化默认化验室 4 项参数模板占位（待 Q4 客户确认最终参数名称后在后台修改）
  await prisma.labParamTemplate.upsert({
    where: { categoryCode: "DEFAULT" },
    update: {},
    create: {
      categoryCode: "DEFAULT",
      name: "通用助剂化验默认模板（待 Q4 确认最终 4 项指标）",
      isDefault: true,
      paramsSpecJson: [
        { key: "param_1", label: "固含 / 有效成分", unit: "%", required: true },
        { key: "param_2", label: "pH 值", unit: "", required: true },
        { key: "param_3", label: "离子性 / 外观稳定性", unit: "", required: true },
        { key: "param_4", label: "应用效果指标（色牢度/手感/防水等）", unit: "", required: true },
      ],
    },
  });

  // 4. 初始化默认超级管理员（开发环境默认账号，生产部署须通过环境变量覆盖密码）
  const superAdminRole = await prisma.role.findUniqueOrThrow({
    where: { code: PLATFORM_ROLES.SUPER_ADMIN },
  });
  const initPassword = process.env.SEED_SUPER_ADMIN_PASSWORD || "ChangeMe@2026!";
  const passwordHash = await bcrypt.hash(initPassword, 10);

  const adminUser = await prisma.adminUser.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      displayName: "系统超级管理员",
      passwordHash,
      status: "ACTIVE",
    },
  });

  await prisma.adminUserRole.upsert({
    where: {
      userId_roleId: {
        userId: adminUser.id,
        roleId: superAdminRole.id,
      },
    },
    update: {},
    create: {
      userId: adminUser.id,
      roleId: superAdminRole.id,
    },
  });

  console.log(
    "✅ Seed completed: 7 roles, 14 candidate languages, default lab template, admin user.",
  );
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
