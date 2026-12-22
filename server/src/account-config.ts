import { z } from 'zod';

const emailSchema = z.string().trim().toLowerCase().max(254).email();
const adminError = 'P38 admin bootstrap requires a valid email and a 12–200 character password.';
const smtpError = 'P38 password recovery requires a valid SMTP URL and sender address.';

export function productionDeployment() {
  return process.env.P38_DEPLOYMENT === 'production';
}

export function adminConfiguration() {
  const primary = productionDeployment() || process.env.ADMIN_EMAIL !== undefined || process.env.ADMIN_PASSWORD !== undefined;
  const rawEmail = primary ? process.env.ADMIN_EMAIL : process.env.P38_ADMIN_EMAIL;
  const password = primary ? process.env.ADMIN_PASSWORD : process.env.P38_ADMIN_PASSWORD;
  if (!primary && rawEmail === undefined && password === undefined) return;
  const email = emailSchema.safeParse(rawEmail);
  if (!email.success || !password?.trim() || password.length < 12 || password.length > 200) throw new Error(adminError);
  const rawPrevious = process.env.P38_PREVIOUS_BOOTSTRAP_EMAIL?.trim();
  const previous = rawPrevious ? emailSchema.safeParse(rawPrevious) : undefined;
  if (previous && !previous.success) throw new Error('P38 admin bootstrap requires a valid previous administrator address.');
  return { email: email.data, password, previous: previous?.data, primary };
}

export function resetMailConfiguration() {
  const rawUrl = process.env.P38_RESET_SMTP_URL?.trim();
  const from = process.env.P38_RESET_FROM?.trim();
  if (!productionDeployment() && !rawUrl && !from) return;
  if (!rawUrl || !URL.canParse(rawUrl) || !from || !emailSchema.safeParse(from).success) throw new Error(smtpError);
  const url = new URL(rawUrl);
  if (!['smtp:', 'smtps:'].includes(url.protocol) || !url.hostname ||
    (url.port && (Number(url.port) < 1 || Number(url.port) > 65535))) throw new Error(smtpError);
  try {
    return { from, url, user: decodeURIComponent(url.username), pass: decodeURIComponent(url.password) };
  } catch {
    throw new Error(smtpError);
  }
}

export function validateAccountConfiguration() {
  adminConfiguration();
  resetMailConfiguration();
}

if (require.main === module) {
  try {
    validateAccountConfiguration();
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'P38 account configuration is invalid.');
    process.exitCode = 1;
  }
}
