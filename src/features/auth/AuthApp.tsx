import { useState } from 'react';
import { AuthProvider, useAuth } from './hooks/AuthProvider';
import { MembershipGate } from './components/MembershipGate';
import { AuthLoading, AuthNotice } from './components/AuthShell';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LoginPage } from './pages/LoginPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { SignUpPage } from './pages/SignUpPage';
import { ConfirmEmailPage } from './pages/ConfirmEmailPage';
import { beautyEnvironment } from '../../config/environment';
import './auth.css';

type PublicScreen = 'login' | 'forgot-password' | 'signup' | 'confirm-email';

function AuthRouter() {
  const auth = useAuth();
  const publicAura = window.location.hostname.toLowerCase() === 'aura.costabots.com';
  const page = window.location.pathname.replace(/\/$/, '');
  const signupEnabled = beautyEnvironment.publicSignupEnabled && !publicAura;
  const [screen, setScreen] = useState<PublicScreen>(() => publicAura ? 'login' : 'signup');
  const [pendingEmail, setPendingEmail] = useState('');

  if (auth.status === 'loading') return <AuthLoading />;

  if (auth.status === 'error') {
    return <AuthNotice detail={auth.message} title="Servicio temporalmente no disponible" />;
  }

  if (auth.recoveryMode) {
    return (
      <ResetPasswordPage
        onComplete={() => {
          auth.clearRecoveryMode();
          window.history.replaceState({}, '', '/');
        }}
      />
    );
  }

  if (auth.status === 'unauthenticated') {
    if (publicAura && page === '/alta') {
      return <AuthNotice title="El alta aún no está abierta" detail="Estamos preparando la beta de Aura. Si ya tienes cuenta, puedes seguir entrando a tu agenda." action={<a className="auth-link-button" href="/">Ya tengo cuenta</a>} />;
    }
    if (screen === 'forgot-password') return <ForgotPasswordPage onBack={() => setScreen('login')} />;
    if (screen === 'signup' && signupEnabled) {
      return <SignUpPage onBack={() => setScreen('login')} onConfirmationRequired={(email) => { setPendingEmail(email); setScreen('confirm-email'); }} />;
    }
    if (screen === 'confirm-email' && pendingEmail && signupEnabled) {
      return <ConfirmEmailPage email={pendingEmail} onBack={() => setScreen('login')} />;
    }
    return <LoginPage onForgotPassword={() => setScreen('forgot-password')} onSignUp={signupEnabled ? () => setScreen('signup') : undefined} />;
  }

  return <MembershipGate />;
}

export function AuthApp() {
  return <AuthProvider><AuthRouter /></AuthProvider>;
}
