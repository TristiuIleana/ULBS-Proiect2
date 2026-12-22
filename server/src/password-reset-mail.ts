import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { resetMailConfiguration } from './account-config';

@Injectable()
export class PasswordResetMail {
  private readonly configuration = resetMailConfiguration();
  private readonly transport = this.configure();

  private configure() {
    if (!this.configuration) return;
    const { url, user, pass } = this.configuration;
    const localMailbox = ['mailpit', 'localhost', '127.0.0.1'].includes(url.hostname);
    return createTransport({
      host: url.hostname,
      port: url.port ? Number(url.port) : url.protocol === 'smtps:' ? 465 : 587,
      secure: url.protocol === 'smtps:',
      requireTLS: !localMailbox || Boolean(user),
      auth: user ? { user, pass } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000
    });
  }

  requireConfigured() {
    if (!this.transport) {
      throw new ServiceUnavailableException('Recuperarea prin e-mail nu este disponibilă momentan.');
    }
  }

  async send(email: string, code: string) {
    await this.transport?.sendMail({
      from: this.configuration?.from,
      to: email,
      subject: 'Resetarea parolei pentru Admitere Licee Sibiu',
      text: `Copiază acest cod în formularul de resetare din pagina Cont. Codul expiră în 15 minute.\n\n${code}\n\nDacă nu ai cerut resetarea, poți ignora acest mesaj.`
    });
  }
}
