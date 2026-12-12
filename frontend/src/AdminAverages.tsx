import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { AdminPanelProps, ImportHistory } from './Admin';
import { canonicalGrade, errorMessage, gradeLabel, searchText } from './api';
import { Icon, PageHero, Status } from './ui';

interface ImportReport {
  records: number;
  warnings: string[];
}

interface ImportPreview extends ImportReport {
  added: number;
  updated: number;
  unchanged: number;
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
  const schoolIds = new Set(offerings.map(row => row.schoolId));
  return {
    ...input, years: [year], offerings,
    schools: Array.isArray(input.schools) ? input.schools.filter(row => isRecord(row) && schoolIds.has(row.id)) : input.schools,
    sources: Array.isArray(input.sources) ? input.sources.filter(row => isRecord(row) && row.year === year) : input.sources
  };
}

function Warnings({ messages }: { messages: string[] }) {
  if (!messages.length) return null;
  return <details>
    <summary>{messages.length} mesaje în raport</summary>
    <ul>{messages.slice(0, 100).map((text, index) => <li key={index}>{text}</li>)}</ul>
    {messages.length > 100 && <p>Primele 100 de mesaje sunt afișate.</p>}
  </details>;
}

function Imports({ imports }: { imports: ImportHistory[] }) {
  return <section className="panel stack">
    <h2>Istoric importuri</h2>
    {!imports.length ? <p className="muted small">Nu există importuri înregistrate.</p> :
      <div className="settings-list">{imports.map(item => <article key={item.id}>
        <strong>{item.origin === 'bundled' ? 'Catalog inițial' : 'Import administrator'}</strong>
        <p className="muted small">{item.years.join(', ')} · {item.records} oferte · {new Date(item.imported_at).toLocaleString('ro-RO')}</p>
        <Warnings messages={item.warnings} />
      </article>)}</div>}
  </section>;
}

function AdminInvitation({ requestAdmin }: Pick<AdminPanelProps, 'requestAdmin'>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [invitation, setInvitation] = useState<{ code: string; expiresAt: string } | null>(null);
  const [email, setEmail] = useState('');
  const [issue, setIssue] = useState('');
  const [pending, setPending] = useState(false);

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIssue('');
    setPending(true);
    try {
      const result = await requestAdmin<{ code: string; expiresAt: string }>(
        '/admin/invitations', 'POST', { email });
      setInvitation(result);
    } catch (error) {
      setIssue(errorMessage(error));
    } finally { setPending(false); }
  }

  return <>
    <button className="with-icon" onClick={() => dialog.current?.showModal()}><Icon name="invite" />Invită un administrator</button>
    <dialog ref={dialog} aria-labelledby="admin-invite-title" onCancel={event => {
      if (pending) event.preventDefault();
    }} onClose={() => {
      setInvitation(null);
      setEmail('');
      setIssue('');
    }}>
      <div className="stack">
        <h2 id="admin-invite-title">Invită un administrator</h2>
        {invitation ? <div className="stack" aria-live="polite">
          <label>Cod de invitație <input readOnly value={invitation.code}
            onFocus={event => event.currentTarget.select()} /></label>
          <p>Trimite codul la adresa invitată. Expiră la {new Date(invitation.expiresAt).toLocaleString('ro-RO')}.</p>
        </div> : <form className="stack" onSubmit={invite}>
          <label>E-mail cu @admin <input type="email" value={email} required maxLength={254}
            onChange={event => setEmail(event.target.value)} /></label>
          <Status error>{issue}</Status>
          <div><button className="primary" disabled={pending}>
            {pending ? 'Se generează…' : 'Generează codul'}
          </button></div>
        </form>}
        <div><button disabled={pending} onClick={() => dialog.current?.close()}>Închide</button></div>
      </div>
    </dialog>
  </>;
}

export function AdminAverages({ catalog, history, pending, save, requestAdmin }: AdminPanelProps) {
  const [yearFilter, setYearFilter] = useState('');
  const [schoolFilter, setSchoolFilter] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [editIssue, setEditIssue] = useState('');
  const [yearIssue, setYearIssue] = useState('');
  const [importIssue, setImportIssue] = useState('');
  const [checking, setChecking] = useState(false);
  const [yearBeingAdded, setYearBeingAdded] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ year: number; body: unknown; result: ImportPreview } | null>(null);
  const yearDialog = useRef<HTMLDialogElement>(null);
  const importDialog = useRef<HTMLDialogElement>(null);
  const importForm = useRef<HTMLFormElement>(null);
  const schoolNames = new Map(catalog.schools.map(school => [school.id, school.name]));
  const search = searchText(query).split(' ').filter(Boolean);
  const offerings = catalog.offerings.filter(row =>
    (!yearFilter || row.year === Number(yearFilter)) && (!schoolFilter || row.schoolId === schoolFilter) &&
    search.every(term => searchText([schoolNames.get(row.schoolId), row.name, row.code].join(' ')).includes(term))
  ).sort((a, b) => b.year - a.year || a.code.localeCompare(b.code, 'ro', { numeric: true }));

  function stopEditing() {
    setEditing(null);
    setEditIssue('');
  }

  async function editResults(event: FormEvent<HTMLFormElement>, year: number, code: string) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const enteredCutoff = String(values.get('cutoff') ?? '').trim();
    const enteredSeats = String(values.get('seats') ?? '');
    setEditIssue('');
    setMessage('');
    try {
      await save('/admin/offerings/' + year + '/' + encodeURIComponent(code), 'PATCH',
        { cutoff: enteredCutoff ? canonicalGrade(enteredCutoff) : null, seats: enteredSeats === '' ? null : Number(enteredSeats) });
      stopEditing();
      setMessage('Oferta ' + year + ' · ' + code + ' a fost actualizată.');
    } catch (error) {
      setEditIssue(errorMessage(error));
    }
  }

  async function addYear(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const year = Number(new FormData(event.currentTarget).get('year'));
    setYearIssue('');
    setMessage('');
    try {
      await save('/admin/years', 'POST', { year });
      setYearFilter(String(year));
      stopEditing();
      yearDialog.current?.close();
      setMessage('Anul ' + year + ' a fost adăugat. Poți importa oferta anuală.');
    } catch (error) {
      setYearIssue(errorMessage(error));
    }
  }

  function resetImport() {
    setPreview(null);
    setImportIssue('');
  }

  async function checkImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const file = values.get('catalog');
    const year = Number(values.get('year'));
    resetImport();
    setChecking(true);
    try {
      if (!(file instanceof File) || !file.size || file.size > 3_900_000) {
        throw new Error('Selectează un fișier JSON de până la 3,9 MB.');
      }
      let input: unknown;
      try { input = JSON.parse(await file.text()); }
      catch { throw new Error('Fișierul nu conține JSON valid.'); }
      const body = selectYear(input, year);
      const result = await requestAdmin<ImportPreview>('/admin/import/preview', 'POST', body);
      setPreview({ year, body, result });
    } catch (error) {
      setImportIssue(errorMessage(error));
    } finally { setChecking(false); }
  }

  async function applyImport() {
    if (!preview) return;
    setImportIssue('');
    setMessage('');
    try {
      const result = await save<ImportReport>('/admin/import', 'POST', preview.body);
      setYearFilter(String(preview.year));
      stopEditing();
      setMessage('Importul pentru ' + preview.year + ' a fost aplicat. Oferte procesate: ' + result.records + '.');
      importDialog.current?.close();
    } catch (error) {
      setImportIssue(errorMessage(error));
    }
  }

  const importBusy = pending || checking;
  return <div className="admin-body">
    <PageHero title="Medii și locuri" icon="shield" context="Administrare"
      description="Consultă și actualizează oferta pe ani de admitere." />
    <section className="panel stack admin-offers">
      <div className="row card-heading"><h2 className="section-heading"><Icon name="list" />Oferte de admitere</h2>
        <div className="controls admin-actions">
          <AdminInvitation requestAdmin={requestAdmin} />
          <button className="with-icon" disabled={pending} onClick={() => {
            setYearIssue('');
            setYearBeingAdded(Math.min(2100, (catalog.years.at(-1) ?? new Date().getFullYear()) + 1));
            yearDialog.current?.showModal();
          }}><Icon name="calendar" />Adaugă an</button>
          <button className="primary with-icon" disabled={pending} onClick={() => {
            resetImport();
            if (importForm.current) {
              importForm.current.reset();
              const field = importForm.current.elements.namedItem('year') as HTMLSelectElement;
              field.value = yearFilter || String(catalog.years.at(-1));
            }
            importDialog.current?.showModal();
          }}><Icon name="upload" />Importă catalog anual</button>
        </div>
      </div>
      <div className="admin-filters">
        <label><span className="with-icon"><Icon name="search" />Caută în catalog</span> <input type="search" value={query} disabled={pending}
          placeholder="Liceu, specializare sau cod" onChange={event => { setQuery(event.target.value); stopEditing(); }} /></label>
        <label><span className="with-icon"><Icon name="filter" />Liceu</span> <select value={schoolFilter} disabled={pending}
          onChange={event => { setSchoolFilter(event.target.value); stopEditing(); }}>
          <option value="">Toate liceele</option>
          {catalog.schools.map(school => <option key={school.id} value={school.id}>{school.name}</option>)}
        </select></label>
        <label><span className="with-icon"><Icon name="calendar" />An</span> <select value={yearFilter} disabled={pending}
          onChange={event => { setYearFilter(event.target.value); stopEditing(); }}>
          <option value="">Toți anii</option>
          {catalog.years.toReversed().map(year => <option key={year} value={year}>{year}</option>)}
        </select></label>
      </div>
      <p className="offer-count" role="status"><span className="badge with-icon"><Icon name="list" />{offerings.length} din {catalog.offerings.length} oferte</span></p>
      <Status>{message}</Status>
      <Status error>{editIssue}</Status>
      <p className="admin-table-hint muted small">Derulează tabelul pentru a vedea mediile, locurile și acțiunile.</p>
      <div className="table-wrap annual-scroll" role="region" aria-label="Oferte de admitere" tabIndex={0}>
        <table className="annual-table"><thead><tr>
          <th scope="col">An</th><th scope="col">Cod</th><th scope="col">Liceu</th><th scope="col">Specializare</th>
          <th scope="col">Ultima medie</th><th scope="col">Locuri</th><th scope="col">Acțiuni</th>
        </tr></thead><tbody>
          {!offerings.length && <tr><td colSpan={7}>Nu există oferte pentru filtrele selectate.</td></tr>}
          {offerings.map(row => {
            const key = row.year + ':' + row.code;
            const label = row.year + ' · ' + row.code + ' · ' + row.name;
            const active = editing === key;
            return <tr key={key}>
              <td>{row.year}</td><td>{row.code}</td><td>{schoolNames.get(row.schoolId)}</td><td>{row.name}</td>
              <td>{active ? <input form="annual-result" name="cutoff" inputMode="decimal" maxLength={9}
                aria-label={'Ultima medie · ' + label} defaultValue={row.cutoff?.replace('.', ',') ?? ''} autoFocus /> : gradeLabel(row.cutoff)}</td>
              <td>{active ? <input form="annual-result" name="seats" type="number" min={0} max={10000}
                aria-label={'Locuri · ' + label} defaultValue={row.seats ?? ''} /> : row.seats ?? '—'}</td>
              <td>{active ? <form id="annual-result" className="controls" onSubmit={event => editResults(event, row.year, row.code)}>
                <button className="primary" disabled={pending}>Salvează</button>
                <button type="button" disabled={pending} onClick={stopEditing}>Anulează</button>
              </form> : <button className="with-icon" disabled={pending} aria-label={'Editează · ' + label}
                onClick={() => { stopEditing(); setEditing(key); }}><Icon name="edit" />Editează</button>}</td>
            </tr>;
          })}
        </tbody></table>
      </div>
    </section>
    <Imports imports={history.imports} />

    <dialog ref={yearDialog} aria-labelledby="admin-year-title" onCancel={event => { if (pending) event.preventDefault(); }}>
      <form className="stack" onSubmit={addYear}>
        <h2 id="admin-year-title">Adaugă an de admitere</h2>
        <label>An <input name="year" type="number" min={2000} max={2100} required
          value={yearBeingAdded ?? ''} onChange={event => {
            setYearBeingAdded(event.target.value === '' ? null : event.target.valueAsNumber);
          }} /></label>
        <Status error>{yearIssue}</Status>
        <div className="controls"><button className="primary" disabled={pending}>Adaugă anul</button>
          <button type="button" disabled={pending} onClick={() => yearDialog.current?.close()}>Anulează</button></div>
      </form>
    </dialog>
    <dialog ref={importDialog} aria-labelledby="admin-import-title" onClose={resetImport}
      onCancel={event => { if (importBusy) event.preventDefault(); }}>
      <form ref={importForm} className="stack" onSubmit={checkImport} onChange={resetImport}>
        <h2 id="admin-import-title">Importă catalog anual</h2>
        <div className="two">
          <label>An <select name="year" disabled={importBusy} required>
            {catalog.years.toReversed().map(year => <option key={year} value={year}>{year}</option>)}
          </select></label>
          <label>Fișier de catalog <input type="file" name="catalog" required disabled={importBusy}
            accept=".json,application/json" /></label>
        </div>
        <Status error={Boolean(importIssue)}>{importIssue || (checking ? 'Se verifică fișierul…' : '')}</Status>
        {preview && <div className="stack" role="status">
          <p>Oferte noi: {preview.result.added} · Actualizate: {preview.result.updated} · Identice: {preview.result.unchanged}</p>
          <Warnings messages={preview.result.warnings} />
        </div>}
        <div className="controls"><button disabled={importBusy}>Verifică fișierul</button>
          {preview && <button className="primary" type="button" disabled={importBusy} onClick={applyImport}>Aplică importul</button>}
          <button type="button" disabled={importBusy} onClick={() => importDialog.current?.close()}>Închide</button></div>
      </form>
    </dialog>
  </div>;
}
