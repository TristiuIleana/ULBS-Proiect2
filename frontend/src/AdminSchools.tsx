import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Offering } from '../../server/src/domain';
import type { AdminPanelProps, MappingHistory } from './Admin';
import { errorMessage, searchText } from './api';
import type { School } from './api';
import { SchoolMap } from './SchoolMap';
import { Intro, Status } from './ui';

const keyFor = (offering: Pick<Offering, 'year' | 'code'>) => offering.year + ':' + offering.code;
const coordinateLabel = (value: number) => value.toLocaleString('ro-RO', { maximumFractionDigits: 7 });

function SchoolForm({ school, pending, save, onSaved, onCancel }: {
  school?: School; pending: boolean; save: AdminPanelProps['save'];
  onSaved: (school: School) => void; onCancel: () => void;
}) {
  const [issue, setIssue] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const coordinate = (name: string) => {
      const value = values.get(name);
      return value === '' || value === null ? null : Number(value);
    };
    setIssue('');
    try {
      const result = await save<School>('/admin/schools' + (school ? '/' + encodeURIComponent(school.id) : ''),
        school ? 'PATCH' : 'POST',
        { name: values.get('name'), address: values.get('address'), latitude: coordinate('latitude'), longitude: coordinate('longitude') });
      onSaved(result);
    } catch (error) {
      setIssue(errorMessage(error));
    }
  }

  return <form className="panel stack" onSubmit={submit}>
    <h2>{school ? 'Datele liceului' : 'Liceu nou'}</h2>
    <label>Denumire <input name="name" defaultValue={school?.name} required maxLength={250} /></label>
    <label>Adresă <input name="address" defaultValue={school?.address} required maxLength={400} /></label>
    <div className="two">
      <label>Latitudine <input type="number" name="latitude" step="any" min={-90} max={90} defaultValue={school?.latitude ?? ''} /></label>
      <label>Longitudine <input type="number" name="longitude" step="any" min={-180} max={180} defaultValue={school?.longitude ?? ''} /></label>
    </div>
    <Status error>{issue}</Status>
    <div className="controls"><button className="primary" disabled={pending}>Salvează liceul</button>
      {!school && <button type="button" disabled={pending} onClick={onCancel}>Anulează</button>}</div>
  </form>;
}

function OfferingForm({ school, offering, years, pending, save, onSaved, onCancel }: {
  school: School; offering?: Offering; years: number[]; pending: boolean; save: AdminPanelProps['save'];
  onSaved: (key: string) => void; onCancel: () => void;
}) {
  const [issue, setIssue] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const year = offering?.year ?? Number(values.get('year'));
    const code = offering?.code ?? String(values.get('code') ?? '').trim();
    const key = keyFor({ year, code });
    const details = {
      name: values.get('name'), language: values.get('language'),
      seriesId: String(values.get('seriesId') ?? '').trim() || key,
      comparable: values.has('comparable')
    };
    setIssue('');
    try {
      if (offering) {
        await save('/admin/offerings/' + year + '/' + encodeURIComponent(code) + '/details', 'PATCH', details);
      } else {
        await save('/admin/offerings', 'POST', { ...details, year, code, schoolId: school.id });
      }
      onSaved(key);
    } catch (error) {
      setIssue(errorMessage(error));
    }
  }

  return <form className="stack" onSubmit={submit}>
    <div className="two">
      <label>An {offering ? <input value={offering.year} readOnly /> :
        <select name="year" required>{years.toReversed().map(year => <option key={year} value={year}>{year}</option>)}</select>}
      </label>
      <label>Cod <input name="code" defaultValue={offering?.code} required maxLength={80} readOnly={Boolean(offering)} /></label>
    </div>
    <div className="two">
      <label>Specializare <input name="name" defaultValue={offering?.name} required maxLength={500} /></label>
      <label>Limba de predare <input name="language" defaultValue={offering?.language} required maxLength={250} /></label>
    </div>
    <label>Serie istorică <input name="seriesId" defaultValue={offering?.seriesId}
      maxLength={250} required={Boolean(offering)} placeholder="Exemplu 2026:101" /></label>
    <label className="inline-check"><input name="comparable" type="checkbox" defaultChecked={offering?.comparable} /> Istoric comparabil</label>
    <Status error>{issue}</Status>
    <div className="controls"><button className="primary" disabled={pending}>Salvează specializarea</button>
      {!offering && <button type="button" disabled={pending} onClick={onCancel}>Anulează</button>}</div>
  </form>;
}

function MappingLog({ entries }: { entries: MappingHistory[] }) {
  return <div><h3>Istoric modificări ale mapărilor</h3>
    {!entries.length ? <p className="muted small">Nu sunt modificări manuale pentru acest liceu.</p> :
      <div className="settings-list">{entries.map((row, index) => <div key={row.changed_at + keyFor(row) + index}>
        <strong>{row.year} · {row.code}</strong>
        <p>{row.previous_series} → {row.next_series}</p>
        <p className="muted small">{row.next_comparable ? 'Comparabil' : 'Necomparabil'} · {new Date(row.changed_at).toLocaleString('ro-RO')}</p>
      </div>)}</div>}
  </div>;
}

export function AdminSchools({ catalog, history, pending, save }: AdminPanelProps) {
  const [search, setSearch] = useState('');
  const [schoolId, setSchoolId] = useState(() =>
    catalog.schools.find(school => searchText(school.name).includes('brukenthal'))?.id ?? catalog.schools[0]?.id ?? '');
  const [offeringKey, setOfferingKey] = useState('');
  const [addingSchool, setAddingSchool] = useState(false);
  const [addingOffering, setAddingOffering] = useState(false);
  const [schoolNotice, setSchoolNotice] = useState('');
  const [offeringNotice, setOfferingNotice] = useState('');
  const matches = catalog.schools.filter(school => searchText(school.name + ' ' + school.address).includes(searchText(search)));
  const selectedSchool = addingSchool ? undefined : matches.find(school => school.id === schoolId) ?? matches[0];
  const mapSchools = useMemo(() => selectedSchool ? [selectedSchool] : [], [selectedSchool]);
  const schoolOffers = selectedSchool ? catalog.offerings.filter(row => row.schoolId === selectedSchool.id)
    .sort((a, b) => b.year - a.year || a.code.localeCompare(b.code, 'ro', { numeric: true })) : [];
  const selectedOffering = schoolOffers.find(row => keyFor(row) === offeringKey) ?? schoolOffers[0];
  const selectedKeys = new Set(schoolOffers.map(keyFor));

  function resetEditor() {
    setAddingSchool(false);
    setAddingOffering(false);
    setOfferingKey('');
    setSchoolNotice('');
    setOfferingNotice('');
  }

  return <div className="admin-body">
    <Intro title="Licee și specializări">Actualizează datele liceelor, poziția pe hartă și legăturile dintre ofertele anuale.</Intro>
    <section className="panel stack">
      <div className="panel-title"><h2>Unități de învățământ</h2>
        <button disabled={pending} onClick={() => { resetEditor(); setAddingSchool(true); }}>Adaugă liceu</button></div>
      <label>Caută liceu <input type="search" value={search} disabled={pending} placeholder="Denumire sau localitate"
        onChange={event => { setSearch(event.target.value); resetEditor(); }} /></label>
      <label>Liceu <select value={selectedSchool?.id ?? ''} disabled={pending || !matches.length}
        onChange={event => { setSchoolId(event.target.value); resetEditor(); }}>
        {!selectedSchool && <option value="">{addingSchool ? 'Liceu nou' : 'Niciun liceu găsit'}</option>}
        {matches.map(school => <option key={school.id} value={school.id}>{school.name}</option>)}
      </select></label>
    </section>
    <Status>{schoolNotice}</Status>
    {(addingSchool || selectedSchool) && <div className="split">
      <SchoolForm key={selectedSchool?.id ?? 'new-school'} school={selectedSchool} pending={pending} save={save}
        onCancel={resetEditor} onSaved={school => {
          setSearch('');
          setSchoolId(school.id);
          if (addingSchool) resetEditor();
          setSchoolNotice('Liceul a fost salvat.');
        }} />
      <section className="panel stack">
        <h2>Poziție pe hartă</h2>
        <SchoolMap schools={mapSchools} location={null} />
        <p className="muted small">{selectedSchool?.latitude != null && selectedSchool.longitude != null ?
          'Lat. ' + coordinateLabel(selectedSchool.latitude) + ' · Long. ' + coordinateLabel(selectedSchool.longitude) :
          'Liceul selectat nu are coordonate salvate.'}</p>
      </section>
    </div>}
    {selectedSchool && <section className="panel stack">
      <div className="panel-title"><h2>Specializări și mapări între ani</h2>
        <button disabled={pending} onClick={() => { setOfferingNotice(''); setAddingOffering(true); }}>Adaugă specializare</button>
      </div>
      <label>Ofertă anuală <select value={addingOffering ? '' : (selectedOffering ? keyFor(selectedOffering) : '')}
        disabled={pending || !schoolOffers.length}
        onChange={event => { setOfferingKey(event.target.value); setAddingOffering(false); setOfferingNotice(''); }}>
        {(addingOffering || !schoolOffers.length) && <option value="">{addingOffering ? 'Ofertă nouă' : 'Nicio ofertă'}</option>}
        {schoolOffers.map(row => <option key={keyFor(row)} value={keyFor(row)}>{row.year} · {row.code} · {row.name}</option>)}
      </select></label>
      {!addingOffering && !selectedOffering ? <p className="muted small">Nu există specializări pentru liceul selectat.</p> :
        <OfferingForm key={selectedOffering && !addingOffering ? keyFor(selectedOffering) : 'new-offering'}
          school={selectedSchool} offering={addingOffering ? undefined : selectedOffering}
          years={catalog.years} pending={pending} save={save}
          onCancel={() => setAddingOffering(false)} onSaved={key => {
            setOfferingKey(key);
            setAddingOffering(false);
            setOfferingNotice('Specializarea a fost salvată.');
          }} />}
      <Status>{offeringNotice}</Status>
      <MappingLog entries={history.mappings.filter(row => selectedKeys.has(keyFor(row)))} />
    </section>}
  </div>;
}
