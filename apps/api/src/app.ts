import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { createAuth } from './auth';
import { isDemoMode } from './config';
import { uploadsRoot } from './services/localMedia';
import { createOptionRoutes } from './routes/optionRoutes';
import { createSelectionRoutes } from './routes/selectionRoutes';
import noticeRoutes from './routes/noticeRoutes';
import templateRoutes from './routes/templateRoutes';

export function createApp() {
  const app = express();
  const auth = createAuth();

  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', message: 'iccMaker API is running', demo: isDemoMode() });
  });

  app.use('/static', express.static(path.join(__dirname, '../../canticos')));
  // Mídias salvas em disco quando o Cloudinary não está configurado (públicas, como as URLs do Cloudinary)
  app.use('/uploads', express.static(uploadsRoot, {
    index: false,
    redirect: false,
    setHeaders: res => { res.setHeader('X-Content-Type-Options', 'nosniff'); },
  }));
  app.use('/template', express.static(path.join(__dirname, '../public/template')));
  app.use('/avisos', auth.admin, express.static(path.join(__dirname, '../../avisos'), {
    index: false,
    redirect: false,
    setHeaders: res => { res.setHeader('X-Content-Type-Options', 'nosniff'); },
  }));

  app.use('/api/auth', auth.router);
  app.use('/api/options', createOptionRoutes(auth));
  app.use('/api/selections', createSelectionRoutes(auth));
  app.use('/api/notices', auth.admin, noticeRoutes);
  app.use('/api/templates', auth.admin, templateRoutes);

  return app;
}
