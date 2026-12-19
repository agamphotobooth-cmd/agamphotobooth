// In production builds, always use same-origin /api routes (no localhost baked into dist/)
const API_BASE = import.meta.env.PROD
  ? ''
  : (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function authFetch(path, accessToken, options = {}) {
  return apiFetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers || {}),
    },
  });
}

export function fetchAllocatedDashboard(accessToken) {
  return authFetch('/api/dashboard', accessToken);
}

export function updateStudioProfile(accessToken, studioName) {
  return authFetch('/api/profile', accessToken, {
    method: 'PATCH',
    body: JSON.stringify({ studio_name: studioName }),
  });
}

export function fetchEvents(accessToken) {
  return authFetch('/api/events', accessToken);
}

export function createEvent(accessToken, payload) {
  return authFetch('/api/events', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteEvent(accessToken, eventId) {
  return authFetch(`/api/events?id=${encodeURIComponent(eventId)}`, accessToken, {
    method: 'DELETE',
  });
}

export function updateEventKioskSettings(accessToken, payload) {
  return authFetch('/api/events', accessToken, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchEventPhotos(accessToken, eventId) {
  return authFetch(`/api/photos?eventId=${encodeURIComponent(eventId)}`, accessToken);
}

export function signPhotoUpload(accessToken, { eventId, mimeType, fileSize }) {
  return authFetch('/api/photos', accessToken, {
    method: 'POST',
    body: JSON.stringify({ action: 'sign', eventId, mimeType, fileSize }),
  });
}

export function confirmPhotoUpload(
  accessToken,
  { eventId, storagePath, fileSize, source, groupType, backdropId, consentAcceptedAt }
) {
  return authFetch('/api/photos', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      action: 'confirm',
      eventId,
      storagePath,
      fileSize,
      source,
      groupType,
      backdropId,
      consentAcceptedAt,
    }),
  });
}

export function togglePhotoVisibility(accessToken, photoId, isHidden) {
  return authFetch('/api/photos', accessToken, {
    method: 'PATCH',
    body: JSON.stringify({ photoId, is_hidden: isHidden }),
  });
}

export function deletePhoto(accessToken, photoId) {
  return authFetch(`/api/photos?id=${encodeURIComponent(photoId)}`, accessToken, {
    method: 'DELETE',
  });
}

export function fetchPublicGallery(slug) {
  return apiFetch(`/api/gallery?slug=${encodeURIComponent(slug)}`);
}

export function fetchSinglePublicPhoto(photoId) {
  return apiFetch(`/api/gallery?photoId=${encodeURIComponent(photoId)}`);
}

export function fetchAiCapabilities(accessToken) {
  return authFetch('/api/ai', accessToken);
}

export function generateCustomAiBackdrop(accessToken, { prompt, style, orientation }) {
  return authFetch('/api/ai', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      action: 'generate-backdrop',
      prompt,
      style,
      orientation,
    }),
  });
}

export function requestCloudBgRemoval(accessToken, imageBase64) {
  return authFetch('/api/ai', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      action: 'remove-bg',
      imageBase64,
    }),
  });
}
