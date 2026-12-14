import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { z } from 'zod';

@Injectable()
export class PasswordResetMail {
  private readonly from = process.env.P38_RESET_FROM?.trim();
  private readonly transport = this.configure(process.env.P38_RESET_SMTP_URL?.trim());

  private configure(value?: string) {
    if (!value && !this.from) return;
    const invalidConfiguration = 'P38 password recovery requires a valid SMTP URL and sender address.';
    if (!value || !URL.canParse(value) || !z.email().safeParse(this.from).success) {
      throw new Error(invalidConfiguration);
    }
    const url = new URL(value);
    if (!['smtp:', 'smtps:'].includes(url.protocol) || !url.hostname) {
      throw new Error(invalidConfiguration);
    }
    const localMailbox = ['mailpit', 'localhost', '127.0.0.1'].includes(url.hostname);
    return createTransport({
      host: url.hostname,
      port: url.port ? Number(url.port) : url.protocol === 'smtps:' ? 465 : 587,
      secure: url.protocol === 'smtps:',
      requireTLS: !localMailbox || Boolean(url.username),
      auth: url.username ? { user: decodeURIComponent(url.username), pass: decodeURIComponent(url.password) } : undefined,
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
      from: this.from,
      to: email,
      subject: 'Resetarea parolei pentru Admitere Licee Sibiu',
      text: `Copiază acest cod în formularul de resetare din pagina Cont. Codul expiră în 15 minute.\n\n${code}\n\nDacă nu ai cerut resetarea, poți ignora acest mesaj.`
    });
  }
}
