// src/main.ts

// --- START: Force Outbound IP Address for Cloud Environments ---
// This is a workaround for cloud environments (like Azure) where the default
// outbound IP routing may not work correctly for Node.js applications.
import { setDefaultResultOrder } from 'node:dns';
import * as https from 'node:https';
import * as http from 'node:http';

// Prefer IPv4 addresses, which is often more stable in dual-stack environments.
setDefaultResultOrder('ipv4first');

// The specific local IP address to bind to for all outbound traffic.
const OUTBOUND_BIND_IP = '172.16.0.4'; 

console.log(`[Network Fix] Binding all outbound HTTP/HTTPS traffic to: ${OUTBOUND_BIND_IP}`);

// Force all Node HTTPS/HTTP to use the specified local source IP by default.
// Using 'as any' to bypass TypeScript's read-only constraint on globalAgent.
(https as any).globalAgent = new https.Agent({ localAddress: OUTBOUND_BIND_IP });
(http as any).globalAgent = new http.Agent({ localAddress: OUTBOUND_BIND_IP });

console.log(`[Network Fix] Global agents configured successfully.`);
// --- END: Force Outbound IP Address ---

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

  // Global API prefix: /api  (matches NEXT_PUBLIC_API_URL=/api)
  const API_PREFIX = '';
  app.setGlobalPrefix(API_PREFIX);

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

  // Swagger at /api/docs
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
    useGlobalPrefix: true, // => /api/docs
  });

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port, '127.0.0.1');

  logger.log(`🚀 API on http://127.0.0.1:${port}/${API_PREFIX}`);
  logger.log(`📚 Docs at http://127.0.0.1:${port}/${API_PREFIX}/docs`);
  logger.log(`CORS: ${allowedOrigins.join(', ')}`);
}
bootstrap();
