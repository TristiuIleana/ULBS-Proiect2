import Decimal from 'decimal.js';
import type { ApiController } from '../../server/src/api';
import type { Catalog, GeocodedLocation, School, estimate } from '../../server/src/domain';
import type { guide } from '../../server/src/guide';

export type { Catalog, School };
export type PublicCatalog = Awaited<ReturnType<ApiController['catalog']>>;
export type Series = Awaited<ReturnType<ApiController['explore']>>['series'][number];
export type Simulation = ReturnType<typeof estimate>;
export type Guide = typeof guide;

export interface Draft {
  grade: string;
  address: string;
  options: string[];
}

export interface Account extends Omit<Draft, 'grade'> {
  id: string;
  email: string;
  role: 'user' | 'admin';
  grade: string | null;
}

export interface Geocode {
  matched: boolean;
  location: GeocodedLocation | null;
  distances: Record<string, number>;
}

export const initialDraft: Draft = { grade: '8,40', address: '', options: [] };
export const gradeLabel = (value: string | null) => value === null ? '—' : new Decimal(value).toFixed(2).replace('.', ',');
export const searchText = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLowerCase().trim();

export function canonicalGrade(value: string) {
  const score = value.trim().replace(',', '.');
  if (!/^(?:0?[1-9](?:\.\d{1,6})?|10(?:\.0{1,6})?)$/.test(score)) {
    throw new Error('Introdu o medie între 1 și 10, cu cel mult șase zecimale.');
  }
  return score;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function request(path: string, method = 'GET', body?: unknown, signal?: AbortSignal) {
  const response = await fetch('/api' + path, {
    method, signal,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const message = Array.isArray(data?.message) ? data.message.join(' ') : data?.message;
    throw new ApiError(typeof message === 'string' ? message : 'Cererea nu a putut fi finalizată.', response.status);
  }
  return response;
}

export async function api<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  return (await request(path, method, body, signal)).json();
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'A apărut o eroare.';
}
