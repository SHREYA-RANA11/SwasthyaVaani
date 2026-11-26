
import { useEffect, useState } from 'react';
import {
  uploadMedicalDocument,
  getMedicalDocuments,
  downloadMedicalDocument,
  deleteMedicalDocument,
  errorMessage,
} from '../api';

export default function MedicalDocuments() {
  const [documents, setDocuments] = useState([]);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [documentType, setDocumentType] = useState('discharge_summary');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function loadDocuments() {
    try {
      const data = await getMedicalDocuments();
      setDocuments(data);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }

useEffect(() => {
  let ignore = false;

  async function fetchDocuments() {
    try {
      const data = await getMedicalDocuments();

      if (!ignore) {
        setDocuments(data);
        setError('');
      }
    } catch (err) {
      if (!ignore) {
        setError(errorMessage(err));
      }
    }
  }

  fetchDocuments();

  return () => {
    ignore = true;
  };
}, []);

  async function handleUpload(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!file) {
      setError('Please select a PDF file.');
      return;
    }

    if (file.type !== 'application/pdf' &&
        !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF documents are allowed.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be below 10 MB.');
      return;
    }

    if (!title.trim()) {
      setError('Please enter a document title.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title.trim());
    formData.append('document_type', documentType);
    formData.append('description', description.trim());

    setBusy(true);

    try {
      await uploadMedicalDocument(formData);
      setFile(null);
      setTitle('');
      setDescription('');
      document.getElementById('medical-document-file').value = '';
      setMessage('Medical document uploaded successfully.');
      await loadDocuments();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload(doc) {
    try {
      const blob = await downloadMedicalDocument(doc.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.filename || 'medical-document.pdf';
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function handleDelete(doc) {
    if (!window.confirm(`Delete "${doc.title}"? This cannot be undone.`)) {
      return;
    }

    try {
      await deleteMedicalDocument(doc.id);
      setMessage('Document deleted successfully.');
      await loadDocuments();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="medical-documents">
      <form className="upload-fields" onSubmit={handleUpload}>
        <h3>Upload medical document</h3>

        <label>Document title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Hospital discharge summary"
            disabled={busy}
            required
          />
        </label>

        <label>Document type
          <select
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value)}
            disabled={busy}
          >
            <option value="discharge_summary">Discharge Summary</option>
            <option value="medical_report">Medical Report</option>
            <option value="other">Other</option>
          </select>
        </label>

        <label>Description (optional)
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add a short description"
            disabled={busy}
          />
        </label>

        <label>Select PDF
          <input
            id="medical-document-file"
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            disabled={busy}
          />
        </label>

        {file && (
          <p className="muted">
            Selected: {file.name} · {(file.size / 1024).toFixed(1)} KB
          </p>
        )}

        {error && <div className="alert alert-err">{error}</div>}
        {message && <div className="alert alert-ok">{message}</div>}

        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Uploading…' : 'Upload document'}
        </button>
      </form>

      <div className="documents-list">
        <div className="row-between">
          <h3>My medical documents</h3>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={loadDocuments}
          >
            Refresh
          </button>
        </div>

        {documents.length === 0 ? (
          <p className="muted">No medical documents uploaded yet.</p>
        ) : (
          <ul className="list">
            {documents.map((doc) => (
              <li key={doc.id}>
                <div>
                  <strong>{doc.title}</strong>
                  <div className="muted">
                    {doc.document_type.replaceAll('_', ' ')}
                    {' · '}
                    {new Date(doc.created_at).toLocaleDateString()}
                  </div>
                  {doc.description && (
                    <p className="muted">{doc.description}</p>
                  )}
                </div>

                <div className="btn-row">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => handleDownload(doc)}
                  >
                    Download
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => handleDelete(doc)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
