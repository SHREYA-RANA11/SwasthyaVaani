
import { useCallback, useEffect, useState } from 'react';
import {
  getHealthContent,
  createHealthContent,
  updateHealthContent,
  deleteHealthContent,
  errorMessage,
} from '../api';

const EMPTY_FORM = {
  title: '',
  category: 'Health Awareness',
  language: 'English',
  summary: '',
  content: '',
  is_published: false,
};

const CATEGORIES = [
  'Common Diseases',
  'Symptoms',
  'Prevention',
  'Hygiene',
  'Nutrition',
  'Health Awareness',
];

export default function HealthContentManager() {
  const [articles, setArticles] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadArticles = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getHealthContent();
      setArticles(data);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;

    async function fetchArticles() {
      try {
        const data = await getHealthContent();
        if (!ignore) {
          setArticles(data);
          setError('');
        }
      } catch (err) {
        if (!ignore) setError(errorMessage(err));
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    fetchArticles();

    return () => {
      ignore = true;
    };
  }, []);

  function changeField(e) {
    const { name, value, type, checked } = e.target;
    setForm((previous) => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }));
  }

  function startEditing(article) {
    setEditingId(article.id);
    setForm({
      title: article.title,
      category: article.category,
      language: article.language,
      summary: article.summary || '',
      content: article.content,
      is_published: article.is_published,
    });
    setMessage('');
    setError('');
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    const payload = {
      ...form,
      summary: form.summary.trim() || null,
    };

    try {
      if (editingId !== null) {
        await updateHealthContent(editingId, payload);
        setMessage('Article updated successfully.');
      } else {
        await createHealthContent(payload);
        setMessage('Article created successfully.');
      }

      resetForm();
      await loadArticles();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(article) {
    setError('');
    setMessage('');

    try {
      await updateHealthContent(article.id, {
        is_published: !article.is_published,
      });
      setMessage(
        article.is_published
          ? 'Article unpublished.'
          : 'Article published successfully.'
      );
      await loadArticles();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function handleDelete(article) {
    if (!window.confirm(`Delete "${article.title}"? This cannot be undone.`)) {
      return;
    }

    setError('');
    setMessage('');

    try {
      await deleteHealthContent(article.id);
      setMessage('Article deleted successfully.');
      if (editingId === article.id) resetForm();
      await loadArticles();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="health-content-manager">
      <form className="upload-fields" onSubmit={handleSubmit}>
        <h3>{editingId !== null ? 'Edit article' : 'Create healthcare article'}</h3>

        <label>
          Article title
          <input
            name="title"
            value={form.title}
            onChange={changeField}
            minLength={3}
            maxLength={200}
            required
            disabled={saving}
            placeholder="Enter article title"
          />
        </label>

        <label>
          Category
          <select
            name="category"
            value={form.category}
            onChange={changeField}
            disabled={saving}
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </label>

        <label>
          Language
          <select
            name="language"
            value={form.language}
            onChange={changeField}
            disabled={saving}
          >
            <option>English</option>
            <option>Hindi</option>
            <option>Gujarati</option>
          </select>
        </label>

        <label>
          Short summary
          <textarea
            name="summary"
            value={form.summary}
            onChange={changeField}
            maxLength={500}
            disabled={saving}
            placeholder="Write a short introduction"
          />
        </label>

        <label>
          Full article content
          <textarea
            name="content"
            value={form.content}
            onChange={changeField}
            minLength={10}
            required
            disabled={saving}
            rows={7}
            placeholder="Write educational healthcare information..."
          />
        </label>

        <label className="check">
          <input
            type="checkbox"
            name="is_published"
            checked={form.is_published}
            onChange={changeField}
            disabled={saving}
          />
          Publish immediately
        </label>

        {error && <div className="alert alert-err">{error}</div>}
        {message && <div className="alert alert-ok">{message}</div>}

        <div className="btn-row">
          <button className="btn btn-primary" disabled={saving}>
            {saving
              ? 'Saving...'
              : editingId !== null
                ? 'Update article'
                : 'Create article'}
          </button>

          {editingId !== null && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={resetForm}
              disabled={saving}
            >
              Cancel editing
            </button>
          )}
        </div>
      </form>

      <div className="documents-list">
        <div className="row-between">
          <h3>Manage healthcare articles</h3>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={loadArticles}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="muted">Loading articles...</p>
        ) : articles.length === 0 ? (
          <p className="muted">No articles created yet.</p>
        ) : (
          <ul className="list">
            {articles.map((article) => (
              <li key={article.id}>
                <div>
                  <strong>{article.title}</strong>
                  <div className="muted">
                    {article.category} · {article.language}
                  </div>
                  <span className={`badge ${article.is_published ? 'ok' : 'off'}`}>
                    {article.is_published ? 'Published' : 'Draft'}
                  </span>
                </div>

                <div className="btn-row">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => startEditing(article)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => togglePublish(article)}
                  >
                    {article.is_published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => handleDelete(article)}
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
