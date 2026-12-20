const configuredApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';
const apiUrlWithProtocol = /^https?:\/\//i.test(configuredApiUrl)
  ? configuredApiUrl
  : `https://${configuredApiUrl}`;
const normalizedApiUrl = apiUrlWithProtocol.replace(/\/+$/, '');

export const API_BASE_URL = normalizedApiUrl.endsWith('/api')
  ? normalizedApiUrl
  : `${normalizedApiUrl}/api`;