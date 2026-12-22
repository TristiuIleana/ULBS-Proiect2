import {
  BadRequestException, Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query, Req, Res,
  ServiceUnavailableException, StreamableFile, UnauthorizedException
} from '@nestjs/common';
import { Request, Response } from 'express';
import { z } from 'zod';
import { Accounts } from './accounts';
import { baccalaureateSubjects } from './baccalaureate';
import { Database } from './database';
import {
  admissionYearSchema, databaseText, distanceKm, estimate, explore, gradeSchema, offeringCreateSchema,
  offeringDetailsSchema, offeringResultsSchema, schoolEditSchema
} from './domain';
import { guide } from './guide';
import { optionsPdf } from './pdf';

const optionalAddress = databaseText(z.string().trim().max(400));
const textParam = databaseText(z.string());
const optionsSchema = z.array(databaseText(z.string().min(1).max(250))).max(150)
  .refine((options) => new Set(options).size === options.length, 'Elimină opțiunile duplicate.');
const emailSchema = z.string().trim().toLowerCase().max(254).email();
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(200) });
const registrationSchema = loginSchema.extend({ password: z.string().min(12).max(200) });
const resetConfirmationSchema = registrationSchema.extend({
  code: z.string().trim().toLowerCase().regex(/^[a-f0-9]{64}$/, 'Codul de resetare este invalid.')
});
const changePasswordSchema = registrationSchema.omit({ email: true }).extend({ currentPassword: loginSchema.shape.password });
const adminEmailSchema = emailSchema.refine(email => /@admin\./.test(email),
  'Conturile de administrator necesită o adresă de e-mail cu @admin.');
const invitationSchema = z.object({ email: adminEmailSchema });
const adminRegistrationSchema = registrationSchema.extend({
  email: adminEmailSchema,
  code: z.string({ error: 'Introdu codul de invitație.' }).trim()
    .regex(/^[a-f0-9]{64}$/, 'Codul de invitație este invalid.')
});
const profileSchema = z.object({ grade: gradeSchema.nullable(), address: optionalAddress, options: optionsSchema });
const simulatorSchema = z.object({ grade: gradeSchema, options: optionsSchema });
const mappingSchema = z.object({ seriesId: databaseText(z.string().trim().min(1).max(250)), comparable: z.boolean() });
const yearParam = z.string().regex(/^\d{4}$/).transform(Number).pipe(admissionYearSchema);

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new BadRequestException(parsed.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`
    ));
  }
  return parsed.data;
}

@Controller('api')
export class ApiController {
  constructor(private readonly db: Database, private readonly accounts: Accounts) {}

  @Get('health')
  async health() {
    try {
      await this.db.query('SELECT 1');
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException('PostgreSQL indisponibil.');
    }
  }

  @Get('catalog')
  async catalog() {
    const catalog = await this.db.catalog();
    return {
      ...catalog,
      offerings: catalog.offerings.map(offering => ({ ...offering, baccalaureate: baccalaureateSubjects(offering) }))
    };
  }

  @Get('explore')
  async explore(@Query('grade') input: unknown) {
    const grade = input === undefined ? null : validate(gradeSchema, input);
    const catalog = await this.db.catalog();
    return {
      series: explore(catalog, grade).map(series => ({
        ...series,
        latest: { ...series.latest, baccalaureate: baccalaureateSubjects(series.latest) }
      }))
    };
  }

  @Get('guide')
  guide() {
    return guide;
  }

  @Post('geocode')
  @HttpCode(200)
  async geocode(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.accounts.limitRequest(request, response, 'geocode');
    const { address } = validate(z.object({ address: databaseText(z.string().trim().min(3).max(400)) }), body);
    const origin = await this.db.geocode(address);
    if (!origin) return { matched: false, location: null, distances: {} };
    const catalog = await this.db.catalog();
    const distances: Record<string, number> = {};
    for (const school of catalog.schools) {
      if (school.latitude !== null && school.longitude !== null) {
        distances[school.id] = distanceKm(origin.latitude, origin.longitude, school.latitude, school.longitude);
      }
    }
    return { matched: true, location: origin, distances };
  }

  @Post('simulator')
  @HttpCode(200)
  async simulator(@Body() body: unknown) {
    const { grade, options } = validate(simulatorSchema, body);
    const catalog = await this.db.catalog();
    return estimate(grade, options, catalog.years, catalog.offerings);
  }

  @Post('export')
  @HttpCode(200)
  async export(@Req() request: Request, @Body() body: unknown) {
    await this.accounts.require(request);
    const { grade, options } = validate(simulatorSchema, body);
    if (!options.length) throw new BadRequestException('Adaugă cel puțin o opțiune pentru export.');
    const catalog = await this.db.catalog();
    return new StreamableFile(optionsPdf(catalog, grade, options), {
      type: 'application/pdf', disposition: 'attachment; filename="optiuni-admitere-sibiu.pdf"'
    });
  }

  @Get('session')
  async session(@Req() request: Request) {
    return { user: await this.accounts.current(request) };
  }

  @Post(['register', 'accounts/register'])
  async register(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.accounts.limitRequest(request, response, 'register');
    const { email, password } = validate(registrationSchema, body);
    const account = await this.accounts.register(email, password);
    return { user: await this.accounts.startSession(request, response, account) };
  }

  @Post('login')
  @HttpCode(200)
  async login(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.accounts.limitRequest(request, response);
    const { email, password } = validate(loginSchema, body);
    const account = await this.accounts.authenticate(email, password);
    return { user: await this.accounts.startSession(request, response, account) };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.accounts.endSession(request, response);
    return { user: null };
  }

  @Post('password-reset/request')
  @HttpCode(202)
  async requestPasswordReset(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.accounts.limitRequest(request, response, 'reset');
    const { email } = validate(loginSchema.pick({ email: true }), body);
    await this.accounts.requestPasswordReset(email);
    return { accepted: true };
  }

  @Post('password-reset/confirm')
  @HttpCode(204)
  async resetPassword(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.accounts.limitRequest(request, response, 'confirm');
    const { email, code, password } = validate(resetConfirmationSchema, body);
    await this.accounts.resetPassword(email, code, password);
  }

  @Post('password-change')
  @HttpCode(204)
  async changePassword(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.accounts.limitRequest(request, response, 'change');
    const { currentPassword, password } = validate(changePasswordSchema, body);
    await this.accounts.changePassword(request, currentPassword, password);
  }

  @Put('profile')
  async saveProfile(@Req() request: Request, @Body() body: unknown) {
    const user = await this.accounts.require(request);
    const { grade, address, options } = validate(profileSchema, body);
    return { user: await this.accounts.save(user.id, grade, address, options) };
  }

  @Get('admin/history')
  async adminHistory(@Req() request: Request) {
    await this.accounts.require(request, true);
    return this.db.adminHistory();
  }

  @Get('admin/login-hint')
  adminLoginHint() {
    return this.accounts.adminLoginHint();
  }

  @Post('admin/login')
  @HttpCode(200)
  async adminLogin(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.accounts.limitRequest(request, response);
    const { email, password } = validate(loginSchema, body);
    const account = await this.accounts.authenticate(email, password);
    if (account.role !== 'admin') throw new UnauthorizedException('E-mail sau parolă incorectă.');
    return { user: await this.accounts.startSession(request, response, account) };
  }

  @Post('admin/invitations')
  async inviteAdmin(@Req() request: Request, @Body() body: unknown) {
    await this.accounts.require(request, true);
    const { email } = validate(invitationSchema, body);
    return this.accounts.inviteAdmin(email);
  }

  @Post('admin/register')
  async registerAdmin(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.accounts.limitRequest(request, response, 'admin-register');
    const { email, password, code } = validate(adminRegistrationSchema, body);
    return { user: await this.accounts.registerAdmin(email, password, code, request, response) };
  }

  @Get('admin/catalog')
  async adminCatalog(@Req() request: Request) {
    await this.accounts.require(request, true);
    return this.db.catalog(true);
  }

  @Post('admin/years')
  async adminYear(@Req() request: Request, @Body() body: unknown) {
    await this.accounts.require(request, true);
    const { year } = validate(z.object({ year: admissionYearSchema }), body);
    return this.db.addAdmissionYear(year);
  }

  @Post('admin/schools')
  async adminCreateSchool(@Req() request: Request, @Body() body: unknown) {
    await this.accounts.require(request, true);
    return this.db.saveSchool(validate(schoolEditSchema, body));
  }

  @Patch('admin/schools/:id')
  async adminUpdateSchool(@Req() request: Request, @Param('id') id: string, @Body() body: unknown) {
    await this.accounts.require(request, true);
    return this.db.saveSchool(validate(schoolEditSchema, body), validate(textParam, id));
  }

  @Post('admin/offerings')
  async adminCreateOffering(@Req() request: Request, @Body() body: unknown) {
    await this.accounts.require(request, true);
    return this.db.addOffering(validate(offeringCreateSchema, body));
  }

  @Patch('admin/offerings/:year/:code')
  async adminResults(@Req() request: Request, @Param('year') yearText: string, @Param('code') code: string, @Body() body: unknown) {
    await this.accounts.require(request, true);
    return this.db.updateResults(validate(yearParam, yearText), validate(textParam, code), validate(offeringResultsSchema, body));
  }

  @Patch('admin/offerings/:year/:code/details')
  async adminOfferingDetails(
    @Req() request: Request, @Param('year') yearText: string, @Param('code') code: string, @Body() body: unknown
  ) {
    const user = await this.accounts.require(request, true);
    return this.db.updateOffering(validate(yearParam, yearText), validate(textParam, code), validate(offeringDetailsSchema, body), user.id);
  }

  @Post('admin/import/preview')
  @HttpCode(200)
  async adminImportPreview(@Req() request: Request, @Body() body: unknown) {
    await this.accounts.require(request, true);
    return this.db.previewImport(body);
  }

  @Post('admin/import')
  async adminImport(@Req() request: Request, @Body() body: unknown) {
    const user = await this.accounts.require(request, true);
    return this.db.importCatalog(body, user.id);
  }

  @Patch('admin/mappings/:year/:code')
  async adminMapping(
    @Req() request: Request, @Param('year') yearText: string, @Param('code') code: string, @Body() body: unknown
  ) {
    const user = await this.accounts.require(request, true);
    const year = validate(z.coerce.number().int().min(2000).max(2100), yearText);
    const { seriesId, comparable } = validate(mappingSchema, body);
    return this.db.updateMapping(year, validate(textParam, code), seriesId, comparable, user.id);
  }
}
