import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { randomUUID } from 'crypto';
import path from 'path';
import os from 'os';
import { getOptions, createOption, generatePresentation, getPresentationStatus, downloadPresentationFile, generatePreviewPdf, getBirthdaysList, getPreaching, deleteOption } from '../controllers/optionController';

// Uploads vão para a pasta temporária do sistema com nome aleatório (nunca o nome enviado pelo cliente)
const temporaryStorage = multer.diskStorage({
  destination: os.tmpdir(),
  filename: (req, file, cb) => {
    const suffix = path.extname(file.originalname).toLowerCase();
    cb(null, randomUUID() + (/^\.[a-z0-9]{1,8}$/.test(suffix) ? suffix : ''));
  }
});
const imagesOnly: multer.Options['fileFilter'] = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) cb(null, true);
  else cb(new Error('Apenas imagens são permitidas.'));
};

const upload = multer({ storage: temporaryStorage, limits: { fileSize: 10 * 1024 * 1024 }, fileFilter: imagesOnly });
const presentationUpload = multer({
  storage: temporaryStorage,
  limits: { fileSize: 10 * 1024 * 1024, files: 70 },
  fileFilter: imagesOnly
}).fields([{ name: 'extraImages', maxCount: 20 }, { name: 'temporaryNotices', maxCount: 50 }]);

export function createOptionRoutes({ admin, signedIn }: { admin: RequestHandler; signedIn: RequestHandler }) {
  const router = Router();

  router.get('/', signedIn, getOptions);
  router.get('/birthdays', admin, getBirthdaysList);
  router.get('/preaching', admin, getPreaching);
  router.post('/', admin, upload.array('images', 50), createOption);
  router.post('/generate', admin, (req, res, next) => {
    presentationUpload(req, res, error => {
      if (error) {
        res.status(400).json({ message: 'Envie até 50 avisos e 20 imagens extras, com até 10 MB por imagem.' });
        return;
      }
      next();
    });
  }, generatePresentation);
  router.get('/generate/:jobId', admin, getPresentationStatus);
  router.get('/generate/:jobId/files/:index', admin, downloadPresentationFile);
  router.post('/preview-pdf', signedIn, generatePreviewPdf);
  router.delete('/:id', admin, deleteOption);

  return router;
}
