import express from 'express';
import multer from 'multer';
import { getNotices, createNotice, updateNotice, deleteNotice, generateVideo } from '../controllers/noticeController';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // Limite de 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Apenas imagens são permitidas.'));
    }
  }
});

router.get('/', getNotices);
router.post('/', upload.single('image'), createNotice);
router.patch('/:id', updateNotice);
router.delete('/:id', deleteNotice);
router.post('/generate-video', generateVideo);

export default router;
