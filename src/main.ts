// src/main.ts
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express'; // ← add this

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Type the app as Express so .set() is available
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['log', 'error', 'warn', 'debug', 'verbose'],
  });

  // Behind Nginx: enable trust proxy for correct X-Forwarded-* and secure cookies
  app.set('trust proxy', 1);

  // In development, do NOT use /api prefix; enable in non-dev environments
  const isDev = (process.env.NODE_ENV || 'development').toLowerCase() === 'development';
  const API_PREFIX = isDev ? '' : 'api';
  if (API_PREFIX) {
    app.setGlobalPrefix(API_PREFIX);
  }

  // CORS: allow your app origin + localhost for dev
  const allowedOrigins = Array.from(
    new Set(
      [
        process.env.FRONTEND_URL,             // e.g. https://app.deductivlabs.com
        'https://app.deductivlabs.com',
        'http://localhost:3000',
      ].filter(Boolean) as string[],
    ),
  );
  app.enableCors({ origin: allowedOrigins, credentials: true });

  // Validation
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  // Swagger at /docs in dev, /api/docs in non-dev
  const swaggerConfig = new DocumentBuilder()
    .setTitle('EMS API')
    .setDescription('Event Management System API')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('auth').addTag('users').addTag('organizations').addTag('workflows')
    .addTag('events').addTag('tasks').addTag('vendors').addTag('attendees')
    .addTag('email-engine').addTag('gmail').addTag('Gmail Webhooks')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: 'EMS API Docs',
    swaggerOptions: { persistAuthorization: true },
    useGlobalPrefix: true, // respects API_PREFIX when set
  });

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port, '127.0.0.1');

  const basePath = API_PREFIX ? `/${API_PREFIX}` : '';
  logger.log(`🚀 API on http://127.0.0.1:${port}${basePath}`);
  logger.log(`📚 Docs at http://127.0.0.1:${port}${basePath}/docs`);
  logger.log(`CORS: ${allowedOrigins.join(', ')}`);
}
bootstrap();
