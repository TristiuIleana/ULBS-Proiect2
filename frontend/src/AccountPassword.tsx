import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, errorMessage, request } from './api';
import { Status } from './ui';

function NewPasswordFields() {
  return <>
    <label>Parola nouă <input type="password" name="password" required minLength={12}
      maxLength={200} autoComplete="new-password" /></label>
    <label>Confirmă parola nouă <input type="password" name="confirmation" required minLength={12}
      maxLength={200} autoComplete="new-password" /></label>
    <p className="muted small">Folosește cel puțin 12 caractere.</p>
  </>;
}

function confirmedPassword(values: FormData) {
  const password = values.get('password');
  if (password !== values.get('confirmation')) throw new Error('Parolele noi nu coincid.');
  return password;
}

export function PasswordRecovery({ onCancel, onComplete }: { onCancel: () => void; onComplete: () => void }) {
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [issue, setIssue] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setPending(true);
    setIssue('');
    try {
      if (email) {
        await request('/password-reset/confirm', 'POST', {
          email, code: values.get('code'), password: confirmedPassword(values)
        });
        onComplete();
      } else {
        const address = String(values.get('email')).trim();
        await api('/password-reset/request', 'POST', { email: address });
        setEmail(address);
      }
    } catch (error) { setIssue(errorMessage(error)); }
    finally { setPending(false); }
  }

  return <form className="panel stack" key={String(Boolean(email))} onSubmit={submit}>
    <h2>Resetează parola</h2>
    {email ? <>
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <Status>Dacă există un cont eligibil pentru această adresă, vei primi un cod prin e-mail. Codul este valabil 15 minute.</Status>
      <label>Cod de resetare <input name="code" autoComplete="one-time-code" autoCapitalize="none"
        spellCheck={false} minLength={64} maxLength={64} required /></label>
      <NewPasswordFields />
    </> : <label>E-mail <input type="email" name="email" autoComplete="email" required maxLength={254} /></label>}
    <div className="controls">
      <button className="primary" disabled={pending}>{pending ? 'Se procesează…' : email ? 'Resetează parola' : 'Trimite codul'}</button>
      <button type="button" disabled={pending} onClick={email ? () => { setEmail(''); setIssue(''); } : onCancel}>
        {email ? 'Înapoi la adresa de e-mail' : 'Înapoi la autentificare'}
      </button>
    </div>
    <Status error>{issue}</Status>
  </form>;
}

export function PasswordChange({ email, onCancel, onComplete }: {
  email: string; onCancel: () => void; onComplete: () => void
}) {
  const [pending, setPending] = useState(false);
  const [issue, setIssue] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setPending(true);
    setIssue('');
    try {
      await request('/password-change', 'POST', {
        currentPassword: values.get('currentPassword'), password: confirmedPassword(values)
      });
      onComplete();
    } catch (error) { setIssue(errorMessage(error)); }
    finally { setPending(false); }
  }

  return <form className="stack" onSubmit={submit} aria-label="Schimbă parola">
    <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
    <label>Parola actuală <input type="password" name="currentPassword" autoComplete="current-password"
      maxLength={200} required /></label>
    <NewPasswordFields />
    <div className="controls">
      <button className="primary" disabled={pending}>{pending ? 'Se salvează…' : 'Salvează parola'}</button>
      <button type="button" disabled={pending} onClick={onCancel}>Anulează</button>
    </div>
    <Status error>{issue}</Status>
  </form>;
}
