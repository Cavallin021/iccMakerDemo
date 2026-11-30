import { Request, Response } from 'express';
import fs from 'node:fs';
import Template from '../models/Template';
import { saveImage, removeImage } from '../services/mediaStorage';
import { isStoredMedia } from '../services/localMedia';

export const getTemplates = async (req: Request, res: Response): Promise<void> => {
  try {
    const templates = await Template.find().sort({ position: 1 }).lean();
    res.json(templates);
  } catch (e) {
    const error = e as Error;
    res.status(500).json({ message: 'Erro ao buscar templates', error: error.message });
  }
};

export const updateTemplate = async (req: Request, res: Response): Promise<void> => {
  const upload = req.file;
  try {
    if (!upload) {
      res.status(400).json({ message: 'Imagem é obrigatória.' });
      return;
    }

    const pos = Number(req.body?.position);
    if (!Number.isInteger(pos) || pos < 1 || pos > 7) {
      res.status(400).json({ message: 'Posição inválida (deve ser 1 a 7).' });
      return;
    }

    const imageUrl = await saveImage(upload.path, 'templates');
    const existing = await Template.findOne({ position: pos });

    if (existing) {
      const previous = existing.imageUrl;
      existing.imageUrl = imageUrl;
      await existing.save();
      // Remove a imagem anterior só depois de gravar a nova referência
      if (isStoredMedia(previous)) await removeImage(previous);
      res.json(existing);
    } else {
      const created = await new Template({ position: pos, imageUrl }).save();
      res.status(201).json(created);
    }
  } catch (e) {
    const error = e as Error;
    res.status(500).json({ message: 'Erro ao atualizar template', error: error.message });
  } finally {
    if (upload) await fs.promises.rm(upload.path, { force: true });
  }
};
