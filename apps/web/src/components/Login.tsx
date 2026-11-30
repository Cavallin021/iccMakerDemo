import { useEffect, useState } from 'react';
import { getDemoCredentials, signIn, type Role } from '../services/api';

interface LoginProps {
  role: Role;
  title?: string;
  description?: string;
  children?: React.ReactNode;
}

export function Login({ role, title = "Acesso Restrito", description = "iccMaker · Studio de apresentações", children }: LoginProps) {
  const [loginPassword, setLoginPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [demoPassword, setDemoPassword] = useState('');

  // No modo demo a API informa as senhas de demonstração; fora dele a rota responde 404.
  useEffect(() => {
    let active = true;
    void getDemoCredentials().then(credentials => {
      if (active && credentials) setDemoPassword(credentials[role]);
    });
    return () => { active = false; };
  }, [role]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);
    try {
      await signIn(loginPassword, role);
    } catch (e) {
    const error = e as Error;
      setLoginError(error.message || 'Senha incorreta');
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', justifyContent: 'center', alignItems: 'center', background: 'var(--color-bg)' }}>
      <div className="glass-panel" style={{ padding: '3rem', width: '100%', maxWidth: '450px', textAlign: 'center' }}>
        <img src="/favicon.svg" alt="Logo" style={{ width: '4rem', height: '4rem', marginBottom: '1.5rem' }} />
        <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{title}</h2>
        <p style={{ color: 'var(--color-text-muted)', marginBottom: '2rem' }}>
          {description}
        </p>

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <input
            type="password"
            placeholder="Senha"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            required
            style={{
              width: '100%',
              padding: '0.875rem 1rem',
              borderRadius: '0.5rem',
              border: '1px solid var(--color-border)',
              background: 'rgba(255,255,255,0.05)',
              color: 'white',
              outline: 'none',
              fontSize: '1rem',
              textAlign: 'center'
            }}
          />
          {loginError && <p style={{ color: '#ef4444', fontSize: '0.875rem', margin: 0 }}>{loginError}</p>}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isLoggingIn || !loginPassword}
            style={{ width: '100%', padding: '0.875rem', marginTop: '0.5rem' }}
          >
            {isLoggingIn ? 'Verificando...' : 'Acessar'}
          </button>
        </form>
        {demoPassword && (
          <div style={{ marginTop: '1.25rem', padding: '0.75rem 1rem', borderRadius: '0.5rem', border: '1px dashed var(--color-primary)', background: 'rgba(126, 34, 206, 0.08)', fontSize: '0.875rem' }}>
            <p style={{ margin: '0 0 0.5rem 0', color: 'var(--color-text-muted)' }}>
              Modo demonstração · senha: <code style={{ color: 'white' }}>{demoPassword}</code>
            </p>
            <button
              type="button"
              onClick={() => setLoginPassword(demoPassword)}
              style={{ background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', padding: 0, fontSize: '0.875rem', fontWeight: 600 }}
            >
              Preencher senha de demonstração
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
