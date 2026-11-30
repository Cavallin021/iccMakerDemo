import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import * as cloudinary from './cloudinaryService';
import { isRemoteMedia, resolveLocalMedia, uploadsPrefix, uploadsRoot } from './localMedia';
import { prepareSlideImage } from './presentationMedia';

const folderPattern = /^[a-z0-9_-]{1,120}$/i;

export const isCloudStorageEnabled = () => Boolean(
  process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET
);

/**
 * Salva uma imagem no Cloudinary, se configurado, ou em disco.
 * No modo local a imagem é normalizada para JPEG 1920×1080, o mesmo formato usado nos slides.
 */
export const saveImage = async (file: string | Buffer, folder: string): Promise<string> => {
  if (!folderPattern.test(folder)) throw new Error('Nome de pasta de mídia inválido.');
  if (isCloudStorageEnabled()) return cloudinary.uploadImage(file, folder);

  const directory = path.join(uploadsRoot, folder);
  const name = `${randomUUID()}.jpg`;
  await fs.promises.mkdir(directory, { recursive: true });
  await fs.promises.writeFile(path.join(directory, name), await prepareSlideImage(file));
  return `${uploadsPrefix}${folder}/${name}`;
};

export const removeImage = async (ref: string, { strict = false } = {}): Promise<void> => {
  if (isRemoteMedia(ref)) return cloudinary.deleteImage(ref, { strict });
  const file = resolveLocalMedia(ref);
  if (file) await fs.promises.rm(file, { force: true });
};

/** Remove a pasta de um cântico. `sample` é uma das imagens e indica onde a pasta está guardada. */
export const removeFolder = async (folder: string, sample: string): Promise<void> => {
  if (!folderPattern.test(folder)) return;
  if (isRemoteMedia(sample)) return cloudinary.deleteFolder(folder);
  const directory = resolveLocalMedia(`${uploadsPrefix}${folder}`);
  if (directory) await fs.promises.rm(directory, { recursive: true, force: true });
};
