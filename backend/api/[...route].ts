import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.factory';

const express = require('express') as () => any;

let cachedServer: ((req: any, res: any) => unknown) | null = null;

async function createServer() {
  const expressApp = express();

  // Vercel reuses hot serverless instances when possible. Cache the Nest-wrapped
  // Express app so repeated API calls do not pay the bootstrap cost every time.
  const app = configureApp(
    await NestFactory.create(AppModule, new ExpressAdapter(expressApp), {
      logger: ['error', 'warn', 'log'],
    }),
  );

  await app.init();
  return expressApp;
}

export default async function handler(req: any, res: any) {
  if (!cachedServer) {
    cachedServer = await createServer();
  }

  return cachedServer!(req, res);
}
