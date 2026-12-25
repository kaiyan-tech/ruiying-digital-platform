import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

@Controller("v1/health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: "ok",
      service: "ruiying-digital-platform-api",
      region: process.env.APP_REGION || "cn",
      timestamp: new Date().toISOString(),
    };
  }
}
