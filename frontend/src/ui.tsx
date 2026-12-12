import type { ReactNode } from 'react';
import { gradeLabel } from './api';

const iconPaths = {
  search: 'M15.5 15.5 21 21M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  filter: 'M4 5h16l-6 7v5l-4 2v-7Z',
  pin: 'M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 0 1 14 0ZM14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  compare: 'M3 5h7v14H3zM14 5h7v14h-7z',
  plus: 'M12 5v14M5 12h14',
  check: 'm5 12 4 4L19 6',
  edit: 'm4 16 11-11a2.8 2.8 0 0 1 4 4L8 20H4zM13 7l4 4',
  invite: 'M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM19 8v6m-3-3h6',
  calendar: 'M7 3v4m10-4v4M3 9h18M3 5h18v16H3zM12 12v6m-3-3h6',
  upload: 'M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  calculate: 'M5 3h14v18H5zM8 8h8m-8 5h2m4 0h2m-8 4h2m4 0h2',
  download: 'M12 4v12m-5-5 5 5 5-5M4 16v4h16v-4',
  up: 'M12 19V5m-6 6 6-6 6 6',
  down: 'M12 5v14m-6-6 6 6 6-6',
  equal: 'M5 9h14M5 15h14',
  warning: 'M12 4 2.5 20h19ZM12 10v4m0 3h.01',
  school: 'M3 9 12 4l9 5M5 10v10m5-10v10m4-10v10m5-10v10M3 20h18',
  book: 'M12 6v14m0-14c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Z',
  account: 'M4 20v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  shield: 'M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6ZM9 12l2 2 4-4',
  chart: 'M4 4v16h16M8 16v-3m4 3V9m4 7V6',
  remove: 'M5 12h14',
};

export function Icon({ name }: { name: keyof typeof iconPaths }) {
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={iconPaths[name]} />
  </svg>;
}

export function Intro({ title, children }: { title: string; children: ReactNode }) {
  return <div className="intro"><h1>{title}</h1><p>{children}</p></div>;
}

export function PageHero({ title, context, description, icon, children }: {
  title: string; context: string; description: string; icon: keyof typeof iconPaths; children?: ReactNode;
}) {
  return <header className="page-hero">
    <div className="hero-intro">
      <div>
        <p className="hero-context with-icon"><Icon name={icon} />{context}</p>
        <h1>{title}</h1>
        <p className="hero-description">{description}</p>
      </div>
      <span className="hero-mark"><Icon name={icon} /></span>
    </div>
    {children}
  </header>;
}

export function Status({ error, children }: { error?: boolean; children: ReactNode }) {
  if (!children) return null;
  return <p className={`status-line ${error ? 'error' : 'muted'}`} role={error ? 'alert' : 'status'}>{children}</p>;
}

const thresholdIcons = { above: 'up', below: 'down', uncertain: 'warning' } as const;

export function ThresholdBadge({ tone, atThreshold, title, children }: {
  tone: keyof typeof thresholdIcons; atThreshold?: boolean; title?: string; children: ReactNode;
}) {
  return <span className={`badge margin-badge ${tone}`} title={title}>
    <Icon name={atThreshold ? 'equal' : thresholdIcons[tone]} />
    <span>{children}</span>
  </span>;
}

export function Margin({ value, comparable = true, measured = true }: {
  value: string | null; comparable?: boolean; measured?: boolean
}) {
  if (!measured) return <span className="muted">—</span>;
  if (value === null) return <ThresholdBadge tone="uncertain">Date lipsă</ThresholdBadge>;
  const negative = value.startsWith('-');
  const zero = /^-?0+(?:\.0+)?$/.test(value);
  const tone = !comparable || zero ? 'uncertain' : negative ? 'below' : 'above';
  const label = !comparable ? 'Incert' : zero ? 'La prag' : negative ? 'Sub prag' : 'Peste';
  const magnitude = negative ? value.slice(1) : value;
  const rounded = gradeLabel(magnitude);
  const sign = negative ? '−' : '+';
  const roundsToZero = !zero && rounded === '0,00';
  const display = zero ? rounded : roundsToZero ? '<0,01' : sign + rounded;
  const exact = roundsToZero ? sign + magnitude.replace('.', ',') : undefined;
  return <ThresholdBadge tone={tone} atThreshold={comparable && zero} title={exact}>
    <strong>{display}</strong> {label}
  </ThresholdBadge>;
}
