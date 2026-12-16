import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { AdminLogin, AdminScreen, adminPaths } from './Admin';
import { api, errorMessage, initialDraft } from './api';
import type { Account, Draft, PublicCatalog } from './api';
import { CatalogScreen, SchoolScreen } from './Catalog';
import { AccountScreen, GuideScreen, Simulator } from './Screens';
import { Icon, Intro, Status } from './ui';
import './styles.css';

const links = [
  { path: '/', label: 'Catalog', icon: 'school' },
  { path: '/simulator', label: 'Simulator', icon: 'calculate' },
  { path: '/ghid', label: 'Ghid', icon: 'book' },
  { path: '/cont', label: 'Cont', icon: 'account' }
] as const;

function schoolId(path: string) {
  try { return decodeURIComponent(path.slice('/liceu/'.length)); }
  catch { return ''; }
}

function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [issue, setIssue] = useState('');
  const [catalog, setCatalog] = useState<PublicCatalog | null>(null);
  const [user, updateUser] = useState<Account | null>(null);
  const [draft, setDraft] = useState<Draft>(initialDraft);
  const [logoutIssue, setLogoutIssue] = useState('');
  const [leaving, setLeaving] = useState(false);
  const main = useRef<HTMLElement>(null);
  const averagesPage = path === adminPaths.averages;
  const adminPanel = averagesPage || path === adminPaths.schools;
  const adminRoute = adminPanel || path === adminPaths.login;
  const catalogPage = path === '/' || path === '/explorare';
  const simulatorPage = path === '/simulator';
  const featurePage = catalogPage || simulatorPage || averagesPage;
  const admissionContext = catalog ? `Repartizarea computerizată · ${catalog.years.join(', ')}` : '';

  const setUser = useCallback((account: Account | null, restoreDraft = true) => {
    updateUser(account);
    if (!account) setDraft(initialDraft);
    else if (restoreDraft) setDraft({
      grade: account.grade?.replace('.', ',') ?? '',
      address: account.address, options: account.options
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setIssue('');
    Promise.all([
      api<PublicCatalog>('/catalog', 'GET', undefined, controller.signal),
      api<{ user: Account | null }>('/session', 'GET', undefined, controller.signal)
    ]).then(([data, session]) => {
      if (!controller.signal.aborted) {
        setCatalog(data);
        if (session.user) setUser(session.user);
      }
    }).catch(error => {
      if (!controller.signal.aborted) setIssue(errorMessage(error));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [attempt, setUser]);

  const refreshCatalog = useCallback(async () => { setCatalog(await api<PublicCatalog>('/catalog')); }, []);
  const navigate = useCallback((destination: string, replace = false) => {
    if (window.location.pathname === destination) return;
    if (replace) history.replaceState(null, '', destination);
    else history.pushState(null, '', destination);
    setPath(destination);
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, []);

  const adminSessionLost = useCallback(() => {
    setUser(null);
    navigate(adminPaths.login, true);
  }, [setUser, navigate]);

  useEffect(() => {
    if (loading) return;
    if (adminPanel && user?.role !== 'admin') navigate(adminPaths.login, true);
    if (path === adminPaths.login && user?.role === 'admin') navigate(adminPaths.averages, true);
  }, [adminPanel, loading, navigate, path, user]);

  async function adminLogout() {
    setLogoutIssue('');
    setLeaving(true);
    try {
      await api('/logout', 'POST');
      adminSessionLost();
    } catch (error) {
      setLogoutIssue(errorMessage(error));
    } finally { setLeaving(false); }
  }

  useEffect(() => {
    function onPopState() { setPath(window.location.pathname); }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function internalLink(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest('a[href^="/"]');
    const href = anchor?.getAttribute('href');
    if (!href || href.startsWith('//') || anchor?.hasAttribute('download')) return;
    event.preventDefault();
    navigate(href);
  }

  function addOption(id: string) {
    setDraft(current => current.options.includes(id) || current.options.length >= 150
      ? current : { ...current, options: [...current.options, id] });
  }

  function screen() {
    if (loading) return <Status>Se încarcă aplicația…</Status>;
    if (path === adminPaths.login && user?.role !== 'admin') {
      return <AdminLogin onLogin={account => {
        setUser(account, false);
        navigate(adminPaths.averages, true);
      }} />;
    }
    if (!catalog || issue) return <section className="panel stack">
      <h1>Aplicația nu este disponibilă</h1><Status error>{issue}</Status>
      <div><button className="primary" onClick={() => setAttempt(value => value + 1)}>Încearcă din nou</button></div>
    </section>;
    if (catalogPage) {
      return <CatalogScreen catalog={catalog} context={admissionContext} draft={draft} setDraft={setDraft} addOption={addOption} navigate={navigate} />;
    }
    if (path.startsWith('/liceu/')) return <SchoolScreen catalog={catalog} id={schoolId(path)} draft={draft} addOption={addOption} />;
    if (simulatorPage) return <Simulator catalog={catalog} context={admissionContext} draft={draft} setDraft={setDraft} user={user} />;
    if (path === '/ghid') return <GuideScreen />;
    if (path === '/cont') return <AccountScreen user={user} setUser={setUser} draft={draft} setDraft={setDraft} />;
    if (adminRoute) return adminPanel && user?.role === 'admin'
      ? <AdminScreen key={path} view={path === adminPaths.schools ? 'schools' : 'averages'}
        refreshCatalog={refreshCatalog} onSessionLost={adminSessionLost} />
      : <Status>Se deschide zona de administrare…</Status>;
    return <Intro title="Pagina nu a fost găsită"><a href="/">Înapoi la catalog</a></Intro>;
  }

  const adminMenu = adminPanel && user?.role === 'admin';
  const menu = adminMenu ? [
    { path: adminPaths.averages, label: 'Medii și locuri', icon: 'list' },
    { path: adminPaths.schools, label: 'Licee', icon: 'school' }
  ] as const : [...links, { path: user?.role === 'admin' ? adminPaths.averages : adminPaths.login, label: 'Admin', icon: 'shield' }] as const;
  return <div className={featurePage ? 'admission-feature' : undefined} onClick={internalLink}>
    <a className="skip-link" href="#continut">Sari la conținut</a>
    <header className="top"><div className="wrap">
      <a className="brand" href="/"><span className="brand-mark" aria-hidden="true">SB</span>
        <span><strong>Admitere la liceu</strong><small>Județul Sibiu</small></span></a>
      <nav aria-label="Navigare principală">{menu.map(item => {
        const active = path === item.path || item.path === '/' && (path === '/explorare' || path.startsWith('/liceu/'));
        return <a key={item.path} href={item.path} aria-current={active ? 'page' : undefined}>
          {featurePage && <Icon name={item.icon} />}{item.label}
        </a>;
      })}{adminMenu && <button className="admin-nav-action" disabled={leaving} onClick={adminLogout}>Ieșire</button>}</nav>
    </div></header>
    <main id="continut" className="wrap" ref={main} tabIndex={-1}>
      {!featurePage && (adminRoute ? <p className={path === adminPaths.login ? 'prototype admin-login' : 'prototype'}>Administrare</p>
        : admissionContext && <p className="prototype">{admissionContext}</p>)}
      {adminMenu && <Status error>{logoutIssue}</Status>}
      {screen()}
    </main>
    <footer><div className="wrap small">Surse oficiale pentru Sibiu: <a href="https://www.edu.ro/admitere-liceu-si-inv-profesional">Ministerul Educației</a>
      {' · '}<a href="https://sbisj.ro/examene-nationale/admitere-in-licee/">Inspectoratul Școlar Județean Sibiu</a>.
    </div></footer>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
