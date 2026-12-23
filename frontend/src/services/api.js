const ENV_API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const ENV_WS_URL = (import.meta.env.VITE_WS_URL || '').trim().replace(/\/+$/, '');

export function getApiBaseUrl() {
  return ENV_API_URL;
}

export function buildWsUrl(matchId = 'demo', since = null) {
  let base = ENV_WS_URL;
  if (!base) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    base = `${protocol}//${window.location.host}/ws`;
  }
  const params = new URLSearchParams({ matchId });
  if (since !== null && since !== undefined && Number.isFinite(Number(since)) && Number(since) >= 0) {
    params.set('since', String(Math.floor(Number(since))));
  }
  return `${base}?${params.toString()}`;
}

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const url = `${ENV_API_URL}${path}`;
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      data.error || `Request failed with status ${response.status}`,
      response.status,
      data.code
    );
  }
  return data;
}

export const api = {
  health: () => apiRequest('/api/health'),
  signup: (payload) => apiRequest('/api/auth/signup', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/api/auth/login', { method: 'POST', body: payload }),
  me: (token) => apiRequest('/api/auth/me', { token }),
  getMatches: () => apiRequest('/api/matches'),
  getMatch: (id = 'demo') => apiRequest(`/api/matches/${encodeURIComponent(id)}`),
  getBallsSince: (id = 'demo', since = 0) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/balls?since=${encodeURIComponent(since)}`),
  getPredictions: (id = 'demo', token) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/predictions`, { token }),
  submitPrediction: (id = 'demo', payload, token) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/predictions`, {
      method: 'POST',
      body: payload,
      token,
    }),
  getLeaderboard: (id = 'demo') =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/leaderboard`),
  getChat: (id = 'demo') =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/chat`),
  sendChat: (id = 'demo', text, token) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/chat`, {
      method: 'POST',
      body: { text },
      token,
    }),
  askMatch: (id = 'demo', question, token) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/ask`, {
      method: 'POST',
      body: { question },
      token,
    }),
  simulate: (id = 'demo', token) =>
    apiRequest(`/api/matches/${encodeURIComponent(id)}/simulate`, {
      method: 'POST',
      token,
    }),
  adminOverview: (token) => apiRequest('/api/admin/overview', { token }),
  adminUsers: (token) => apiRequest('/api/admin/users', { token }),
  adminPredictions: (token) => apiRequest('/api/admin/predictions', { token }),
  adminChat: (token) => apiRequest('/api/admin/chat', { token }),
};
