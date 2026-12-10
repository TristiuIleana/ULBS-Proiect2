import type { ReactNode } from 'react';
import { gradeLabel } from './api';

export function Intro({ title, children }: { title: string; children: ReactNode }) {
  return <div className="intro"><h1>{title}</h1><p>{children}</p></div>;
}

export function Status({ error, children }: { error?: boolean; children: ReactNode }) {
  if (!children) return null;
  return <p className={`status-line ${error ? 'error' : 'muted'}`} role={error ? 'alert' : 'status'}>{children}</p>;
}

export function Margin({ value, comparable = true, measured = true }: {
  value: string | null; comparable?: boolean; measured?: boolean
}) {
  if (!measured) return <span className="muted">—</span>;
  if (value === null) return <span className="badge uncertain">Date lipsă</span>;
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
  return <span className={`badge margin-badge ${tone}`} title={exact}><strong>{display}</strong> {label}</span>;
}
