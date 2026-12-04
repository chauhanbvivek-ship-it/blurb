const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");

export async function apiGet(path) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`);
  } catch {
    throw new Error(`Could not reach the Blurb API at ${API_BASE_URL}. Start the server and try again.`);
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.error || `The request failed (${response.status}).`);
  }
  return body;
}

export function getBooks(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== "" && value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  });
  return apiGet(`/api/books?${params.toString()}`);
}

export function getBook(bookId) {
  return apiGet(`/api/books/${bookId}`);
}

export function getBookCollection(bookId, collection) {
  return apiGet(`/api/books/${bookId}/${collection}`);
}
