import 'reflect-metadata';
import { Controller, Get, Module, Res } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { NextFunction, Request, Response } from 'express';
import { resolve } from 'node:path';
import { validateAccountConfiguration } from './account-config';
import { ApiController } from './api';
import { Accounts, sessionToken } from './accounts';
import { Database } from './database';
import { PasswordResetMail } from './password-reset-mail';

const frontend = resolve('dist/web');
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'"
].join('; ');

function originFromReferer(referer: string | undefined) {
  return referer && URL.canParse(referer) ? new URL(referer).origin : undefined;
}

@Controller()
class WebController {
  @Get(['/', 'explorare', 'simulator', 'ghid', 'cont', 'administrare',
    'administrare/autentificare', 'administrare/licee', 'liceu/:id'])
  index(@Res() response: Response) {
    response.sendFile(resolve(frontend, 'index.html'), { maxAge: 0 });
  }
}

@Module({
  controllers: [ApiController, WebController],
  providers: [Database, Accounts, PasswordResetMail]
})
class AppModule {}

export async function createApplication() {
  validateAccountConfiguration();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    abortOnError: false, logger: ['error', 'warn']
  });
  try {
    app.set('trust proxy', 1);
    app.disable('x-powered-by');
    app.use((request: Request, response: Response, next: NextFunction) => {
      response.setHeader('Content-Security-Policy', contentSecurityPolicy);
      if (request.secure) response.setHeader('Strict-Transport-Security', 'max-age=31536000');
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      response.setHeader('X-Frame-Options', 'DENY');
      const isApi = request.path.toLowerCase().startsWith('/api/');
      if (isApi) response.setHeader('Cache-Control', 'no-store');
      if (isApi && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
        const origin = request.get('origin') ?? originFromReferer(request.get('referer'));
        const target = `${request.protocol}://${request.get('host')}`;
        if ((origin !== undefined || sessionToken(request)) && origin !== target) {
          response.status(403).json({ message: 'Origine neacceptată.' });
          return;
        }
      }
      next();
    });
    app.useBodyParser('json', { limit: '4mb' });
    app.use((error: unknown, _request: Request, response: Response, next: NextFunction) => {
      if (error instanceof SyntaxError && 'type' in error && error.type === 'entity.parse.failed') {
        response.status(400).json({ statusCode: 400, message: 'Corpul cererii nu conține JSON valid.' });
        return;
      }
      next(error);
    });
    app.useStaticAssets(frontend, { index: false });
    await app.get(Database).initialize();
    await app.get(Accounts).bootstrapAdmin();
    await app.init();
    return app;
  } catch (error) {
    await app.close();
    throw error;
  }
}

async function main() {
  const app = await createApplication();
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 8000);
  await app.listen(port, '0.0.0.0');
  console.log(`P38 listening on port ${port}`);
}

if (require.main === module) {
  main().catch((error: unknown) => {
    if (error instanceof Error && /^(Bundled catalog|P38 admin|P38 password recovery)/.test(error.message)) {
      console.error(error.message);
    } else {
      console.error('P38 startup failed. Check DATABASE_URL, migration permissions and bundled data.');
    }
    process.exitCode = 1;
  });
}
