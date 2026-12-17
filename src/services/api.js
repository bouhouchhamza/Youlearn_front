import axios from 'axios';
import { apiClient } from '../api/client.js';
import { ApiError, httpErrorMessages } from '../api/errors.js';

export { ApiError } from '../api/errors.js';

function normalizeCancellation(error, signal) {
  if (axios.isCancel(error) || signal?.aborted) {
    throw new DOMException('The operation was aborted.', 'AbortError');
  }
  throw error;
}

export async function request(path, { token, signal, onUnauthorized, method = 'GET', body } = {}) {
  let response;
  try {
    response = await apiClient.request({
      url: path,
      method,
      signal,
      data: body,
      authToken: token,
      onUnauthorized,
    });
  } catch (error) {
    normalizeCancellation(error, signal);
  }
  signal?.throwIfAborted();
  const data = response.data;
  if (typeof data === 'string') {
    throw new ApiError('Réponse du serveur illisible. Aucun succès ne peut être confirmé.', response.status);
  }
  if (data?.success === false) throw new ApiError('La requête a échoué.', response.status);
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
    if (!profile.status)     throw new ApiError(httpErrorMessages[403], 403);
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
        response = await apiClient.request({
          url: '/resources/' + encodeURIComponent(resourceId) + '/download',
          method: 'GET',
          responseType: 'blob',
          headers: { Accept: '*/*' },
          signal: options.signal,
          authToken: options.token,
          onUnauthorized: options.onUnauthorized,
          errorMessage: 'Impossible de télécharger cette ressource.',
        });
      } catch (error) {
        normalizeCancellation(error, options.signal);
      }
      options.signal?.throwIfAborted();
      return response.data;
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
