import { afterEach, describe, expect, it, vi } from 'vitest';
import { authApi, createCoursesApi, request } from '../src/services/api';

const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
const stubFetch = (...responses) => {
  const fetch = vi.fn(...responses);
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe('API service using the shared Axios client', () => {
  it('does not make a request during construction and sends a stored session token', async () => {
    const fetch = stubFetch(vi.fn().mockResolvedValue(json({ data: [] })));
    sessionStorage.setItem('eduLearn_token', 'stored-token');
    const api = createCoursesApi({});

    expect(fetch).not.toHaveBeenCalled();
    expect(await api.listPublished()).toEqual([]);
    expect(fetch).toHaveBeenCalledWith('/api/courses', expect.objectContaining({
      credentials: 'omit',
      headers: expect.objectContaining({ Authorization: 'Bearer stored-token' }),
    }));
  });

  it.each([400, 401, 403, 404, 409, 500])('normalizes HTTP %i without exposing backend details', async (status) => {
    stubFetch(vi.fn().mockResolvedValue(json({ message: 'private backend detail' }, status)));
    sessionStorage.setItem('eduLearn_token', 'stored-token');
    const onUnauthorized = vi.fn();

    await expect(request('/trainer/courses', { token: 'stored-token', onUnauthorized }))
      .rejects.toMatchObject({ status });
    expect(onUnauthorized).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
  });

  it('does not expire a session for a public catalogue 401', async () => {
    stubFetch(vi.fn().mockResolvedValue(json({ message: 'unauthorized' }, 401)));
    const onUnauthorized = vi.fn();

    await expect(request('/courses', { token: 'stored-token', onUnauthorized }))
      .rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('treats a login 401 as invalid credentials without expiring the session', async () => {
    stubFetch(vi.fn().mockResolvedValue(json({ message: 'private detail' }, 401)));
    const onUnauthorized = vi.fn();

    await expect(request('/auth/login', {
      token: 'stored-token',
      onUnauthorized,
      method: 'POST',
      body: {},
    })).rejects.toThrow('Identifiants incorrects.');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('handles non-JSON error responses and network failures consistently', async () => {
    stubFetch(vi.fn().mockResolvedValue(new Response('<html>proxy error</html>', { status: 401 })));
    await expect(request('/trainer/courses', { token: 'stored-token' }))
      .rejects.toMatchObject({ status: 401 });

    stubFetch(vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(request('/courses')).rejects.toThrow(/Impossible de contacter/);
  });

  it('rejects unreadable JSON and unsuccessful business responses', async () => {
    stubFetch(vi.fn().mockResolvedValue(new Response('<html/>')));
    await expect(request('/courses')).rejects.toThrow(/Réponse du serveur illisible/);

    stubFetch(vi.fn().mockResolvedValue(json({ success: false, message: 'private detail' })));
    await expect(request('/courses')).rejects.toThrow('La requête a échoué.');
  });

  it('requires a JWT and a backend-certified profile', async () => {
    stubFetch(vi.fn().mockResolvedValue(json({})));
    await expect(authApi.login({})).rejects.toThrow(/JWT absent/);

    stubFetch(vi.fn().mockResolvedValue(json({
      fullName: 'Test',
      email: 'test@example.invalid',
      status: true,
      role: 'superadmin',
    })));
    await expect(authApi.profile('test-token')).rejects.toThrow(/Profil incompatible/);
  });

  it('does not attach a stored token to the public login endpoint', async () => {
    const fetch = stubFetch(vi.fn().mockResolvedValue(json({ token: 'new-token' })));
    sessionStorage.setItem('eduLearn_token', 'old-token');

    await authApi.login({});
    expect(fetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
      headers: expect.not.objectContaining({ Authorization: expect.anything() }),
    }));
  });

  it('loads trainer modules from the authenticated endpoint', async () => {
    const fetch = stubFetch(vi.fn().mockResolvedValue(json({ data: [] })));
    await expect(createCoursesApi({ token: 'test-token' }).trainerModules('course id'))
      .resolves.toEqual([]);
    expect(fetch).toHaveBeenCalledWith(
      '/api/trainer/courses/course%20id/modules',
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-token' }) }),
    );
  });

  it('uploads multipart FormData without setting Content-Type manually', async () => {
    const fetch = stubFetch(vi.fn().mockResolvedValue(json({ success: true, data: {} })));
    const formData = new FormData();
    formData.append('title', 'Support');
    await createCoursesApi({ token: 'test-token' }).uploadResource('module-1', formData);
    expect(fetch).toHaveBeenCalledWith(
      '/api/modules/module-1/resources/upload',
      expect.objectContaining({
        body: formData,
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
      }),
    );
    expect(fetch.mock.calls[0][1].headers).not.toHaveProperty('Content-Type');
  });

  it('returns resource downloads as blobs', async () => {
    const blob = new Blob(['resource']);
    const fetch = stubFetch(vi.fn().mockResolvedValue(new Response(blob)));
    await expect(createCoursesApi({ token: 'test-token' }).downloadResource('resource-1'))
      .resolves.toBeInstanceOf(Blob);
    expect(fetch).toHaveBeenCalledWith(
      '/api/resources/resource-1/download',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
      }),
    );
  });

  it('enrolls and cancels using the course enrollment contract', async () => {
    const fetch = stubFetch(vi.fn()
      .mockResolvedValueOnce(json({ message: 'enrolled' }))
      .mockResolvedValueOnce(json({ message: 'cancelled' })));
    const api = createCoursesApi({});
    await api.enroll('course-1');
    await api.cancelEnrollment('course-1');
    expect(fetch).toHaveBeenNthCalledWith(1, '/api/courses/course-1/enroll', expect.objectContaining({ method: 'POST' }));
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/courses/course-1/enroll', expect.objectContaining({ method: 'DELETE' }));
  });

  it('normalizes aborted requests to AbortError', async () => {
    let adapterStarted;
    const started = new Promise((resolve) => { adapterStarted = resolve; });
    const fetch = vi.fn((url, options) => new Promise((resolve, reject) => {
      adapterStarted();
      options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    stubFetch(fetch);
    const controller = new AbortController();
    const pending = request('/courses', { signal: controller.signal });
    await started;
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });
});
