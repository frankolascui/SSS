// Entrar con la misma cuenta que Excelsior (enlace por email) o usar SSS solo en este navegador.
import { useState } from 'react';
import { sendMagicLink } from '../store/cloud';

export function Login({ onLocal }: { onLocal: () => void }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | string>('idle');
  return (
    <main className="login">
      <div className="login-box">
        <p className="brand">SSS</p>
        <h1>Straight Seven</h1>
        <p className="muted">Tu segundo cerebro: notas, diario y skill tree.</p>
        <form onSubmit={async (e) => { e.preventDefault(); setState('sending'); const err = await sendMagicLink(email); setState(err ? `Error: ${err}` : 'sent'); }}>
          <input type="email" required value={email} placeholder="Tu email de Excelsior" onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" className="primary" disabled={state === 'sending'}>{state === 'sending' ? 'Enviando…' : 'Enviarme el enlace'}</button>
        </form>
        {state === 'sent' && <p className="notice">Revisa tu correo y abre el enlace en este navegador.</p>}
        {state.startsWith('Error') && <p className="notice danger">{state}</p>}
        <button type="button" className="ghost" onClick={onLocal}>Usar sin cuenta (solo en este navegador)</button>
      </div>
    </main>
  );
}
