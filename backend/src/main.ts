import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.factory';
import { runtimeConfig } from './config/env';

async function bootstrap() {
  const app = configureApp(await NestFactory.create(AppModule));
  await app.listen(runtimeConfig.port, runtimeConfig.host);
}

void bootstrap();
