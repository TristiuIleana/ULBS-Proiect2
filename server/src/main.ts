import 'reflect-metadata';
import { Controller, Get, Module, Res } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { NextFunction, Request, Response } from 'express';
import { resolve } from 'node:path';
import { ApiController } from './api';
import { Accounts } from './accounts';
import { Database } from './database';
import { PasswordResetMail } from './password-reset-mail';

const frontend = resolve('dist/web');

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
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    abortOnError: false, logger: ['error', 'warn']
  });
  try {
    app.set('trust proxy', 1);
    app.disable('x-powered-by');
    app.useBodyParser('json', { limit: '4mb' });
    app.use((request: Request, response: Response, next: NextFunction) => {
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      response.setHeader('X-Frame-Options', 'DENY');
      if (request.path.startsWith('/api/')) response.setHeader('Cache-Control', 'no-store');
      if (request.path.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
        const origin = request.get('origin');
        if (origin && origin !== `${request.protocol}://${request.get('host')}`) {
          response.status(403).json({ message: 'Origine neacceptată.' });
          return;
        }
      }
      next();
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
    if (error instanceof Error && (error.message.startsWith('Bundled catalog') || error.message.startsWith('P38 admin'))) {
      console.error(error.message);
    } else {
      console.error('P38 startup failed. Check DATABASE_URL, migration permissions and bundled data.');
    }
    process.exitCode = 1;
  });
}
