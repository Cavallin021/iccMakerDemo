import path from 'node:path';

/** Pasta onde a API guarda mídias quando o Cloudinary não está configurado. */
export const uploadsRoot = path.resolve(__dirname, '../../uploads');
export const uploadsPrefix = '/uploads/';

const remoteUrl = /^https?:\/\//;

export const isRemoteMedia = (ref: string) => remoteUrl.test(ref);

/** Mídia gerenciada pela API: URL do Cloudinary ou arquivo em /uploads. */
export const isStoredMedia = (ref: string | undefined): ref is string =>
  typeof ref === 'string' && (isRemoteMedia(ref) || ref.startsWith(uploadsPrefix));

/** Converte uma referência /uploads/... em caminho absoluto, sem permitir sair da pasta de uploads. */
export const resolveLocalMedia = (ref: string): string | undefined => {
  if (!ref.startsWith(uploadsPrefix)) return;
  const target = path.resolve(uploadsRoot, ref.slice(uploadsPrefix.length));
  const relative = path.relative(uploadsRoot, target);
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) return;
  return target;
};
