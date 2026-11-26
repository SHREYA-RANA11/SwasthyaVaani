
import { useCallback, useEffect, useMemo, useState } from 'react';
import API, {
  errorMessage,
  getMedicalDocuments,
  downloadMedicalDocument,
} from '../api';

export default function MedicalHistory() {
  const [prescriptions, setPrescriptions] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');

    const [prescriptionResult, documentResult] = await Promise.allSettled([
      API.get('/prescriptions'),
      getMedicalDocuments(),
    ]);

    if (prescriptionResult.status === 'fulfilled') {
      setPrescriptions(prescriptionResult.value.data || []);
    } else {
      setPrescriptions([]);
    }

    if (documentResult.status === 'fulfilled') {
      setDocuments(documentResult.value || []);
    } else {
      setDocuments([]);
    }

    if (
      prescriptionResult.status === 'rejected' &&
      documentResult.status === 'rejected'
    ) {
      setError('Could not load your medical history. Please try again.');
    }

    setLoading(false);
  }, []);

useEffect(() => {
  let ignore = false;

  async function fetchHistory() {
    const [prescriptionResult, documentResult] = await Promise.allSettled([
      API.get('/prescriptions'),
      getMedicalDocuments(),
    ]);

    if (ignore) return;

    if (prescriptionResult.status === 'fulfilled') {
      setPrescriptions(prescriptionResult.value.data || []);
    } else {
      setPrescriptions([]);
    }

    if (documentResult.status === 'fulfilled') {
      setDocuments(documentResult.value || []);
    } else {
      setDocuments([]);
    }

    if (
      prescriptionResult.status === 'rejected' &&
      documentResult.status === 'rejected'
    ) {
      setError('Could not load your medical history. Please try again.');
    }

    setLoading(false);
  }

  fetchHistory();

  return () => {
    ignore = true;
  };
}, []);
  const history = useMemo(() => {
    const prescriptionItems = prescriptions.map((item) => ({
      ...item,
      historyType: 'prescription',
      historyDate: item.created_at,
    }));

    const documentItems = documents.map((item) => ({
      ...item,
      historyType: 'document',
      historyDate: item.created_at,
    }));

    return [...prescriptionItems, ...documentItems].sort(
      (a, b) => new Date(b.historyDate) - new Date(a.historyDate)
    );
  }, [prescriptions, documents]);

  async function handleDownload(doc) {
    try {
      const blob = await downloadMedicalDocument(doc.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = doc.filename || 'medical-document.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  if (loading) {
    return <p className="muted">Loading your medical history...</p>;
  }

  return (
    <div className="medical-history">
      <div className="row-between">
        <div>
          <h3>Medical History Timeline</h3>
          <p className="muted">
            Your prescriptions and medical documents, newest first.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-ghost"
          onClick={loadHistory}
        >
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-err">{error}</div>}

      {!error && history.length === 0 ? (
        <p className="muted">
          No medical history records found yet.
        </p>
      ) : (
        <ul className="list">
          {history.map((item) => (
            <li
              key={`${item.historyType}-${item.id}`}
              className="history-item"
            >
              <div>
                <strong>
                  {item.historyType === 'prescription'
                    ? `💊 ${item.title}`
                    : `📄 ${item.title}`}
                </strong>

                <div className="muted">
                  {new Date(item.historyDate).toLocaleDateString()}
                  {' · '}
                  {item.historyType === 'prescription'
                    ? 'Prescription'
                    : item.document_type.replaceAll('_', ' ')}
                </div>

                {item.historyType === 'prescription' && (
                  <>
                    {item.doctor_name && (
                      <div className="muted">
                        Doctor: {item.doctor_name}
                      </div>
                    )}

                    {item.diagnosis && (
                      <div className="muted">
                        Diagnosis: {item.diagnosis}
                      </div>
                    )}

                    <div className="muted">
                      Status: {item.status}
                      {' · '}
                      Medicines: {item.medicine_count}
                    </div>

                    {item.needs_review && (
                      <span className="status st-due">
                        Needs healthcare worker review
                      </span>
                    )}
                  </>
                )}

                {item.historyType === 'document' && (
                  <>
                    {item.description && (
                      <div className="muted">
                        {item.description}
                      </div>
                    )}
                    <div className="muted">
                      File: {item.filename}
                    </div>
                  </>
                )}
              </div>

              {item.historyType === 'prescription' ? (
                <a
                  className="btn btn-ghost"
                  href={`/prescriptions/${item.id}`}
                >
                  Open
                </a>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => handleDownload(item)}
                >
                  Download
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
