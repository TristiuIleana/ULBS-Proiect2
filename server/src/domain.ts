import Decimal from 'decimal.js';
import { z } from 'zod';

export function databaseText(schema: z.ZodString) {
  return schema.refine(value => !value.includes('\0'), 'Textul conține un caracter nepermis.');
}

export const gradeSchema = z.string().regex(/^\d{1,2}(?:\.\d{1,6})?$/)
  .pipe(z.string().refine((value) => {
    const grade = new Decimal(value);
    return grade.gte(1) && grade.lte(10);
  }));

export const schoolSchema = z.object({
  id: databaseText(z.string().min(1).max(200)),
  name: databaseText(z.string().min(1).max(250)),
  address: databaseText(z.string().max(400)),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable()
});

export const admissionYearSchema = z.number().int().min(2000).max(2100);

export const offeringSchema = z.object({
  year: admissionYearSchema,
  code: databaseText(z.string().min(1).max(80)),
  schoolId: databaseText(z.string().min(1).max(200)),
  seriesId: databaseText(z.string().min(1).max(250)),
  profile: databaseText(z.string().max(250)),
  name: databaseText(z.string().min(1).max(500)),
  language: databaseText(z.string().max(250)),
  bilingual: databaseText(z.string().max(250)).default(''),
  track: databaseText(z.string().max(250)).default(''),
  attendance: databaseText(z.string().max(250)).default(''),
  dual: z.boolean().default(false),
  seats: z.number().int().min(0).max(10_000).nullable(),
  occupied: z.number().int().min(0).max(10_000).nullable().default(null),
  cutoff: gradeSchema.nullable(),
  comparable: z.boolean()
});

export const schoolEditSchema = schoolSchema.omit({ id: true }).extend({
  name: databaseText(z.string().trim().min(1).max(250)),
  address: databaseText(z.string().trim().min(1).max(400))
}).refine(({ latitude, longitude }) => (latitude === null) === (longitude === null), {
  path: ['longitude'], message: 'Completează ambele coordonate sau lasă ambele câmpuri goale.'
});

export const offeringResultsSchema = offeringSchema.pick({ cutoff: true, seats: true });

export const offeringDetailsSchema = offeringSchema.pick({ name: true, language: true, seriesId: true, comparable: true })
  .extend({
    name: databaseText(z.string().trim().min(1).max(500)),
    language: databaseText(z.string().trim().min(1).max(250)),
    seriesId: databaseText(z.string().trim().min(1).max(250))
  });

export const offeringCreateSchema = offeringDetailsSchema.extend({
  year: admissionYearSchema,
  code: databaseText(z.string().trim().min(1).max(80)),
  schoolId: offeringSchema.shape.schoolId
});

export const catalogSchema = z.object({
  years: z.array(z.number().int().min(2000).max(2100)).min(1).max(100),
  schools: z.array(schoolSchema).min(1).max(2000),
  offerings: z.array(offeringSchema).min(1).max(25_000),
  sources: z.array(z.object({ year: z.number().int(), url: databaseText(z.string().url()) })).max(300),
  warnings: z.array(databaseText(z.string().max(1000))).max(25_000)
}).superRefine((catalog, ctx) => {
  const schoolIds = new Set(catalog.schools.map(({ id }) => id));
  const years = new Set(catalog.years);
  const codes = new Set<string>();
  const comparableSeries = new Set<string>();
  if (schoolIds.size !== catalog.schools.length || years.size !== catalog.years.length) {
    ctx.addIssue({ code: 'custom', message: 'Ani sau identificatori de liceu duplicați.' });
  }
  for (const [index, offering] of catalog.offerings.entries()) {
    const code = `${offering.year}:${offering.code}`;
    const series = `${offering.year}:${offering.seriesId}`;
    if (!schoolIds.has(offering.schoolId) || !years.has(offering.year) || codes.has(code)
      || (offering.comparable && comparableSeries.has(series))) {
      ctx.addIssue({ code: 'custom', path: ['offerings', index], message: 'An, liceu, cod sau mapare invalidă.' });
    }
    codes.add(code);
    if (offering.comparable) comparableSeries.add(series);
  }
});

export type School = z.infer<typeof schoolSchema>;
export type Offering = z.infer<typeof offeringSchema>;
export type Catalog = z.infer<typeof catalogSchema>;

export interface Location {
  latitude: number;
  longitude: number;
}

export interface Address extends Location {
  address: string;
  precision?: AddressPrecision;
}

export const addressPrecision = z.enum(['address', 'street', 'locality']);
export type AddressPrecision = z.infer<typeof addressPrecision>;
export type GeocodedLocation = Location & { precision: AddressPrecision };

export function explore(catalog: Catalog, score: string | null) {
  const grouped = Map.groupBy(catalog.offerings, (offering) => offering.seriesId);
  return [...grouped].map(([id, rows]) => {
    const history = rows.toSorted((left, right) => left.year - right.year);
    const latest = history[history.length - 1];
    const comparable = history.filter((row) => row.comparable && row.cutoff !== null);
    const cutoffs = comparable.map((row) => row.cutoff as string).sort(compareGrade);
    const knownLatest = history.findLast((row) => row.cutoff !== null);
    const trend = comparable.length < 2 ? null
      : margin(comparable[comparable.length - 1].cutoff!, comparable[0].cutoff!);
    return {
      id, latest, latestCutoff: knownLatest?.cutoff ?? null, cutoffYear: knownLatest?.year ?? null,
      min: cutoffs.at(0) ?? null, max: cutoffs.at(-1) ?? null, trend,
      history: history.map((row) => ({
        ...row, margin: score === null || row.cutoff === null ? null : margin(score, row.cutoff)
      }))
    };
  }).sort((left, right) => {
    if (left.latestCutoff === null) return right.latestCutoff === null ? 0 : 1;
    if (right.latestCutoff === null) return -1;
    return compareGrade(right.latestCutoff, left.latestCutoff);
  });
}

export const addressSchema = z.object({
  address: z.string().min(1).max(400),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  precision: addressPrecision.optional()
});

export function margin(score: string, cutoff: string): string {
  return new Decimal(score).minus(cutoff).toFixed();
}

export function compareGrade(left: string, right: string): number {
  return new Decimal(left).comparedTo(right);
}

export function normalizeAddress(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

export function addressKey(value: string): string {
  return normalizeAddress(value).replace(/\b(?:strada|str|numarul|nr|municipiul|mun|comuna|satul)\b/g, ' ')
    .replace(/\b(?:judetul|jud) sibiu\b/g, ' ').replace(/\bromania\b/g, ' ')
    .replace(/ +/g, ' ').trim();
}

export function distanceKm(
  latitude: number, longitude: number, targetLatitude: number, targetLongitude: number
): number {
  const radians = (value: number) => value * Math.PI / 180;
  const deltaLatitude = radians(targetLatitude - latitude);
  const deltaLongitude = radians(targetLongitude - longitude);
  const haversine = Math.sin(deltaLatitude / 2) ** 2 + Math.cos(radians(latitude))
    * Math.cos(radians(targetLatitude)) * Math.sin(deltaLongitude / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(Math.min(1, haversine))) * 10) / 10;
}

type HistoricalOffering = Pick<Offering, 'year' | 'seriesId' | 'cutoff' | 'comparable'>;
type EstimateStatus = 'above' | 'below' | 'tie' | 'unknown';

interface YearEstimate {
  year: number;
  status: EstimateStatus;
  position: number | null;
  seriesId: string | null;
  margin: string | null;
  earlierUnknown: boolean;
  risky: boolean;
}

export function estimate(score: string, options: string[], years: number[], rows: HistoricalOffering[]) {
  const byYearAndSeries = new Map(
    rows.filter((row) => row.comparable && row.cutoff !== null)
      .map((row) => [`${row.year}:${row.seriesId}`, row.cutoff as string])
  );
  const results: YearEstimate[] = years.map((year) => {
    const comparisons = options.map((seriesId) => {
      const cutoff = byYearAndSeries.get(`${year}:${seriesId}`);
      return cutoff === undefined ? null : compareGrade(score, cutoff);
    });
    const position = comparisons.findIndex((comparison) => comparison !== null && comparison >= 0);
    const hasData = comparisons.some((comparison) => comparison !== null);
    const risky = hasData && !comparisons.some((comparison) => comparison !== null && comparison > 0);
    if (position === -1) {
      return {
        year, status: hasData ? 'below' : 'unknown', position: null, seriesId: null, margin: null,
        earlierUnknown: comparisons.includes(null), risky
      };
    }
    const seriesId = options[position];
    return {
      year, status: comparisons[position] === 0 ? 'tie' : 'above', position: position + 1, seriesId,
      margin: margin(score, byYearAndSeries.get(`${year}:${seriesId}`)!),
      earlierUnknown: comparisons.slice(0, position).includes(null), risky
    };
  });
  return { risky: results.some((year) => year.risky), years: results };
}
