import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  // Enforce class-validator rules globally so malformed/empty `POST /quotes`
  // payloads return HTTP 400 with structured validation errors (spec RF-01).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number(process.env.BACKEND_PORT ?? 3001);
  await app.listen(port);
}
bootstrap();