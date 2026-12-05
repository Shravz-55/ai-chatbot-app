// Small helper for talking to the backend REST API
export const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// Saved login token lives in the browser's localStorage
export const getToken = () => (typeof window !== 'undefined' ? localStorage.getItem('token') : null);

// api('/api/chat/conversations') or api('/api/auth/login', { method:'POST', body:{...} })
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed'); // surface server error messages
  return data;
}
