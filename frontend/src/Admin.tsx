import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, errorMessage } from './api';
import type { Catalog } from './api';
import { Intro, Status } from './ui';

interface ImportHistory {
  id: string;
  origin: string;
  imported_at: string;
  years: number[];
  warnings: string[];
  records: number;
}

interface MappingHistory {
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

function isRecord(input: unknown): input is Record<string, unknown> {
  return input !== null && typeof input === 'object' && !Array.isArray(input);
}

function selectYear(input: unknown, year: number) {
  if (!isRecord(input) || !Array.isArray(input.years) || !input.years.includes(year) || !Array.isArray(input.offerings)) {
    throw new Error('Fișierul trebuie să conțină catalogul JSON pentru anul selectat.');
  }
  const offerings = input.offerings.filter(row => isRecord(row) && row.year === year);
  if (!offerings.length) throw new Error('Fișierul nu conține specializări pentru anul selectat.');
  return {
    ...input, years: [year], offerings,
    sources: Array.isArray(input.sources) ? input.sources.filter(row => isRecord(row) && row.year === year) : []
  };
}

export function AdminScreen({ catalog, refreshCatalog }: {
  catalog: Catalog; refreshCatalog: () => Promise<void>
}) {
  const [history, setHistory] = useState<History | null>(null);
  const [issue, setIssue] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [selectedYear, setSelectedYear] = useState(catalog.years.at(-1) ?? new Date().getFullYear());
  const [selectedCode, setSelectedCode] = useState('');
  const options = catalog.offerings.filter(row => row.year === selectedYear);
  const selected = options.find(row => row.code === selectedCode) ?? options[0];
  const schools = new Map(catalog.schools.map(school => [school.id, school.name]));

  const loadHistory = useCallback(async (signal?: AbortSignal) => {
    const data = await api<History>('/admin/history', 'GET', undefined, signal);
    if (!signal?.aborted) setHistory(data);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadHistory(controller.signal).catch(error => {
      if (!controller.signal.aborted) setIssue(errorMessage(error));
    });
    return () => controller.abort();
  }, [loadHistory]);

  async function importData(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const file = values.get('catalog');
    setIssue('');
    setNotice('');
    setPending(true);
    try {
      if (!(file instanceof File) || !file.size || file.size > 3_900_000) {
        throw new Error('Selectează un fișier JSON de până la 3,9 MB.');
      }
      const input: unknown = JSON.parse(await file.text());
      const payload = selectYear(input, Number(values.get('year')));
      const result = await api<{ records: number; warnings: string[] }>('/admin/import', 'POST', payload);
      setNotice(`${result.records} specializări importate. ${result.warnings.length} mesaje în raport.`);
      form.reset();
      await Promise.all([loadHistory(), refreshCatalog()]);
    } catch (error) { setIssue(errorMessage(error)); }
    finally { setPending(false); }
  }

  async function saveMapping(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    setIssue('');
    setNotice('');
    setPending(true);
    try {
      await api(`/admin/mappings/${selected.year}/${encodeURIComponent(selected.code)}`, 'PATCH',
        { seriesId: form.get('seriesId'), comparable: form.has('comparable') });
      setNotice('Maparea a fost salvată.');
      await Promise.all([loadHistory(), refreshCatalog()]);
    } catch (error) { setIssue(errorMessage(error)); }
    finally { setPending(false); }
  }

  return <>
    <Intro title="Administrare">Verifică importurile oficiale și editează legăturile dintre specializările din ani diferiți.</Intro>
    <Status error={Boolean(issue)}>{issue || notice || (!history ? 'Se încarcă istoricul…' : '')}</Status>
    <div className="split">
      <section className="panel stack">
        <h2>Importuri</h2>
        <form className="stack" onSubmit={importData}>
          <div className="two">
            <label>Anul importat <input type="number" name="year" required min={2000} max={2100}
              defaultValue={catalog.years.at(-1)} /></label>
            <label>Fișier de catalog <input type="file" name="catalog" required accept=".json,application/json" /></label>
          </div>
          <div><button className="primary" disabled={pending}>Importă catalogul</button></div>
        </form>
        {history && <div className="table-wrap">
          <table><thead><tr><th scope="col">Ani</th><th scope="col">Import</th><th scope="col">Specializări</th></tr></thead>
            <tbody>{history.imports.map(item => <tr key={item.id}>
              <td>{item.years.join(', ')}</td><td>{item.origin === 'bundled' ? 'Catalog inițial' : 'Administrator'}
                <p className="muted small">{new Date(item.imported_at).toLocaleString('ro-RO')}</p>
                {!!item.warnings.length && <details><summary>{item.warnings.length} mesaje</summary>
                  <ul>{item.warnings.slice(0, 100).map((warning, index) => <li key={index}>{warning}</li>)}</ul>
                  {item.warnings.length > 100 && <p>Primele 100 de mesaje sunt afișate.</p>}
                </details>}
              </td><td>{item.records}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      </section>
      <section className="panel stack">
        <h2>Mapări între ani</h2>
        <label>Anul ofertei <select aria-label="Anul ofertei" value={selectedYear} onChange={event => {
          setSelectedYear(Number(event.target.value)); setSelectedCode('');
        }}>{catalog.years.toReversed().map(year => <option key={year} value={year}>{year}</option>)}</select></label>
        {selected ? <form key={selected.year + ':' + selected.code} className="stack" onSubmit={saveMapping}>
          <label>Oferta <select aria-label="Oferta" value={selected.code} onChange={event => setSelectedCode(event.target.value)}>
            {options.map(row => <option key={row.code} value={row.code}>{row.code} · {row.name} · {schools.get(row.schoolId)}</option>)}
          </select></label>
          <label>Serie istorică <input name="seriesId" defaultValue={selected.seriesId} required maxLength={250} /></label>
          <label className="inline-check"><input type="checkbox" name="comparable" defaultChecked={selected.comparable} /> Istoric comparabil</label>
          <div><button className="primary" disabled={pending}>Salvează maparea</button></div>
        </form> : <Status>Nu există oferte pentru anul ales.</Status>}
        <div>
          <h3>Istoric modificări</h3>
          {history && !history.mappings.length && <p className="muted small">Nu sunt modificări manuale.</p>}
          {history?.mappings.map((row, index) => <div className="trend-item small" key={row.changed_at + row.year + row.code + index}>
            <strong>{row.year} · {row.code}</strong>
            <span>{row.previous_series} → {row.next_series}</span>
            <span className="muted">{row.next_comparable ? 'Comparabil' : 'Necomparabil'} · {new Date(row.changed_at).toLocaleString('ro-RO')}</span>
          </div>)}
        </div>
      </section>
    </div>
  </>;
}
