import { INestApplication, ValidationPipe } from '@nestjs/common';
import { runtimeConfig } from './config/env';

export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: runtimeConfig.corsOrigins.length ? runtimeConfig.corsOrigins : true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  return app;
}
