export const httpErrorMessages = {
  400: 'Données invalides. Vérifiez votre saisie.',
  401: 'Session expirée ou invalide. Reconnectez-vous.',
  403: 'Accès refusé. Votre compte ne dispose pas de cette autorisation.',
  404: 'La ressource demandée est introuvable.',
  409: 'Conflit : ces données existent déjà ou ont changé.',
  500: 'Erreur du serveur. Réessayez plus tard.',
};

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function normalizeHttpError(error) {
  if (error instanceof ApiError) return error;
  if (error.response) {
    const status = error.response.status;
    return new ApiError(httpErrorMessages[status] || 'La requête a échoué.', status);
  }
  return new ApiError('Impossible de contacter le serveur. Vérifiez la connexion et réessayez.');
}
