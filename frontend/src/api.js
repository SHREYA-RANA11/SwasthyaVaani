import axios from 'axios';

// Backend API configuration
const API = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    'http://127.0.0.1:8000',
});

// Automatically attach JWT token to requests
API.interceptors.request.use((req) => {
  const token = localStorage.getItem('token');

  if (token) {
    req.headers.Authorization = `Bearer ${token}`;
  }

  return req;
});

// Convert backend/network errors into readable messages
export function errorMessage(err) {
  const data = err?.response?.data;

  if (!err?.response) {
    return 'Cannot reach the server. Is the backend running?';
  }

  if (Array.isArray(data?.detail)) {
    const d = data.detail[0];

    return `${d.loc?.[d.loc.length - 1] ?? 'input'}: ${d.msg}`;
  }

  return data?.detail || 'Something went wrong. Please try again.';
}

// Get the logged-in user's profile
export async function getMyProfile() {
  const response = await API.get('/auth/me');
  return response.data;
}

// Update the logged-in user's profile
export async function updateMyProfile(profileData) {
  const response = await API.put('/auth/me', profileData);
  return response.data;
}
// ================= MEDICAL DOCUMENT APIs =================

// Upload a medical document
export async function uploadMedicalDocument(formData) {
  const response = await API.post('/documents/', formData);
  return response.data;
}

// Get medical documents
export async function getMedicalDocuments(patientId = null) {
  const response = await API.get('/documents/', {
    params: patientId ? { patient_id: patientId } : {},
  });
  return response.data;
}

// Download a medical document
export async function downloadMedicalDocument(documentId) {
  const response = await API.get(
    `/documents/${documentId}/file`,
    { responseType: 'blob' }
  );
  return response.data;
}

// Delete a medical document
export async function deleteMedicalDocument(documentId) {
  const response = await API.delete(`/documents/${documentId}`);
  return response.data;
}
// Healthcare Content Repository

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
export default API;