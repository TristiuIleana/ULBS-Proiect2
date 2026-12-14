import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { api, canonicalGrade, errorMessage, request } from './api';
import type { Account, Catalog, Draft, Guide, Simulation } from './api';
import { PasswordChange, PasswordRecovery } from './AccountPassword';
import { Icon, Intro, Margin, PageHero, Status, ThresholdBadge } from './ui';

export function Simulator({ catalog, context, draft, setDraft, user }: {
  catalog: Catalog; context: string; draft: Draft; setDraft: (draft: Draft) => void; user: Account | null
}) {
  const [result, setResult] = useState<{ signature: string; estimate: Simulation } | null>(null);
  const [issue, setIssue] = useState('');
  const [pending, setPending] = useState<'simulate' | 'export' | null>(null);
  const options = useMemo(() => new Map(catalog.offerings.toSorted((a, b) => a.year - b.year)
    .map(row => [row.seriesId, row])), [catalog.offerings]);
  const schools = useMemo(() => new Map(catalog.schools.map(school => [school.id, school.name])), [catalog.schools]);
  const signature = JSON.stringify([draft.grade, draft.options]);
  const estimate = result?.signature === signature ? result.estimate : null;

  function move(index: number, offset: number) {
    const updated = [...draft.options];
    const target = index + offset;
    [updated[index], updated[target]] = [updated[target], updated[index]];
    setDraft({ ...draft, options: updated });
  }

  async function simulate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIssue('');
    setPending('simulate');
    try {
      const estimate = await api<Simulation>('/simulator', 'POST', {
        grade: canonicalGrade(draft.grade), options: draft.options
      });
      setResult({ signature, estimate });
    } catch (error) { setIssue(errorMessage(error)); }
    finally { setPending(null); }
  }

  async function download() {
    setIssue('');
    setPending('export');
    try {
      const response = await request('/export', 'POST', {
        grade: canonicalGrade(draft.grade), options: draft.options
      });
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'optiuni-admitere-sibiu.pdf';
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { setIssue(errorMessage(error)); }
    finally { setPending(null); }
  }

  return <>
    <PageHero title="Simulator de admitere" icon="calculate" context={context}
      description="Ordonează opțiunile după preferință și vezi unde te-ai fi încadrat în fiecare dintre anii disponibili." />
    <div className="split">
      <section className="panel stack simulator-options">
        <div className="row card-heading"><h2 className="section-heading"><Icon name="list" />Lista ta de opțiuni</h2>
          <a className="button-link with-icon" href="/"><Icon name="plus" />Adaugă din catalog</a></div>
        <div className="choice-list">
          {!draft.options.length && <p className="muted">Lista este goală. Adaugă o specializare din catalog.</p>}
          {draft.options.map((id, index) => {
            const option = options.get(id);
            return <div className="choice" key={id}>
              <span className="choice-index">{index + 1}</span>
              <div><strong>{option?.name ?? 'Specializare indisponibilă'}</strong>
                {option && <p className="muted small">{schools.get(option.schoolId)}</p>}</div>
              <div className="controls">
                <button className="with-icon" aria-label={`Mută opțiunea ${index + 1} mai sus`} disabled={index === 0}
                  onClick={() => move(index, -1)}><Icon name="up" /></button>
                <button className="with-icon" aria-label={`Mută opțiunea ${index + 1} mai jos`} disabled={index === draft.options.length - 1}
                  onClick={() => move(index, 1)}><Icon name="down" /></button>
                <button className="with-icon" onClick={() => setDraft({ ...draft, options: draft.options.filter(optionId => optionId !== id) })}>
                  <Icon name="remove" />Elimină
                </button>
              </div>
            </div>;
          })}
        </div>
        <form className="row simulation-form" onSubmit={simulate}>
          <label><span className="with-icon"><Icon name="calculate" />Media ta</span> <input name="grade" value={draft.grade} inputMode="decimal" placeholder="8,40"
            required onChange={event => setDraft({ ...draft, grade: event.target.value })} /></label>
          <div className="controls">
            <button className="primary with-icon" disabled={!draft.options.length || Boolean(pending)}>
              <Icon name="calculate" />{pending === 'simulate' ? 'Se calculează…' : 'Simulează'}
            </button>
            {user ? <button className="with-icon" type="button" disabled={!draft.options.length || Boolean(pending)} onClick={() => void download()}>
              <Icon name="download" />
              {pending === 'export' ? 'Se pregătește…' : 'Exportă PDF'}
            </button> : <a className="button-link" href="/cont">Intră în cont pentru export</a>}
          </div>
        </form>
        <Status error>{issue}</Status>
      </section>
      <aside className="stack">
        <div className="notice"><p className="with-icon"><Icon name="warning" /><strong>Estimare istorică</strong></p>
          <p className="small">Rezultatele nu garantează admiterea. Numărul de locuri, metodologia, departajarea și condițiile din anii de pandemie pot limita comparațiile.</p>
        </div>
        <section className="panel stack simulator-results">
          <h2 className="section-heading card-heading"><Icon name="chart" />Rezultate pe ani</h2>
          {!estimate && <Status>Completează lista și apasă „Simulează”.</Status>}
          {estimate?.risky && <p className="warning small with-icon" role="status"><Icon name="warning" />Listă riscantă: în cel puțin un an, media nu depășește niciun prag comparabil.</p>}
          {estimate && <div className="table-wrap">
            <table><thead><tr><th scope="col">An</th><th scope="col">Prima potrivire estimată</th></tr></thead>
              <tbody>{estimate.years.map(row => {
                const match = row.seriesId ? options.get(row.seriesId) : undefined;
                return <tr key={row.year}><td>{row.year}</td><td>
                  {row.position !== null ? <>Poziția {row.position} · {match?.name ?? 'Specializare'}</> :
                    row.status === 'below' ? 'Nicio opțiune peste pragurile cunoscute' : 'Date comparabile insuficiente'}
                  <div className="thresholds">
                    {row.margin !== null ? <Margin value={row.margin} /> :
                      <ThresholdBadge tone={row.status === 'below' ? 'below' : 'uncertain'}>
                        {row.status === 'below' ? 'Sub prag' : 'Incert'}
                      </ThresholdBadge>}
                    {row.risky && <ThresholdBadge tone="uncertain">Listă riscantă</ThresholdBadge>}
                  </div>
                  {row.earlierUnknown && <p className="muted small">Istoric incomplet pentru alte opțiuni.</p>}
                </td></tr>;
              })}</tbody>
            </table>
          </div>}
        </section>
      </aside>
    </div>
  </>;
}

export function GuideScreen() {
  const [guide, setGuide] = useState<Guide | null>(null);
  const [issue, setIssue] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api<Guide>('/guide', 'GET', undefined, controller.signal).then(setGuide).catch(error => {
      if (!controller.signal.aborted) setIssue(errorMessage(error));
    });
    return () => controller.abort();
  }, []);
  return <>
    <Intro title="Cum funcționează repartizarea?">Înțelege ordinea opțiunilor, criteriile de departajare și rolul mediilor din anii trecuți.</Intro>
    <Status error={Boolean(issue)}>{issue || (!guide ? 'Se încarcă ghidul…' : '')}</Status>
    {guide && <div className="split">
      <article className="panel stack">
        <h2>De la fișa de opțiuni la repartizare</h2>
        <ol className="steps">{guide.steps.map(step => <li key={step.title}><strong>{step.title}</strong>{step.text}</li>)}</ol>
      </article>
      <aside className="stack">
        <div className="panel stack"><h2>Un exemplu</h2><p>{guide.example}</p><a href="/simulator">Încearcă simulatorul</a></div>
        {!guide.validated && <div className="notice"><strong>Validare în așteptare</strong><p className="small">Pagina va fi verificată cu un diriginte sau consilier școlar.</p></div>}
        <div className="panel stack"><h2>Limitele comparațiilor</h2><p>{guide.limitations}</p>
          {guide.sources.map(source => <a key={source.url} href={source.url}>{source.name}</a>)}</div>
      </aside>
    </div>}
  </>;
}

export function AccountScreen({ user, setUser, draft, setDraft }: {
  user: Account | null; setUser: (user: Account | null, restoreDraft?: boolean) => void;
  draft: Draft; setDraft: (draft: Draft) => void
}) {
  const [signup, setSignup] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState({ text: '', error: false });
  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage({ text: '', error: false });
    setPending(true);
    try {
      const result = await api<{ user: Account }>(signup ? '/register' : '/login', 'POST', {
        email: form.get('email'), password: form.get('password')
      });
      setUser(result.user, !signup);
    } catch (error) { setMessage({ text: errorMessage(error), error: true }); }
    finally { setPending(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage({ text: '', error: false });
    try {
      const grade = draft.grade.trim() ? canonicalGrade(draft.grade) : null;
      const result = await api<{ user: Account }>('/profile', 'PUT', { ...draft, grade });
      setUser(result.user, false);
      setMessage({ text: 'Profilul și lista de opțiuni au fost salvate.', error: false });
    } catch (error) { setMessage({ text: errorMessage(error), error: true }); }
    finally { setPending(false); }
  }

  async function logout() {
    setPending(true);
    setMessage({ text: '', error: false });
    try {
      await api('/logout', 'POST', {});
      setChangingPassword(false);
      setPasswordChanged(false);
      setUser(null);
    }
    catch (error) { setMessage({ text: errorMessage(error), error: true }); }
    finally { setPending(false); }
  }

  return <>
    <Intro title="Contul meu">Păstrează media, adresa de plecare și lista de specializări pentru vizita următoare.</Intro>
    <div className="split">
      {user ? <>
        <form className="panel stack" onSubmit={save}>
          <div className="panel-title"><h2>Profilul de admitere</h2><span className="badge">{user.role === 'admin' ? 'Administrator' : 'Utilizator'}</span></div>
          <label>Media ta <input name="grade" value={draft.grade} inputMode="decimal" placeholder="8,40"
            onChange={event => setDraft({ ...draft, grade: event.target.value })} /></label>
          <label>Adresă <input name="address" value={draft.address} maxLength={400} placeholder="Stradă, număr, localitate"
            onChange={event => setDraft({ ...draft, address: event.target.value })} /></label>
          <p className="muted small">{draft.options.length} opțiuni în lista curentă</p>
          <div className="controls"><button className="primary" disabled={pending}>Salvează profilul</button><a className="button-link" href="/simulator">Mergi la simulator</a></div>
          <Status error={message.error}>{message.text}</Status>
        </form>
        <aside className="panel stack"><h2>Sesiunea ta</h2><p className="account-email">{user.email}</p>
          <div className="controls">
            <button disabled={pending} onClick={() => void logout()}>Ieși din cont</button>
            {user.role === 'user' && !/@admin\./.test(user.email) && !changingPassword &&
              <button type="button" onClick={() => { setPasswordChanged(false); setChangingPassword(true); }}>Schimbă parola</button>}
          </div>
          {changingPassword && <PasswordChange email={user.email} onCancel={() => setChangingPassword(false)}
            onComplete={() => { setChangingPassword(false); setPasswordChanged(true); }} />}
          <Status>{passwordChanged ? 'Parola a fost schimbată. Celelalte sesiuni au fost închise.' : ''}</Status>
        </aside>
      </> : recovering ? <PasswordRecovery onCancel={() => setRecovering(false)} onComplete={() => {
        setRecovering(false);
        setMessage({ text: 'Parola a fost resetată. Te poți autentifica acum.', error: false });
      }} /> : <form className="panel stack" key={String(signup)} onSubmit={authenticate}>
        <h2>{signup ? 'Creează cont' : 'Autentificare'}</h2>
        <label>E-mail <input type="email" name="email" required autoComplete="email" maxLength={254} /></label>
        <label>Parolă <input type="password" name="password" required minLength={signup ? 12 : 1}
          maxLength={200} autoComplete={signup ? 'new-password' : 'current-password'} /></label>
        {signup && <p className="muted small">Folosește cel puțin 12 caractere.</p>}
        <div className="controls">
          <button className="primary" disabled={pending}>{signup ? 'Creează cont' : 'Intră în cont'}</button>
          <button type="button" disabled={pending} onClick={() => { setSignup(value => !value); setMessage({ text: '', error: false }); }}>
            {signup ? 'Am deja cont' : 'Vreau să creez un cont'}
          </button>
          {!signup && <button type="button" disabled={pending}
            onClick={() => { setMessage({ text: '', error: false }); setRecovering(true); }}>Ai uitat parola?</button>}
        </div>
        <Status error={message.error}>{message.text}</Status>
      </form>}
    </div>
  </>;
}
