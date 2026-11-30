const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const uploadsRoot = path.resolve(__dirname, '../uploads');

test('referências /uploads não escapam da pasta de mídia', () => {
  const { resolveLocalMedia, isStoredMedia } = require('../dist/services/localMedia');

  assert.equal(resolveLocalMedia('/uploads/avisos/a.jpg'), path.join(uploadsRoot, 'avisos', 'a.jpg'));
  assert.equal(resolveLocalMedia('/uploads/'), undefined);
  assert.equal(resolveLocalMedia('/uploads/../package.json'), undefined);
  assert.equal(resolveLocalMedia('/uploads/avisos/../../src/index.ts'), undefined);
  assert.equal(resolveLocalMedia('/etc/passwd'), undefined);

  assert.equal(isStoredMedia('https://res.cloudinary.com/x/image/upload/a.jpg'), true);
  assert.equal(isStoredMedia('/uploads/avisos/a.jpg'), true);
  assert.equal(isStoredMedia('Slide1.jpg'), false);
  assert.equal(isStoredMedia(undefined), false);
});

test('sem Cloudinary as imagens são salvas e removidas do disco', async t => {
  for (const name of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) delete process.env[name];
  const sharp = require('sharp');
  const { saveImage, removeImage, removeFolder } = require('../dist/services/mediaStorage');
  const { prepareSlideImage } = require('../dist/services/presentationMedia');
  const folder = `teste-${process.pid}-${Date.now()}`;
  t.after(() => fs.rmSync(path.join(uploadsRoot, folder), { recursive: true, force: true }));

  const png = await sharp({ create: { width: 64, height: 36, channels: 3, background: '#336699' } }).png().toBuffer();
  const ref = await saveImage(png, folder);
  assert.match(ref, new RegExp(`^/uploads/${folder}/[0-9a-f-]{36}\\.jpg$`));
  const stored = path.join(uploadsRoot, ref.slice('/uploads/'.length));
  assert.equal((await sharp(stored).metadata()).format, 'jpeg');

  // O gerador de slides lê a referência local diretamente do disco.
  assert.equal((await sharp(await prepareSlideImage(ref)).metadata()).format, 'jpeg');
  await assert.rejects(prepareSlideImage('/uploads/../package.json'), /Referência de mídia inválida/);

  await removeImage(ref);
  assert.equal(fs.existsSync(stored), false);

  const other = await saveImage(png, folder);
  await removeFolder(folder, other);
  assert.equal(fs.existsSync(path.join(uploadsRoot, folder)), false);
  await assert.rejects(saveImage(png, '../fora'), /pasta de mídia inválido/);
});

test('modo demo fornece aniversariantes, bodas e pregação da semana sem Google Sheets', async () => {
  for (const name of ['GOOGLE_CLIENT_EMAIL', 'GOOGLE_PRIVATE_KEY', 'GOOGLE_SHEET_ID']) delete process.env[name];
  const sheets = require('../dist/services/googleSheets');

  delete process.env.DEMO_MODE;
  const disabled = await sheets.getBirthdaysForNextWeek();
  assert.equal(disabled.casamentos, null);
  await assert.rejects(sheets.getPreachingForNextSunday(), /não está configurada/);

  process.env.DEMO_MODE = 'true';
  try {
    const demo = await sheets.getBirthdaysForNextWeek();
    assert.equal(demo.membros.length, 3);
    assert.equal(demo.dependentes.length, 1);
    assert.equal(demo.casamentos.length, 1);
    // Os 4 aniversariantes caem dentro da semana e viram 2 páginas de até 3 cards.
    assert.deepEqual(demo.slidesAniversariantes.pages.map(page => page.length), [3, 1]);
    assert.equal(demo.slidesAniversariantes.pages[0][0].name, 'Ana Souza');
    assert.deepEqual(await sheets.getPreachingForNextSunday(), {
      theme: 'Série: Fundamentos da Fé', title: 'Esperança que não decepciona'
    });
  } finally {
    delete process.env.DEMO_MODE;
  }
});

test('slides de demonstração são gerados como JPEG 1920×1080', async () => {
  const sharp = require('sharp');
  const { renderLyricSlide, renderTitleSlide, palettes } = require('../dist/demo/slideArt');
  for (const slide of [
    await renderLyricSlide('001 - Teste & <escape>', ['Primeiro verso', 'Segundo verso'], palettes.ocean),
    await renderTitleSlide('Aviso', 'Subtítulo', palettes.ember),
  ]) {
    const { format, width, height } = await sharp(slide).metadata();
    assert.deepEqual({ format, width, height }, { format: 'jpeg', width: 1920, height: 1080 });
  }
});
