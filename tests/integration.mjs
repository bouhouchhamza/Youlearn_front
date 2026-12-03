// Test optionnel : vrai backend Express + base MongoDB temporaire isolée.
// Aucun fichier du backend ni aucune base métier ne sont modifiés.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { rmdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { once } from 'node:events';
import { authApi, createCoursesApi, request } from '../src/services/api.js';

const backendRoot = path.resolve(process.env.LMS_BACKEND_PATH || '../lms-api');
const backendRequire = createRequire(path.join(backendRoot, 'package.json'));
const mongoose = backendRequire('mongoose');
const bcrypt = backendRequire('bcrypt');
const database = 'youlearn_frontend_test_' + randomBytes(8).toString('hex');
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.EMAIL_DRIVER = 'log';
const nativeFetch = globalThis.fetch;
let server;
let connected = false;
let testModuleIds = [];
let ResourceModel;
try {
  await mongoose.connect('mongodb://127.0.0.1:27017/' + database, { serverSelectionTimeoutMS: 5000 });
  connected = true;
  const { default: app } = await import(pathToFileURL(path.join(backendRoot, 'src/app.js')).href);
  const { default: User } = await import(pathToFileURL(path.join(backendRoot, 'src/models/User.js')).href);
  ({ default: ResourceModel } = await import(pathToFileURL(path.join(backendRoot, 'src/models/Resource.js')).href));
  const password = randomBytes(16).toString('hex');
  // Fixtures de test en base isolée, mot de passe haché. Le frontend obtient les rôles via /auth/me.
  const roles = ['admin', 'learner', 'trainer', 'other-trainer'];
  await User.collection.insertMany(await Promise.all(roles.map(async (role) => ({
    fullName: 'Test ' + role,
    email: role + '@example.invalid',
    role: role === 'other-trainer' ? 'trainer' : role,
    status: true,
    password: await bcrypt.hash(password, 12),
  }))));
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  globalThis.fetch = (url, options) => nativeFetch(origin + url, options);
  const adminToken = await authApi.login({ email: 'admin@example.invalid', password });
  const learnerToken = await authApi.login({ email: 'learner@example.invalid', password });
  const trainerToken = await authApi.login({ email: 'trainer@example.invalid', password });
  const otherTrainerToken = await authApi.login({ email: 'other-trainer@example.invalid', password });
  assert.equal((await authApi.profile(adminToken)).role, 'admin');
  assert.equal((await authApi.profile(learnerToken)).role, 'learner');
  assert.equal((await authApi.profile(trainerToken)).role, 'trainer');
  assert.equal((await authApi.profile(otherTrainerToken)).role, 'trainer');
  const api = createCoursesApi({ token: trainerToken });
  const otherTrainerApi = createCoursesApi({ token: otherTrainerToken });
  const learnerApi = createCoursesApi({ token: learnerToken });
  const input = { title: 'Cours intégration', description: 'Vraie réponse MongoDB', category: 'Web', level: 'beginner' };
  const created = await api.save(input);
  assert.equal(created.status, 'draft');
  assert.equal((await api.listPublished()).length, 0);
  const updated = await api.save({ ...input, title: 'Cours modifié' }, created._id);
  assert.equal(updated.title, 'Cours modifié');
  assert.equal((await api.trainerCourses()).some((course) => course._id === created._id), true);
  assert.deepEqual(await api.trainerModules(created._id), []);
  await assert.rejects(otherTrainerApi.trainerModules(created._id), error => error.status === 403);
  await assert.rejects(otherTrainerApi.createModule(created._id, { title: 'No access', order: 1 }), error => error.status === 403);

  const emptyModule = await api.createModule(created._id, { title: 'Empty module', order: 1 });
  const firstModule = await api.createModule(created._id, { title: 'First module', order: 2 });
  const secondModule = await api.createModule(created._id, { title: 'Second module', order: 3 });
  testModuleIds = [emptyModule.data._id, firstModule.data._id, secondModule.data._id];
  assert.equal((await api.trainerModules(created._id)).length, 3);
  const firstResource = await api.createResource(firstModule.data._id, {
    title: 'First lesson', type: 'text', content: 'Start here', order: 1,
  });
  const uploads = [
    ['pdf', 'application/pdf', 'brief-test.pdf'],
    ['video', 'video/mp4', 'brief-test.mp4'],
    ['image', 'image/png', 'brief-test.png'],
  ];
  const uploadedResources = [];
  for (const [type, mimeType, fileName] of uploads) {
    const formData = new FormData();
    formData.append('file', new Blob(['isolated test file'], { type: mimeType }), fileName);
    formData.append('title', 'Uploaded ' + type);
    formData.append('type', type);
    formData.append('order', String(uploadedResources.length + 1));
    const saved = await api.uploadResource(secondModule.data._id, formData);
    uploadedResources.push(saved.data);
  }

  assert.equal((await api.changePublication(created._id, true)).status, 'published');
  assert.equal((await api.listPublished())[0]._id, created._id);
  await assert.rejects(learnerApi.save(input), error => error.status === 403);
  await assert.rejects(api.save(input, 'invalid-id'), error => error.status === 400);
  await assert.rejects(api.save(input, '000000000000000000000000'), error => error.status === 404);
  await assert.rejects(request('/auth/register', { method: 'POST', body: { email: 'learner@example.invalid', password, fullName: 'Duplicate' } }), error => error.status === 409);
  let expired = false;
  await assert.rejects(request('/auth/me', { token: 'invalid-test-token', onUnauthorized: () => { expired = true; } }), error => error.status === 401);
  assert.equal(expired, true);

  await learnerApi.enroll(created._id);
  await assert.rejects(learnerApi.enroll(created._id), error => error.status === 409);
  await assert.rejects(learnerApi.getResources(secondModule.data._id), error => error.status === 403);
  await assert.rejects(learnerApi.getResourceContent(uploadedResources[0]._id), error => error.status === 403);
  await assert.rejects(learnerApi.completeResource(uploadedResources[0]._id), error => error.status === 403);
  const lockedProgress = await learnerApi.courseProgress(created._id);
  assert.deepEqual(lockedProgress.modules.map((module) => module.status), ['completed', 'in-progress', 'locked']);
  assert.deepEqual(lockedProgress.modules[2].resources, []);
  assert.equal("content" in lockedProgress.modules[1].resources[0], false);
  assert.equal("url" in lockedProgress.modules[1].resources[0], false);
  assert.equal("filePath" in lockedProgress.modules[1].resources[0], false);

  await learnerApi.getResourceContent(firstResource.data._id);
  await learnerApi.completeResource(firstResource.data._id);
  const unlockedProgress = await learnerApi.courseProgress(created._id);
  assert.deepEqual(unlockedProgress.modules.map((module) => module.status), ['completed', 'completed', 'in-progress']);
  assert.equal("content" in unlockedProgress.modules[2].resources[0], false);
  assert.equal("url" in unlockedProgress.modules[2].resources[0], false);
  assert.equal("filePath" in unlockedProgress.modules[2].resources[0], false);
  const downloadedPdf = await learnerApi.downloadResource(uploadedResources[0]._id);
  assert.equal(await downloadedPdf.text(), 'isolated test file');
  await learnerApi.cancelEnrollment(created._id);
  await assert.rejects(learnerApi.courseProgress(created._id), error => error.status === 403);
  await learnerApi.enroll(created._id);
  assert.equal((await api.changePublication(created._id, false)).status, 'draft');
  assert.equal((await api.listPublished()).length, 0);
  console.log('Intégration réelle OK : sessions, propriété formateur, modules de brouillon, inscription/cancellation, verrouillage, progression et uploads PDF/MP4/image.');
  if (process.env.LMS_BROWSER_TEST === '1') {
    const { runBrowserChecks } = await import('./browser.mjs');
    await runBrowserChecks({ origin, password });
  }
} finally {
  globalThis.fetch = nativeFetch;
  if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
  if (connected) {
    assert.equal(mongoose.connection.name, database);
    if (testModuleIds.length) {
      const uploadRoot = path.resolve(process.cwd(), 'uploads');
      const resources = await ResourceModel.find({
        module: { $in: testModuleIds },
        filePath: { $type: 'string' },
      }).select('filePath').lean();
      for (const resource of resources) {
        const filePath = path.resolve(resource.filePath);
        const relativePath = path.relative(uploadRoot, filePath);
        if (!relativePath || relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
          throw new Error('Refusing to remove a test upload outside the uploads directory.');
        }
        try {
          await unlink(filePath);
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
      }
      try {
        await rmdir(uploadRoot);
      } catch (error) {
        if (!['ENOENT', 'ENOTEMPTY'].includes(error.code)) throw error;
      }
    }
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    console.log('Base temporaire de test supprimée.');
  }
}
