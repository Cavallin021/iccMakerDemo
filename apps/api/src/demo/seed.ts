import 'dotenv/config';
import mongoose from 'mongoose';
import Option from '../models/Option';
import Notice from '../models/Notice';
import Selection from '../models/Selection';
import Template from '../models/Template';
import { removeFolder, removeImage, saveImage } from '../services/mediaStorage';
import { isStoredMedia } from '../services/localMedia';
import { demoNotices, demoSelectionTitles, demoSongs } from './demoContent';
import { renderLyricSlide, renderTitleSlide } from './slideArt';

const slug = (title: string) => title
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();

/** Apaga cânticos, avisos, modelos e seleções, incluindo as mídias guardadas. */
const clearDemoData = async () => {
  for (const option of await Option.find().lean()) {
    const folder = option.filePath?.split('/').pop();
    const sample = option.images?.[0];
    if (folder && isStoredMedia(sample)) await removeFolder(folder, sample);
  }
  for (const { filename } of await Notice.find().lean()) {
    if (isStoredMedia(filename)) await removeImage(filename);
  }
  for (const { imageUrl } of await Template.find().lean()) {
    if (isStoredMedia(imageUrl)) await removeImage(imageUrl);
  }
  await Promise.all([Option.deleteMany({}), Notice.deleteMany({}), Template.deleteMany({}), Selection.deleteMany({})]);
};

/** Garante uma seleção pendente para o Studio (seleções expiram em 5 dias). */
export const ensureDemoSelection = async () => {
  if (await Selection.exists({ status: 'pending' })) return;
  const options = await Option.find({ title: { $in: demoSelectionTitles } }, { title: 1 }).lean();
  const idByTitle = new Map(options.map(option => [option.title, String(option._id)]));
  const songs = demoSelectionTitles.map(title => idByTitle.get(title)).filter((id): id is string => Boolean(id));
  if (songs.length === demoSelectionTitles.length) await Selection.create({ songs });
};

/**
 * Popula o banco com dados fictícios.
 * Sem `reset`, só age quando ainda não há cânticos; com `reset`, recria tudo do zero.
 */
export const seedDemoData = async ({ reset = false } = {}) => {
  if (reset) await clearDemoData();
  else if (await Option.estimatedDocumentCount() > 0) {
    await ensureDemoSelection();
    return false;
  }

  for (const song of demoSongs) {
    const folder = `demo-${slug(song.title)}`;
    const images: string[] = [];
    for (const lines of song.slides) {
      images.push(await saveImage(await renderLyricSlide(song.title, lines, song.palette), folder));
    }
    await Option.create({
      title: song.title,
      category: song.category,
      slidesCount: images.length,
      filePath: `media/${folder}`,
      originalFileName: folder,
      images,
      lyrics: song.slides.flat().join('\n'),
    });
  }

  for (const [order, notice] of demoNotices.entries()) {
    const filename = await saveImage(await renderTitleSlide(notice.title, notice.subtitle, notice.palette), 'avisos');
    await Notice.create({ title: notice.title, filename, isRecurring: true, expiresAfterPresentation: false, isActive: true, order });
  }

  await ensureDemoSelection();
  console.info(`Modo demo: ${demoSongs.length} cânticos e ${demoNotices.length} avisos fictícios criados.`);
  return true;
};

if (require.main === module) {
  (async () => {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/iccmaker');
    await seedDemoData({ reset: true });
    await mongoose.disconnect();
  })().catch(error => {
    console.error('Falha ao popular o banco de demonstração:', error);
    process.exit(1);
  });
}
