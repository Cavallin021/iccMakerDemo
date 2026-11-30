const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const songId = '000000000000000000000001';
const selectionId = '000000000000000000000002';
const song = { _id: songId, title: 'Cântico de teste', images: [], filePath: 'cloud/teste' };
const selection = { _id: selectionId, songs: [songId], status: 'pending' };
const birthday = { name: 'Pessoa fictícia', date: '01/01' };

test('arquivos legados só podem ser acessados na pasta de cânticos', t => {
  const { resolveLocalSongDirectory } = require('../dist/services/localSongFiles');
  const songsRoot = path.resolve(__dirname, '../../canticos');
  const songDirectory = path.join(songsRoot, '001-Teste');
  const aliasedDirectory = path.join(songsRoot, 'atalho', '002-Teste');
  const stat = t.mock.method(fs, 'lstatSync', directory => ({
    isDirectory: () => [songDirectory, aliasedDirectory].includes(directory),
  }));
  t.mock.method(fs, 'realpathSync', directory => directory === aliasedDirectory
    ? path.resolve(songsRoot, '../outros-arquivos/002-Teste')
    : directory);

  assert.equal(resolveLocalSongDirectory(undefined), undefined);
  assert.equal(resolveLocalSongDirectory('../canticos'), undefined);
  assert.equal(resolveLocalSongDirectory('../canticos/../outra-pasta'), undefined);
  assert.equal(stat.mock.callCount(), 0);
  assert.equal(resolveLocalSongDirectory('../canticos/001-Teste'), songDirectory);
  assert.equal(resolveLocalSongDirectory('../canticos/atalho/002-Teste'), undefined);
});

test('autorização da API em loopback com integrações simuladas', async t => {
  const studioPassword = randomBytes(18).toString('base64url');
  const canticosPassword = randomBytes(18).toString('base64url');
  t.mock.method(require('dotenv'), 'config', () => ({ parsed: {} }));
  process.env.STUDIO_PASSWORD = studioPassword;
  process.env.CANTICOS_PASSWORD = canticosPassword;
  process.env.RESEND_API_KEY = 'example';
  process.env.DESTINATION_EMAIL = 'test@example.invalid';

  const Option = require('../dist/models/Option').default;
  const Selection = require('../dist/models/Selection').default;
  const Notice = require('../dist/models/Notice').default;
  const Template = require('../dist/models/Template').default;
  const sheets = require('../dist/services/googleSheets');
  const email = require('../dist/services/emailService');
  const telegram = require('../dist/services/telegramService');
  const presentation = require('../dist/services/presentationService');
  const notices = require('../dist/controllers/noticeController');
  const query = result => ({ sort: () => ({ lean: async () => result }) });

  t.mock.method(Option, 'find', () => query([song]));
  t.mock.method(Selection, 'find', () => query([selection]));
  t.mock.method(Selection.prototype, 'save', async function () { return this; });
  t.mock.method(Selection, 'findByIdAndUpdate', async () => ({ ...selection, status: 'processed' }));
  t.mock.method(Notice, 'find', () => query([]));
  t.mock.method(Template, 'find', () => query([{ position: 1, imageUrl: 'https://example.invalid/template.jpg' }]));
  const getBirthdays = t.mock.method(sheets, 'getBirthdaysForNextWeek', async () => ({
    membros: [birthday], dependentes: [], casamentos: [], slidesAniversariantes: { pages: [] }
  }));
  t.mock.method(sheets, 'getPreachingForNextSunday', async () => ({ theme: 'Tema de teste', title: 'Título de teste' }));
  const notify = t.mock.method(telegram, 'sendTelegramNotification', async () => 'sent');
  const send = t.mock.method(email, 'sendPresentationEmail', async () => 'combined');
  const build = t.mock.method(presentation, 'buildPresentationFiles', async () => ({
    pdfBuffer: Buffer.from('%PDF-1.7'), pptxBuffer: Buffer.from('pptx fictício'), fileNameBase: 'teste'
  }));
  t.mock.method(notices, 'getActiveNotices', async () => []);
  t.mock.method(notices, 'buildVideoBuffer', async () => undefined);
  t.mock.method(notices, 'removeUsedTemporaryNotices', async () => undefined);

  const { createApp } = require('../dist/app');
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;

  async function request(path, { method = 'GET', token, json, headers = {} } = {}) {
    if (token) headers.Authorization = `Bearer ${token}`;
    if (json !== undefined) headers['Content-Type'] = 'application/json';
    return fetch(url + path, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
  }

  async function login(role, password) {
    const response = await request('/api/auth/verify', { method: 'POST', json: { role, password } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const { token } = await response.json();
    assert.equal(typeof token, 'string');
    return token;
  }

  const admin = await login('admin', studioPassword);
  const canticos = await login('canticos', canticosPassword);

  await t.test('saúde pública e bloqueio antes dos controladores', async () => {
    assert.equal((await request('/api/health')).status, 200);
    const protectedRoutes = [
      ['GET', '/api/options'],
      ['GET', '/api/options/birthdays'],
      ['GET', '/api/options/preaching'],
      ['POST', '/api/options'],
      ['DELETE', `/api/options/${songId}`],
      ['POST', '/api/options/preview-pdf'],
      ['POST', '/api/options/generate'],
      ['GET', '/api/options/generate/tarefa'],
      ['POST', '/api/selections'],
      ['GET', '/api/selections/pending'],
      ['PATCH', `/api/selections/${selectionId}/processed`],
      ['DELETE', `/api/selections/${selectionId}`],
      ['GET', '/api/notices'],
      ['POST', '/api/notices'],
      ['PATCH', '/api/notices/aviso'],
      ['DELETE', '/api/notices/aviso'],
      ['POST', '/api/notices/generate-video'],
      ['GET', '/api/templates'],
      ['POST', '/api/templates/upload'],
      ['GET', '/avisos/arquivo-ficticio.png'],
    ];
    for (const [method, path] of protectedRoutes) {
      const response = await request(path, { method });
      assert.equal(response.status, 401, `${method} ${path}`);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      await response.json();
    }
    assert.equal(getBirthdays.mock.callCount(), 0);
    assert.equal(notify.mock.callCount(), 0);
    assert.equal(build.mock.callCount(), 0);
  });

  await t.test('o papel de Cânticos não alcança dados ou operações do Studio', async () => {
    const adminRoutes = [
      ['GET', '/api/options/birthdays'],
      ['GET', '/api/options/preaching'],
      ['POST', '/api/options'],
      ['DELETE', `/api/options/${songId}`],
      ['POST', '/api/options/generate'],
      ['GET', '/api/options/generate/tarefa'],
      ['GET', '/api/selections/pending'],
      ['PATCH', `/api/selections/${selectionId}/processed`],
      ['DELETE', `/api/selections/${selectionId}`],
      ['POST', '/api/notices/generate-video'],
      ['GET', '/api/notices'],
      ['GET', '/api/templates'],
      ['POST', '/api/templates/upload'],
      ['GET', '/avisos/arquivo-ficticio.png'],
    ];
    for (const [method, path] of adminRoutes) {
      const response = await request(path, { method, token: canticos });
      assert.equal(response.status, 403, `${method} ${path}`);
      assert.deepEqual(Object.keys(await response.json()), ['message']);
    }
    assert.equal(getBirthdays.mock.callCount(), 0);
    assert.equal(send.mock.callCount(), 0);
    assert.equal((await request('/api/selections', { method: 'POST', token: admin })).status, 403);
  });

  await t.test('catálogo, prévia, envio de seleção e fluxo do Studio permanecem acessíveis', async () => {
    for (const token of [canticos, admin]) {
      const catalog = await request('/api/options', { token });
      assert.equal(catalog.status, 200);
      assert.deepEqual(await catalog.json(), [song]);
      const preview = await request('/api/options/preview-pdf', { token, method: 'POST', json: { optionIds: [songId] } });
      assert.equal(preview.status, 200);
      assert.match(preview.headers.get('content-type'), /application\/pdf/);
      assert.match(await preview.text(), /^%PDF/);
    }
    assert.equal((await request('/api/options/preview-pdf', { token: canticos, method: 'POST' })).status, 400);

    const submitted = await request('/api/selections', { token: canticos, method: 'POST', json: { songs: [songId] } });
    assert.equal(submitted.status, 201);
    assert.equal(notify.mock.callCount(), 1);
    const pending = await request('/api/selections/pending', { token: admin });
    assert.deepEqual(await pending.json(), [selection]);
    assert.equal((await request(`/api/selections/${selectionId}/processed`, { token: admin, method: 'PATCH' })).status, 200);
    const dates = await request('/api/options/birthdays', { token: admin });
    assert.deepEqual((await dates.json()).membros, [birthday]);
    assert.equal((await request('/api/options/preaching', { token: admin })).status, 200);
    assert.equal((await request('/api/notices', { token: admin })).status, 200);
    assert.equal((await request('/api/templates', { token: admin })).status, 200);

    const generated = await request('/api/options/generate', {
      token: admin, method: 'POST', json: { optionIds: Array(7).fill(songId) }
    });
    assert.equal(generated.status, 202);
    const { jobId } = await generated.json();
    const status = await request(`/api/options/generate/${jobId}`, { token: admin });
    assert.deepEqual(await status.json(), { status: 'success', message: 'A apresentação foi enviada para o e-mail configurado.', downloads: [] });
    assert.equal(send.mock.callCount(), 1);
  });

  await t.test('sem e-mail configurado a apresentação fica disponível para download só no Studio', async () => {
    const { RESEND_API_KEY, DESTINATION_EMAIL } = process.env;
    delete process.env.RESEND_API_KEY;
    delete process.env.DESTINATION_EMAIL;
    try {
      const generated = await request('/api/options/generate', {
        token: admin, method: 'POST', json: { optionIds: Array(7).fill(songId) }
      });
      assert.equal(generated.status, 202);
      const { jobId } = await generated.json();
      const status = await (await request(`/api/options/generate/${jobId}`, { token: admin })).json();
      assert.equal(status.status, 'success');
      assert.deepEqual(status.downloads, [{ name: 'teste.pptx', index: 0 }]);
      assert.equal(send.mock.callCount(), 1);

      const filePath = `/api/options/generate/${jobId}/files/0`;
      assert.equal((await request(filePath)).status, 401);
      assert.equal((await request(filePath, { token: canticos })).status, 403);
      const file = await request(filePath, { token: admin });
      assert.equal(file.status, 200);
      assert.match(file.headers.get('content-disposition'), /teste\.pptx/);
      assert.equal(await file.text(), 'pptx fictício');
      assert.equal((await request(`/api/options/generate/${jobId}/files/1`, { token: admin })).status, 404);
    } finally {
      process.env.RESEND_API_KEY = RESEND_API_KEY;
      process.env.DESTINATION_EMAIL = DESTINATION_EMAIL;
    }
  });

  await t.test('senhas de demonstração só são expostas com DEMO_MODE=true', async () => {
    delete process.env.DEMO_MODE;
    assert.equal((await request('/api/auth/demo')).status, 404);
    assert.equal((await (await request('/api/health')).json()).demo, false);
    process.env.DEMO_MODE = 'true';
    try {
      const demo = await request('/api/auth/demo');
      assert.equal(demo.status, 200);
      assert.deepEqual(await demo.json(), { admin: studioPassword, canticos: canticosPassword });
    } finally {
      delete process.env.DEMO_MODE;
    }
  });

  await t.test('download antigo foi desativado inclusive para o Studio', async () => {
    for (const token of [undefined, canticos, admin]) {
      const response = await request('/api/options/download/arquivo-ficticio.pdf', { token });
      assert.equal(response.status, 404);
    }
  });

  await t.test('senha de outro perfil, cabeçalho legado, expiração e logout são rejeitados', async () => {
    const wrongRole = await request('/api/auth/verify', { method: 'POST', json: { role: 'admin', password: canticosPassword } });
    assert.equal(wrongRole.status, 401);
    const missingPassword = await request('/api/auth/verify', { method: 'POST', json: { role: 'admin' } });
    assert.equal(missingPassword.status, 401);
    const preflight = await request('/api/options', {
      method: 'OPTIONS',
      headers: { Origin: 'https://example.invalid', 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' },
    });
    assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/i);
    const legacy = await request('/api/options/birthdays', { headers: { 'x-studio-password': studioPassword } });
    assert.equal(legacy.status, 401);

    assert.equal((await request('/api/auth/session', { method: 'DELETE', token: canticos })).status, 204);
    assert.equal((await request('/api/options', { token: canticos })).status, 401);
    assert.equal((await request('/api/options', { token: admin })).status, 200);

    const future = Date.now() + 9 * 60 * 60 * 1000;
    const clock = t.mock.method(Date, 'now', () => future);
    try {
      assert.equal((await request('/api/options', { token: admin })).status, 401);
    } finally {
      clock.mock.restore();
    }
  });
});
