import express from 'express';
import multer from 'multer';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { getTemplates, updateTemplate } from '../controllers/templateController';

const router = express.Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (req, file, cb) => cb(null, `template-${randomUUID()}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Apenas imagens são permitidas.'));
  },
});

router.get('/', getTemplates);
router.post('/upload', upload.single('image'), updateTemplate);

export default router;
