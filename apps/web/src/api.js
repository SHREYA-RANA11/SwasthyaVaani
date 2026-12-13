// Small fetch wrapper. Adds the JWT and throws readable errors.
export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = data.error;
    throw new Error(typeof e === 'string' ? e : 'Please check the form and try again.');
  }
  return data;
}

// Multipart upload (images). The browser sets the Content-Type boundary itself.
export async function upload(path, formData) {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Upload failed. Please try again.');
  return data;
}

// TTS audio request (returns WAV audio instead of JSON)
export async function apiAudio(path, body) {
  const token = localStorage.getItem('token');

  const res = await fetch(`/api${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : 'Speech generation failed. Please try again.'
    );
  }

  return await res.blob();
}
