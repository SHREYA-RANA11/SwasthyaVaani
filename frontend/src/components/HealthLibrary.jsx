
import { useEffect, useState } from 'react';
import {
  getHealthContent,
  errorMessage,
} from '../api';

const CATEGORIES = [
  'All',
  'Common Diseases',
  'Symptoms',
  'Prevention',
  'Hygiene',
  'Nutrition',
  'Health Awareness',
];

const LANGUAGES = ['English', 'Hindi', 'Gujarati'];

export default function HealthLibrary() {
  const [articles, setArticles] = useState([]);
  const [language, setLanguage] = useState('English');
  const [category, setCategory] = useState('All');
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;

    async function fetchArticles() {
      setLoading(true);
      setError('');

      try {
        const params = { language };

        if (category !== 'All') {
          params.category = category;
        }

        const data = await getHealthContent(params);

        if (!ignore) {
          setArticles(data);
        }
      } catch (err) {
        if (!ignore) {
          setError(errorMessage(err));
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchArticles();

    return () => {
      ignore = true;
    };
  }, [language, category]);

  return (
    <div className="health-library">
      <div className="row-between">
        <div>
          <h3>Healthcare Learning Library</h3>
          <p className="muted">
            General health education in your preferred language.
          </p>
        </div>
      </div>

      <div className="upload-fields">
        <label>
          Select language
          <select
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              setSelectedArticle(null);
            }}
          >
            {LANGUAGES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>

        <label>
          Select category
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setSelectedArticle(null);
            }}
          >
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>

      {error && <div className="alert alert-err">{error}</div>}

      {selectedArticle ? (
        <article className="card">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setSelectedArticle(null)}
          >
            ← Back to articles
          </button>

          <h2>{selectedArticle.title}</h2>
          <p className="muted">
            {selectedArticle.category} · {selectedArticle.language}
          </p>

          {selectedArticle.summary && (
            <p><strong>{selectedArticle.summary}</strong></p>
          )}

          <p style={{ whiteSpace: 'pre-wrap' }}>
            {selectedArticle.content}
          </p>

          <p className="muted">
            Educational information only. This content is not a substitute
            for professional medical advice.
          </p>
        </article>
      ) : loading ? (
        <p className="muted">Loading healthcare articles...</p>
      ) : articles.length === 0 ? (
        <p className="muted">
          No published articles found for this language and category yet.
        </p>
      ) : (
        <ul className="list">
          {articles.map((article) => (
            <li key={article.id}>
              <div>
                <strong>{article.title}</strong>
                <div className="muted">
                  {article.category} · {article.language}
                </div>
                {article.summary && (
                  <p className="muted">{article.summary}</p>
                )}
              </div>

              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setSelectedArticle(article)}
              >
                Read
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="muted">
        For personal symptoms, diagnosis or treatment, consult a qualified
        healthcare professional.
      </p>
    </div>
  );
}

