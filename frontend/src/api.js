
import axios from 'axios';

// Backend API configuration
const API = axios.create({
  baseURL:
  import.meta.env.VITE_API_URL ||
  'http://127.0.0.1:8000',
});

// Automatically attach JWT token
API.interceptors.request.use((req) => {
  const token = localStorage.getItem('token');

  if (token) {
    req.headers.Authorization = `Bearer ${token}`;
  }

  return req;
});

// Convert errors into readable messages
export function errorMessage(err) {
  const data = err?.response?.data;

  if (!err?.response) {
    return 'Cannot reach the server. Is the backend running?';
  }

  if (Array.isArray(data?.detail)) {
    const detail = data.detail[0];
    return `${detail.loc?.[detail.loc.length - 1] ?? 'input'}: ${detail.msg}`;
  }

  return data?.detail || 'Something went wrong. Please try again.';
}

// Profile APIs
export async function getMyProfile() {
  const response = await API.get('/auth/me');
  return response.data;
}

export async function updateMyProfile(profileData) {
  const response = await API.put('/auth/me', profileData);
  return response.data;
}

// Medical document APIs
export async function uploadMedicalDocument(formData) {
  const response = await API.post('/documents/', formData);
  return response.data;
}

export async function getMedicalDocuments(patientId = null) {
  const response = await API.get('/documents/', {
    params: patientId ? { patient_id: patientId } : {},
  });
  return response.data;
}

export async function downloadMedicalDocument(documentId) {
  const response = await API.get(
    `/documents/${documentId}/file`,
    { responseType: 'blob' }
  );
  return response.data;
}

export async function deleteMedicalDocument(documentId) {
  const response = await API.delete(`/documents/${documentId}`);
  return response.data;
}

// Healthcare content APIs
export async function getHealthContent(params = {}) {
  const response = await API.get('/health-content/', { params });
  return response.data;
}

export async function getHealthContentById(contentId) {
  const response = await API.get(`/health-content/${contentId}`);
  return response.data;
}

export async function createHealthContent(contentData) {
  const response = await API.post('/health-content/', contentData);
  return response.data;
}

export async function updateHealthContent(contentId, contentData) {
  const response = await API.put(
    `/health-content/${contentId}`,
    contentData
  );
  return response.data;
}

export async function deleteHealthContent(contentId) {
  const response = await API.delete(`/health-content/${contentId}`);
  return response.data;
}

// Admin APIs
export async function getAdminStats() {
  const response = await API.get('/admin/stats');
  return response.data;
}

export async function getAdminUsers(role = '') {
  const response = await API.get('/admin/users', {
    params: role ? { role } : {},
  });
  return response.data;
}

export async function updateAdminUserStatus(userId, isActive) {
  const response = await API.patch(
    `/admin/users/${userId}/active`,
    { is_active: isActive }
  );
  return response.data;
}

export async function getAdminPrescriptions(params = {}) {
  const response = await API.get('/prescriptions', { params });
  return response.data;
}

export async function getBackendHealth() {
  const response = await API.get('/health');
  return response.data;
}
// Health Assistant API
export async function askHealthAssistant(question, language) {
  const response = await API.post('/health-assistant/ask', {
    question,
    language,
  });

  return response.data;
}
export async function speakGujarati(text) {
  const response = await API.post(
    '/health-assistant/speak',
    { text },
    { responseType: 'blob' }
  );

  return response.data;
}

export default API;
