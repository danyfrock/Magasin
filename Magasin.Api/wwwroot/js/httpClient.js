// =============================================================================
// Constantes HTTP (transport / requêtes)
// =============================================================================
export const HTTP_METHODES = Object.freeze({
  GET:    "GET",
  POST:   "POST",
  PUT:    "PUT",
  PATCH:  "PATCH",
  DELETE: "DELETE",
});

export const HTTP_STATUTS = Object.freeze({
  NO_CONTENT: 204,
  NOT_FOUND:  404,
});


const HEADER_CONTENT_TYPE = "Content-Type";
const HEADER_RESPONSE_CONTENT_TYPE = "content-type";
const TYPE_JSON = "application/json";

// =============================================================================
// Client HTTP
// =============================================================================
export async function apiCall(url, options = {}) {
  const defaultHeaders = {};
  if (options.body && !(options.body instanceof FormData)) {
    defaultHeaders[HEADER_CONTENT_TYPE] = TYPE_JSON;
  }

  const response = await fetch(url, {
    ...options,
    headers: { ...defaultHeaders, ...(options.headers || {}) }
  });

  if (!response.ok) {
    // On conserve l'objet response pour permettre de gérer les statuts spécifiques (ex: 404) dans les fonctions appelantes
    const error = new Error(`Erreur serveur (${response.status})`);
    error.response = response;
    throw error;
  }

  const contentType = response.headers.get(HEADER_RESPONSE_CONTENT_TYPE);
  if (contentType && contentType.includes(TYPE_JSON)) {
    return await response.json();
  }
  return null;
}
