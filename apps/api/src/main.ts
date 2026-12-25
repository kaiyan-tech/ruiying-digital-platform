import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api");
  app.enableCors();

  const port = Number(process.env.API_PORT || 3100);
  await app.listen(port);
  console.log(
    `🚀 ruiying-digital-platform API listening on http://127.0.0.1:${port}/api/v1/health`,
  );
}

bootstrap();
