import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, api, errorMessage } from './api';
import type { Account, Catalog } from './api';
import { AdminAverages } from './AdminAverages';
import { AdminSchools } from './AdminSchools';
import { Intro, Status } from './ui';

export const adminPaths = {
  login: '/administrare/autentificare',
  averages: '/administrare',
  schools: '/administrare/licee'
};

export interface ImportHistory {
  id: string;
  origin: string;
  imported_at: string;
  years: number[];
  warnings: string[];
  records: number;
}

export interface MappingHistory {
  changed_at: string;
  year: number;
  code: string;
  previous_series: string;
  next_series: string;
  previous_comparable: boolean;
  next_comparable: boolean;
}

interface History {
  imports: ImportHistory[];
  mappings: MappingHistory[];
}

export interface AdminPanelProps {
  catalog: Catalog;
  history: History;
  pending: boolean;
  save: <T>(path: string, method: 'POST' | 'PATCH', body: unknown) => Promise<T>;
  requestAdmin: <T>(path: string, method: 'POST', body: unknown) => Promise<T>;
}

export function AdminLogin({ onLogin }: { onLogin: (user: Account) => void }) {
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [issue, setIssue] = useState('');

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setPending(true);
    setIssue('');
    try {
      const session = await api<{ user: Account }>('/admin/login', 'POST',
        { email: values.get('email'), password: values.get('password') });
      form.reset();
      onLogin(session.user);
    } catch (error) {
      setIssue(errorMessage(error));
    } finally { setPending(false); }
  }

  return <section className="admin-login">
    <Intro title="Autentificare administrator">Intră cu un cont de administrator pentru a gestiona catalogul de admitere.</Intro>
    <form className="panel stack" onSubmit={login}>
      <label>E-mail <input type="email" name="email" autoComplete="username" required maxLength={254} /></label>
      <label>Parolă <input type={showPassword ? 'text' : 'password'} name="password"
        autoComplete="current-password" required maxLength={200} /></label>
      <label className="inline-check"><input type="checkbox" checked={showPassword}
        onChange={event => setShowPassword(event.target.checked)} /> Afișează parola</label>
      <Status error>{issue}</Status>
      <div><button className="primary" disabled={pending}>{pending ? 'Se verifică…' : 'Intră în panoul Admin'}</button></div>
    </form>
  </section>;
}

export function AdminScreen({ view, refreshCatalog, onSessionLost }: {
  view: 'averages' | 'schools';
  refreshCatalog: () => Promise<void>;
  onSessionLost: () => void;
}) {
  const [data, setData] = useState<{ catalog: Catalog; history: History } | null>(null);
  const [issue, setIssue] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const [stale, setStale] = useState(false);

  const handleAccess = useCallback((error: unknown) => {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) onSessionLost();
  }, [onSessionLost]);

  const load = useCallback(async (signal?: AbortSignal) => {
    const [catalog, history] = await Promise.all([
      api<Catalog>('/admin/catalog', 'GET', undefined, signal),
      api<History>('/admin/history', 'GET', undefined, signal)
    ]);
    if (!signal?.aborted) setData({ catalog, history });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setIssue('');
    void Promise.all([
      load(controller.signal),
      attempt > 0 ? refreshCatalog() : undefined
    ]).then(() => {
      if (!controller.signal.aborted) setStale(false);
    }).catch(error => {
      if (controller.signal.aborted) return;
      handleAccess(error);
      setIssue(errorMessage(error));
    });
    return () => controller.abort();
  }, [attempt, handleAccess, load, refreshCatalog]);

  async function requestAdmin<T>(path: string, method: 'POST' | 'PATCH', body: unknown) {
    try {
      return await api<T>(path, method, body);
    } catch (error) {
      handleAccess(error);
      throw error;
    }
  }

  async function save<T>(path: string, method: 'POST' | 'PATCH', body: unknown) {
    setPending(true);
    setIssue('');
    try {
      const value = await requestAdmin<T>(path, method, body);
      try {
        await Promise.all([load(), refreshCatalog()]);
        setStale(false);
      } catch (error) {
        handleAccess(error);
        setStale(true);
        setIssue('Modificarea a fost salvată. Datele nu s-au putut reîncărca. ' + errorMessage(error));
      }
      return value;
    } finally { setPending(false); }
  }

  const props = data && { ...data, pending: pending || stale, save, requestAdmin };
  return <>
    <Status error={Boolean(issue)}>{issue || (!data ? 'Se încarcă datele catalogului…' : '')}</Status>
    {issue && <div className="admin-retry"><button onClick={() => setAttempt(value => value + 1)}>Reîncarcă datele</button></div>}
    {props && (view === 'schools' ? <AdminSchools {...props} /> : <AdminAverages {...props} />)}
  </>;
}
