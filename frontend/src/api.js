const configuredApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';
const apiUrlWithProtocol = /^https?:\/\//i.test(configuredApiUrl)
  ? configuredApiUrl
  : `https://${configuredApiUrl}`;
const normalizedApiUrl = apiUrlWithProtocol.replace(/\/+$/, '');
const renderHostMatch = normalizedApiUrl.match(/^https:\/\/([a-z0-9-]+)$/i);
const apiUrlWithRenderDomain = renderHostMatch
  ? `https://${renderHostMatch[1]}.onrender.com`
  : normalizedApiUrl;

export const API_BASE_URL = apiUrlWithRenderDomain.endsWith('/api')
  ? apiUrlWithRenderDomain
  : `${apiUrlWithRenderDomain}/api`;