import { MailCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AuthShell } from '../components/AuthShell';
import { resendSignUpConfirmation } from '../services/authService';

export function ConfirmEmailPage({ email, onBack }: { email: string; onBack: () => void }) {
  const [cooldown, setCooldown] = useState(60);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function resend() {
    if (resending || cooldown > 0) return;
    setResending(true);
    setError('');
    setMessage('');
    try {
      await resendSignUpConfirmation(email);
      setCooldown(60);
      setMessage('Te hemos enviado un correo nuevo.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No hemos podido reenviar el correo.');
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell
      subtitle="Abre el enlace de confirmación para continuar con los datos de tu negocio."
      title="Revisa tu correo"
    >
      <div className="auth-success auth-confirmation">
        <MailCheck size={38} />
        <p>Hemos enviado el enlace de confirmación a <strong>{email}</strong>.</p>
        <p>¿No lo ves? Revisa la carpeta de correo no deseado.</p>
        {message && <p className="auth-message auth-message--success" role="status">{message}</p>}
        {error && <p className="auth-message auth-message--error" role="alert">{error}</p>}
        <button className="auth-primary-button" onClick={onBack} type="button">Ya lo he confirmado · Entrar</button>
        <button className="auth-link-button" disabled={cooldown > 0 || resending} onClick={() => void resend()} type="button">{cooldown > 0 ? `Reenviar en ${cooldown}s` : 'Reenviar correo de confirmación'}</button>
      </div>
    </AuthShell>
  );
}
