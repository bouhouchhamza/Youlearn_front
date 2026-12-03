const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

const messages = {
  400: 'Données invalides. Vérifiez votre saisie.',
  401: 'Session expirée ou invalide. Reconnectez-vous.',
  403: 'Accès refusé. Votre compte ne dispose pas de cette autorisation.',
  404: 'La ressource demandée est introuvable.',
  409: 'Conflit : ces données existent déjà ou ont changé.',
  500: 'Erreur du serveur. Réessayez plus tard.',
};
export class ApiError extends Error {
  constructor(message, status = 0) { super(message); this.name = 'ApiError'; this.status = status; }
}
export async function request(path, { token, signal, onUnauthorized, method = 'GET', body, formData = false } = {}) {
  let response;
  try {
    response = await fetch(API_BASE + path, {
      method, signal, credentials: 'omit',
      headers: { Accept: 'application/json',
        ...(!formData && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      ...(body !== undefined ? { body: formData ? body : JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (signal?.aborted || error.name === 'AbortError') throw error;
    throw new ApiError('Impossible de contacter le serveur. Vérifiez la connexion et réessayez.');
  }
  signal?.throwIfAborted();
  if (response.status === 401 && token) onUnauthorized?.();
  let data;
  try { data = await response.json(); }
  catch {
    if (!response.ok) throw new ApiError(messages[response.status] || 'La requête a échoué.', response.status);
    throw new ApiError('Réponse du serveur illisible. Aucun succès ne peut être confirmé.', response.status);
  }
  signal?.throwIfAborted();
  if (!response.ok || data?.success === false) {
    throw new ApiError((messages[response.status] || 'La requête a échoué.') +
      (typeof data?.message === 'string' ? ' ' + data.message : ''), response.status);
  }
  return data;
}
function courseResponse(data) {
  const course = data?.data;
  if (!course || typeof course._id !== 'string' || typeof course.title !== 'string' ||
      !['draft', 'published', 'archived'].includes(course.status)) {
    throw new ApiError('Réponse cours incompatible avec le contrat API. Rechargez avant de réessayer.');
  }
  return course;
}
export const authApi = {
  async login(credentials) {
    const data = await request('/auth/login', { method: 'POST', body: credentials });
    if (typeof data?.token !== 'string' || !data.token.trim()) throw new ApiError('JWT absent de la réponse de connexion.');
    return data.token;
  },
  async profile(token, signal) {
    const profile = await request('/auth/me', { token, signal });
    if (typeof profile?.fullName !== 'string' || typeof profile.email !== 'string' ||
        typeof profile.status !== 'boolean' || !['admin', 'learner', 'trainer'].includes(profile.role)) {
      throw new ApiError('Profil incompatible avec le contrat API.');
    }
    if (!profile.status) throw new ApiError(messages[403], 403);
    return profile;
  },
};
// Construction pure : aucune requête avant l'appel explicite d'une méthode.
export function createCoursesApi(options) {
  return {
    async listPublished(filters = {}) {
      const query = new URLSearchParams();
      if (filters.keyword) query.set('keyword', filters.keyword);
      if (filters.category) query.set('category', filters.category);
      if (filters.level) query.set('level', filters.level);
      if (filters.sort) query.set('sort', filters.sort);
      const suffix = query.toString() ? '?' + query.toString() : '';
      const data = await request('/courses' + suffix, options);
      if (!Array.isArray(data?.data)) throw new ApiError('Liste de cours incompatible avec le contrat API.');
      return data.data.map((course) => courseResponse({ data: course }));
    },
    async get(courseId) {
      return courseResponse(await request('/courses/' + encodeURIComponent(courseId), options));
    },
    async getModules(courseId) {
      const data = await request('/courses/' + encodeURIComponent(courseId) + '/modules', options);
      if (!Array.isArray(data?.data)) throw new ApiError('Liste des modules incompatible avec le contrat API.');
      return data.data;
    },
    async getResources(moduleId) {
      const data = await request('/modules/' + encodeURIComponent(moduleId) + '/resources', options);
      if (!Array.isArray(data?.data)) throw new ApiError('Liste des ressources incompatible avec le contrat API.');
      return data.data;
    },
    async getResourceContent(resourceId) {
      const data = await request('/resources/' + encodeURIComponent(resourceId) + '/content', options);
      return data?.data;
    },
    async downloadResource(resourceId) {
      let response;
      try {
        response = await fetch(API_BASE + '/resources/' + encodeURIComponent(resourceId) + '/download', {
          headers: {
            Accept: '*/*',
            ...(options.token ? { Authorization: 'Bearer ' + options.token } : {}),
          },
          signal: options.signal,
        });
      } catch (error) {
        if (options.signal?.aborted || error.name === 'AbortError') throw error;
        throw new ApiError('Impossible de contacter le serveur. Vérifiez la connexion et réessayez.');
      }
      options.signal?.throwIfAborted();
      if (response.status === 401 && options.token) options.onUnauthorized?.();
      if (!response.ok) throw new ApiError('Impossible de télécharger cette ressource.', response.status);
      return response.blob();
    },
    async enroll(courseId) {
      return request('/courses/' + encodeURIComponent(courseId) + '/enroll', { ...options, method: 'POST' });
    },
    async cancelEnrollment(courseId) {
      return request('/courses/' + encodeURIComponent(courseId) + '/enroll', { ...options, method: 'DELETE' });
    },
    async resume(courseId) {
      return request('/courses/' + encodeURIComponent(courseId) + '/resume', options);
    },
    async courseProgress(courseId) {
      return request('/courses/' + encodeURIComponent(courseId) + '/progress', options);
    },
    async completeResource(resourceId) {
      return request('/resources/' + encodeURIComponent(resourceId) + '/complete', { ...options, method: 'POST' });
    },
    async myEnrollments() {
      const data = await request('/courses/me/enrollments', options);
      if (!Array.isArray(data?.data)) throw new ApiError('Liste des inscriptions incompatible avec le contrat API.');
      return data.data;
    },
    async trainerCourses() {
      const data = await request('/trainer/courses', options);
      if (!Array.isArray(data?.data)) throw new ApiError('Liste des cours formateur incompatible avec le contrat API.');
      return data.data;
    },
    async trainerModules(courseId) {
      const data = await request('/trainer/courses/' + encodeURIComponent(courseId) + '/modules', options);
      if (!Array.isArray(data?.data)) throw new ApiError('Liste des modules formateur incompatible avec le contrat API.');
      return data.data;
    },
    async courseLearners(courseId) {
      const data = await request('/trainer/courses/' + encodeURIComponent(courseId) + '/learners', options);
      if (!Array.isArray(data?.data)) throw new ApiError('Liste des apprenants incompatible avec le contrat API.');
      return data.data;
    },
    async learnerProgress(courseId, learnerId) {
      return request('/trainer/courses/' + encodeURIComponent(courseId) + '/learners/' + encodeURIComponent(learnerId) + '/progress', options);
    },
    async createModule(courseId, values) {
      return request('/courses/' + encodeURIComponent(courseId) + '/modules', { ...options, method: 'POST', body: values });
    },
    async updateModule(moduleId, values) {
      return request('/modules/' + encodeURIComponent(moduleId), { ...options, method: 'PATCH', body: values });
    },
    async deleteModule(moduleId) {
      return request('/modules/' + encodeURIComponent(moduleId), { ...options, method: 'DELETE' });
    },
    async createResource(moduleId, values) {
      return request('/modules/' + encodeURIComponent(moduleId) + '/resources', { ...options, method: 'POST', body: values });
    },
    async updateResource(resourceId, values) {
      return request('/resources/' + encodeURIComponent(resourceId), { ...options, method: 'PATCH', body: values });
    },
    async deleteResource(resourceId) {
      return request('/resources/' + encodeURIComponent(resourceId), { ...options, method: 'DELETE' });
    },
    async uploadResource(moduleId, formData) {
      return request('/modules/' + encodeURIComponent(moduleId) + '/resources/upload', {
        ...options, method: 'POST', body: formData, formData: true,
      });
    },
    async save(course, id) {
      return courseResponse(await request(id ? '/courses/' + encodeURIComponent(id) : '/courses', {
        ...options, method: id ? 'PATCH' : 'POST', body: course,
      }));
    },
    async changePublication(id, publish) {
      return courseResponse(await request('/courses/' + encodeURIComponent(id) + (publish ? '/publish' : '/unpublish'), {
        ...options, method: 'PATCH',
      }));
    },
  };
}
