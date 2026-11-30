import fs from 'node:fs';
import path from 'node:path';

const songsRoot = path.resolve(__dirname, '../../..', 'canticos');

export function resolveLocalSongDirectory(filePath: string | undefined): string | undefined {
  if (!filePath) return;
  const directory = path.resolve(__dirname, '../..', filePath);
  const relative = path.relative(songsRoot, directory);
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) return;

  // Legacy songs are regular directories under apps/canticos.
  if (!fs.lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) return;
  if (fs.realpathSync(directory) === path.join(fs.realpathSync(songsRoot), relative)) return directory;
}
