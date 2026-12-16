import { Decimal } from 'decimal.js';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { api, canonicalGrade, errorMessage, gradeLabel } from './api';
import type { Catalog, Draft, Geocode, PublicCatalog, Series } from './api';
import { SchoolMap } from './SchoolMap';
import { Icon, Intro, Margin, PageHero, Status } from './ui';

type Props = {
  catalog: Catalog;
  context: string;
  draft: Draft;
  setDraft: (draft: Draft) => void;
  addOption: (id: string) => void;
  navigate: (path: string) => void;
};

function schoolPath(id: string) {
  return '/liceu/' + encodeURIComponent(id);
}

function Baccalaureate({ subjects }: { subjects: Series['latest']['baccalaureate'] }) {
  return <details className="baccalaureate small">
    <summary>Materii Bacalaureat</summary>
    <dl>
      <div>
        <dt>Proba comună obligatorie</dt>
        <dd>{subjects.common}</dd>
      </div>
      {subjects.motherTongue && <div>
        <dt>Proba obligatorie la limba maternă</dt>
        <dd>{subjects.motherTongue}</dd>
      </div>}
      {subjects.compulsory && <>
        <div>
          <dt>Proba obligatorie a profilului</dt>
          <dd>{subjects.compulsory}</dd>
        </div>
        <div>
          <dt>Proba la alegere a profilului și specializării</dt>
          <dd>{subjects.electives.join(', ')}</dd>
        </div>
      </>}
    </dl>
    {subjects.compulsory
      ? <p className="muted">Poți alege o disciplină studiată în liceu.</p>
      : <p>Materiile nu sunt disponibile pentru acest profil.</p>}
    <p className="muted">{subjects.note} <a href="https://www.edu.ro/bacalaureat">Bacalaureat pe edu.ro</a></p>
  </details>;
}

function ChangeSummary({ series, catalog }: { series: Series[]; catalog: Catalog }) {
  const schools = new Map(catalog.schools.map(school => [school.id, school.name]));
  const comparable = series.filter(item => item.trend !== null);
  const sorted = comparable.toSorted((a, b) => new Decimal(a.trend!).comparedTo(b.trend!));
  const biggest = sorted.filter(item => new Decimal(item.trend!).gt(0)).slice(-3).reverse();
  const smallest = sorted.filter(item => new Decimal(item.trend!).lt(0)).slice(0, 3);
  const trend = (title: string, items: Series[]) => <div className="metric">
    <h3>{title}</h3>
    {!items.length && <span className="muted small">Fără variații comparabile.</span>}
    {items.map(item => <div key={item.id} className="trend-item small">
      <a href={schoolPath(item.latest.schoolId)}>{item.latest.name} · {schools.get(item.latest.schoolId)}</a>
      <strong>{new Decimal(item.trend!).gt(0) ? '+' : ''}{gradeLabel(item.trend)}</strong>
      <span className="muted">Ani comparabili: {item.history.filter(row => row.comparable && row.cutoff !== null).map(row => row.year).join(', ')}</span>
    </div>)}
  </div>;
  return <section className="panel stack">
    <h2>Variații {catalog.years.at(0)}–{catalog.years.at(-1)}</h2>
    {trend('Cele mai mari creșteri', biggest)}
    {trend('Cele mai mari scăderi', smallest)}
  </section>;
}

function Compare({ series, catalog }: { series: Series[]; catalog: Catalog }) {
  const [first, setFirst] = useState(catalog.schools[0]?.id ?? '');
  const [second, setSecond] = useState(catalog.schools[1]?.id ?? '');
  function selector(label: string, current: string, change: (id: string) => void) {
    return <label><span className="with-icon"><Icon name="school" />{label}</span><select aria-label={label} value={current} onChange={event => change(event.target.value)}>
      {catalog.schools.map(school => <option key={school.id} value={school.id}>{school.name}</option>)}
    </select></label>;
  }
  function school(id: string) {
    const offerings = series.filter(item => item.latest.schoolId === id);
    return <div className="comparison-school">
      <h3><a href={schoolPath(id)}>{catalog.schools.find(item => item.id === id)?.name}</a></h3>
      {!offerings.length && <p className="muted small">Fără praguri în catalog.</p>}
      {offerings.map(item => <div key={item.id} className="comparison-offer small">
        <span>{item.latest.name}</span>
        <span className="badge comparison-cutoff">{gradeLabel(item.latestCutoff)} {item.cutoffYear !== null && <span className="muted">({item.cutoffYear})</span>}</span>
        <Baccalaureate subjects={item.latest.baccalaureate} />
      </div>)}
    </div>;
  }
  return <section className="panel stack comparison-panel">
    <h2 className="section-heading"><Icon name="compare" />Compară liceele</h2>
    <div className="two comparison-schools">
      <div>{selector('Primul liceu', first, setFirst)}{school(first)}</div>
      <div>{selector('Al doilea liceu', second, setSecond)}{school(second)}</div>
    </div>
  </section>;
}

export function CatalogScreen({ catalog, context, draft, setDraft, addOption, navigate }: Props) {
  const [schoolId, setSchoolId] = useState('');
  const [limit, setLimit] = useState(8);
  const [series, setSeries] = useState<Series[]>([]);
  const [location, setLocation] = useState<Geocode | null>(null);
  const [pending, setPending] = useState(true);
  const [issue, setIssue] = useState('');
  const [locationIssue, setLocationIssue] = useState('');
  const [added, setAdded] = useState('');
  const [query, setQuery] = useState(() => {
    let score = '';
    try { score = canonicalGrade(draft.grade); } catch { /* A saved profile can omit its grade. */ }
    return { score, address: draft.address };
  });
  const schoolNames = useMemo(() => new Map(catalog.schools.map(school => [school.id, school.name])), [catalog.schools]);

  useEffect(() => {
    const controller = new AbortController();
    setPending(true);
    setIssue('');
    setLocationIssue('');
    setLocation(null);
    const route = query.score ? '/explore?grade=' + encodeURIComponent(query.score) : '/explore';
    api<{ series: Series[] }>(route, 'GET', undefined, controller.signal).then(result => {
      if (!controller.signal.aborted) setSeries(result.series);
    }).catch(error => {
      if (!controller.signal.aborted) setIssue(errorMessage(error));
    }).finally(() => {
      if (!controller.signal.aborted) setPending(false);
    });
    if (query.address) {
      api<Geocode>('/geocode', 'POST', { address: query.address }, controller.signal).then(result => {
        if (!controller.signal.aborted) setLocation(result);
      }).catch(error => {
        if (!controller.signal.aborted) setLocationIssue(errorMessage(error));
      });
    }
    return () => controller.abort();
  }, [query]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdded('');
    try {
      const score = canonicalGrade(draft.grade);
      setLimit(8);
      setQuery({ score, address: draft.address.trim() });
    } catch (error) { setIssue(errorMessage(error)); }
  }

  const entries = series.filter(item => !schoolId || item.latest.schoolId === schoolId);
  const distanceNote = location?.location?.precision === 'street' ? 'Punct aproximativ la nivel de stradă.' :
    location?.location?.precision === 'locality' ? 'Punct aproximativ la nivel de localitate.' : '';
  return <>
    <PageHero title="Unde intru cu media mea?" icon="school" context={context}
      description="Compară mediile ultimilor admiși, vezi liceele din Sibiu pe hartă și adaugă specializările preferate în simulator.">
      <form className="search" onSubmit={search}>
        <label><span className="with-icon"><Icon name="calculate" />Media ta</span> <input name="grade" value={draft.grade}
          inputMode="decimal" placeholder="8,40" required onChange={event => setDraft({ ...draft, grade: event.target.value })} /></label>
        <label><span className="with-icon"><Icon name="pin" />Adresă pentru distanță</span> <input name="address" value={draft.address}
          placeholder="Stradă, număr, localitate" maxLength={400} onChange={event => setDraft({ ...draft, address: event.target.value })} /></label>
        <label><span className="with-icon"><Icon name="filter" />Liceu</span> <select aria-label="Liceu" value={schoolId}
          onChange={event => { setSchoolId(event.target.value); setLimit(8); }}>
          <option value="">Toate liceele</option>
          {catalog.schools.map(school => <option key={school.id} value={school.id}>{school.name}</option>)}
        </select></label>
        <button className="primary with-icon"><Icon name="search" />Arată rezultatele</button>
      </form>
    </PageHero>
    <Status error={Boolean(issue)}>{issue || added}</Status>
    <div className="split">
      <section className="stack" aria-label="Specializări">
        <div className="row results-heading"><h2 className="section-heading"><Icon name="list" />Specializări</h2>
          <span className="muted small"><span className="badge">{entries.length} rezultate</span> · ordonate după ultimul prag publicat</span>
        </div>
        <Status>{pending ? 'Se încarcă specializările…' : !issue && !entries.length ? 'Nu sunt specializări în catalog pentru selecția ta.' : ''}</Status>
        <div className="results" aria-busy={pending}>
          {entries.slice(0, limit).map(item => {
            const distance = location?.distances[item.latest.schoolId];
            const selected = draft.options.includes(item.id);
            return <article className="result" key={item.id}>
              <div className="result-header">
                <div>
                  <h3>{item.latest.name}</h3>
                  <a className="with-icon" href={schoolPath(item.latest.schoolId)}><Icon name="school" />{schoolNames.get(item.latest.schoolId)}</a>
                  <p><span className="badge result-details">{[item.latest.profile, item.latest.language,
                    item.latest.bilingual && 'bilingv ' + item.latest.bilingual,
                    distance !== undefined && distance.toLocaleString('ro', { maximumFractionDigits: 1 }) + ' km'
                  ].filter(Boolean).join(' · ')}</span></p>
                </div>
                <button className="with-icon result-action" type="button" disabled={selected || draft.options.length >= 150} onClick={() => {
                  addOption(item.id);
                  setAdded('Specializarea a fost adăugată în simulator.');
                }}><Icon name={selected ? 'check' : 'plus'} /><span>
                  {!selected && <span className="visually-hidden">{'+ '}</span>}În simulator
                </span></button>
              </div>
              <div className="table-wrap">
                <table><thead><tr><th scope="col">An</th><th scope="col">Ultima medie</th><th scope="col">Marjă</th><th scope="col">Locuri</th></tr></thead>
                  <tbody>{item.history.toReversed().map(row => <tr key={row.year + ':' + row.code}>
                    <td>{row.year}</td><td>{gradeLabel(row.cutoff)}</td>
                    <td><Margin value={row.margin} comparable={row.comparable} measured={Boolean(query.score)} /></td>
                    <td>{row.seats ?? '—'}</td>
                  </tr>)}</tbody>
                </table>
              </div>
              {item.trend === null
                ? <p className="result-meta warning with-icon"><Icon name="warning" />Istoric insuficient pentru comparație.</p>
                : <p className="result-meta with-icon"><Icon name="chart" /><span>Istoric: {gradeLabel(item.min)} – {gradeLabel(item.max)} · Tendință {new Decimal(item.trend).gt(0) ? '+' : ''}{gradeLabel(item.trend)}</span></p>}
              <div className="result-meta"><Baccalaureate subjects={item.latest.baccalaureate} /></div>
            </article>;
          })}
        </div>
        {entries.length > limit && <div><button onClick={() => setLimit(value => value + 8)}>Arată mai multe specializări</button></div>}
      </section>
      <aside className="stack" aria-label="Hartă și comparații">
        <section className="panel stack">
          <h2 className="section-heading"><Icon name="pin" />Harta liceelor</h2>
          <SchoolMap schools={catalog.schools} location={location?.location ?? null} selectedSchoolId={schoolId} navigate={navigate} />
          <p className="map-legend muted small">{location?.matched
            ? `Distanțe în linie dreaptă de la ${query.address}. ${distanceNote}`
            : 'Introdu o adresă ca să vezi distanțele în linie dreaptă.'}</p>
          <Status error={Boolean(locationIssue)}>{locationIssue || (location && !location.matched
            ? 'Adresa nu a fost găsită în indexul local. Încearcă să adaugi localitatea.' : '')}</Status>
        </section>
        <Compare series={series} catalog={catalog} />
        <ChangeSummary series={series} catalog={catalog} />
      </aside>
    </div>
  </>;
}

export function SchoolScreen({ catalog, id, draft, addOption }: {
  catalog: PublicCatalog; id: string; draft: Draft; addOption: (id: string) => void
}) {
  const school = catalog.schools.find(item => item.id === id);
  if (!school) return <Intro title="Liceul nu a fost găsit"><a href="/">Înapoi la catalog</a></Intro>;
  const offerings = catalog.offerings.filter(row => row.schoolId === school.id)
    .toSorted((left, right) => right.year - left.year || left.name.localeCompare(right.name, 'ro'));
  return <>
    <Intro title={school.name}>{school.address || 'Adresă indisponibilă'} · <a href="/">Înapoi la catalog</a></Intro>
    <section className="panel stack">
      <h2>Specializări și medii pe ani</h2>
      {!offerings.length ? <Status>Rapoartele de repartizare nu includ specializări pentru acest liceu.</Status> :
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">An</th><th scope="col">Cod</th><th scope="col">Specializare</th>
            <th scope="col">Profil și limbi</th><th scope="col">Locuri</th><th scope="col">Ultima medie</th><th scope="col">Simulator</th></tr></thead>
          <tbody>{offerings.map(row => <tr key={row.year + ':' + row.code}>
            <td>{row.year}</td><td>{row.code}</td><td>{row.name}</td>
            <td>{[row.profile, row.language, row.bilingual && 'bilingv ' + row.bilingual].filter(Boolean).join(' · ') || '—'}
              <Baccalaureate subjects={row.baccalaureate} />
            </td>
            <td>{row.seats ?? '—'}</td>
            <td>{gradeLabel(row.cutoff)} {!row.comparable && <span className="badge uncertain">Incert</span>}</td>
            <td><button disabled={draft.options.includes(row.seriesId) || draft.options.length >= 150} onClick={() => addOption(row.seriesId)}>
              {draft.options.includes(row.seriesId) ? 'În simulator' : 'Adaugă'}
            </button></td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  </>;
}
