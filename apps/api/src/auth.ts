import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { isDemoMode } from './config';

type Role = 'admin' | 'canticos';

interface Session {
  role: Role;
  expiresAt: number;
}

const sessionLifetimeMs = 8 * 60 * 60 * 1000;
const maxSessions = 4096;

const digest = (value: string) => createHash('sha256').update(value).digest();

const getSessionKey = (req: Request) => {
  const token = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(req.get('Authorization') ?? '')?.[1];
  return token && digest(token).toString('hex');
};

const unauthorized = (res: Response) => res
  .set('WWW-Authenticate', 'Bearer')
  .status(401)
  .json({ message: 'Sessão ausente ou expirada. Entre novamente.' });

export function createAuth() {
  const sessions = new Map<string, Session>();
  const router = Router();

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.post('/verify', (req, res) => {
    const { role, password } = (req.body as { role?: unknown; password?: unknown } | undefined) ?? {};
    if (role !== 'admin' && role !== 'canticos') {
      return res.status(401).json({ valid: false, message: 'Senha incorreta' });
    }
    const configured = role === 'admin' ? process.env.STUDIO_PASSWORD : process.env.CANTICOS_PASSWORD;

    if (!configured || typeof password !== 'string' ||
        (role === 'admin' && configured === process.env.CANTICOS_PASSWORD) ||
        !timingSafeEqual(digest(password), digest(configured))) {
      return res.status(401).json({ valid: false, message: 'Senha incorreta' });
    }

    const now = Date.now();
    for (const [key, session] of sessions) {
      if (session.expiresAt <= now) sessions.delete(key);
    }
    if (sessions.size >= maxSessions) {
      return res.status(503).json({ message: 'Limite de sessões atingido. Tente mais tarde.' });
    }

    const token = randomBytes(32).toString('base64url');
    const expiresAt = now + sessionLifetimeMs;
    sessions.set(digest(token).toString('hex'), { role, expiresAt });
    return res.json({ valid: true, token, expiresAt });
  });

  // Só existe no modo demo, para quem visita a demonstração conseguir entrar.
  router.get('/demo', (_req, res) => {
    if (!isDemoMode()) return res.status(404).json({ message: 'Não encontrado.' });
    return res.json({ admin: process.env.STUDIO_PASSWORD ?? '', canticos: process.env.CANTICOS_PASSWORD ?? '' });
  });

  router.delete('/session', (req, res) => {
    const key = getSessionKey(req);
    if (key) sessions.delete(key);
    res.sendStatus(204);
  });

  const requireRoles = (...roles: Role[]): RequestHandler => (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const key = getSessionKey(req);
    const session = key ? sessions.get(key) : undefined;
    if (!key || !session) {
      unauthorized(res);
      return;
    }
    if (session.expiresAt <= Date.now()) {
      sessions.delete(key);
      unauthorized(res);
      return;
    }
    if (!roles.includes(session.role)) {
      res.status(403).json({ message: 'Este perfil não tem acesso a esta operação.' });
      return;
    }
    next();
  };

  return { router, admin: requireRoles('admin'), canticos: requireRoles('canticos'), signedIn: requireRoles('admin', 'canticos') };
}
