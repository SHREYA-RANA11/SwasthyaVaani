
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

const HEALTH_TIPS = [
  {
    category: 'Hygiene',
    translations: {
      English: {
        title: 'Wash Your Hands Regularly',
        content: 'Wash your hands with soap and clean water, especially before eating and after using the toilet.',
      },
      Hindi: {
        title: 'अपने हाथ नियमित रूप से धोएं',
        content: 'खाने से पहले और शौचालय का उपयोग करने के बाद साबुन और साफ पानी से हाथ धोएं।',
      },
      Gujarati: {
        title: 'નિયમિત રીતે હાથ ધુઓ',
        content: 'જમતા પહેલાં અને શૌચાલયનો ઉપયોગ કર્યા પછી સાબુ અને સ્વચ્છ પાણીથી હાથ ધુઓ.',
      },
    },
  },
  {
    category: 'Nutrition',
    translations: {
      English: {
        title: 'Eat a Balanced Diet',
        content: 'Include fruits, vegetables, whole grains and different nutritious foods in your daily meals.',
      },
      Hindi: {
        title: 'संतुलित आहार लें',
        content: 'अपने रोज़ाना के भोजन में फल, सब्जियां, साबुत अनाज और पौष्टिक खाद्य पदार्थ शामिल करें।',
      },
      Gujarati: {
        title: 'સંતુલિત આહાર લો',
        content: 'તમારા રોજિંદા ભોજનમાં ફળો, શાકભાજી, આખા અનાજ અને પૌષ્ટિક ખોરાકનો સમાવેશ કરો.',
      },
    },
  },
  {
    category: 'Prevention',
    translations: {
      English: {
        title: 'Stay Physically Active',
        content: 'Try to include regular walking or other suitable physical activity in your daily routine.',
      },
      Hindi: {
        title: 'शारीरिक रूप से सक्रिय रहें',
        content: 'अपनी दिनचर्या में नियमित रूप से टहलना या अन्य उपयुक्त शारीरिक गतिविधि शामिल करें।',
      },
      Gujarati: {
        title: 'શારીરિક રીતે સક્રિય રહો',
        content: 'તમારી દિનચર્યામાં નિયમિત ચાલવું અથવા અન્ય યોગ્ય શારીરિક પ્રવૃત્તિનો સમાવેશ કરો.',
      },
    },
  },
  {
    category: 'Health Awareness',
    translations: {
      English: {
        title: 'Get Enough Sleep',
        content: 'Maintain a regular sleep schedule and create a comfortable environment for restful sleep.',
      },
      Hindi: {
        title: 'पर्याप्त नींद लें',
        content: 'नियमित समय पर सोने की आदत बनाएं और आरामदायक नींद के लिए अच्छा वातावरण रखें।',
      },
      Gujarati: {
        title: 'પૂરતી ઊંઘ લો',
        content: 'નિયમિત સમયે સૂવાની આદત રાખો અને સારી ઊંઘ માટે આરામદાયક વાતાવરણ બનાવો.',
      },
    },
  },
  {
    category: 'Prevention',
    translations: {
      English: {
        title: 'Keep Vaccinations Updated',
        content: 'Ask a qualified healthcare professional about recommended vaccinations for you and your family.',
      },
      Hindi: {
        title: 'टीकाकरण समय पर करवाएं',
        content: 'अपने और अपने परिवार के लिए आवश्यक टीकों के बारे में योग्य स्वास्थ्यकर्मी से पूछें।',
      },
      Gujarati: {
        title: 'રસીકરણ સમયસર કરાવો',
        content: 'તમારા અને તમારા પરિવાર માટે જરૂરી રસી વિશે લાયક આરોગ્યકર્મીની સલાહ લો.',
      },
    },
  },
  {
    category: 'Hygiene',
    translations: {
      English: {
        title: 'Drink Safe Water',
        content: 'Use clean and safe drinking water. Store drinking water in a clean, covered container.',
      },
      Hindi: {
        title: 'सुरक्षित पानी पिएं',
        content: 'पीने के लिए साफ और सुरक्षित पानी का उपयोग करें। पानी को साफ और ढके हुए बर्तन में रखें।',
      },
      Gujarati: {
        title: 'સુરક્ષિત પાણી પીવો',
        content: 'પીવા માટે સ્વચ્છ અને સુરક્ષિત પાણીનો ઉપયોગ કરો. પાણીને સ્વચ્છ અને ઢાંકેલા વાસણમાં રાખો.',
      },
    },
  },
];


export default function HealthLibrary() {
  const [articles, setArticles] = useState([]);
  const [language, setLanguage] = useState('English');
  const [category, setCategory] = useState('All');
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const categoryIcons = {
    'Hygiene': '🧼',
    'Nutrition': '🥗',
    'Prevention': '🛡️',
    'Health Awareness': '💚',
    'Symptoms': '🩺',
    'Common Diseases': '🏥',
  };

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

        if (!ignore) setArticles(data);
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
  }, [language, category]);

  const visibleTips = HEALTH_TIPS.filter(
    tip => category === 'All' || tip.category === category
  );

  return (
    <div className="health-library">

      <div className="health-library-intro">
        <span className="health-intro-icon">💚</span>
        <div>
          <h3>Your Daily Guide to Better Health</h3>
          <p>Simple health knowledge for a healthier everyday life.</p>
        </div>
      </div>

      <div className="health-filter-panel">
        <label>
          🌐 Choose your language
          <select
            value={language}
            onChange={e => {
              setLanguage(e.target.value);
              setSelectedArticle(null);
            }}
          >
            {LANGUAGES.map(item => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>

        <label>
          📚 Explore health topics
          <select
            value={category}
            onChange={e => {
              setCategory(e.target.value);
              setSelectedArticle(null);
            }}
          >
            {CATEGORIES.map(item => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>

      {error && <div className="alert alert-err">{error}</div>}

      {selectedArticle ? (
        <article className="health-article-detail">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setSelectedArticle(null)}
          >
            ← Back to Health Tips
          </button>

          <div className="health-detail-icon">
            {categoryIcons[selectedArticle.category] || '💚'}
          </div>

          <span className="health-tip-category">
            {selectedArticle.category}
          </span>

          <h2>{selectedArticle.title}</h2>

          <p className="muted">
            Language: {selectedArticle.language}
          </p>

          {selectedArticle.summary && (
            <p><strong>{selectedArticle.summary}</strong></p>
          )}

          <p className="health-detail-content">
            {selectedArticle.content}
          </p>

          <p className="health-safety-note">
            💚 This information is for general education and does not
            replace advice from a qualified healthcare professional.
          </p>
        </article>
      ) : (
        <>
          <div className="health-section-heading">
            <div>
              <h3>🌿 Health Tips</h3>
              <p>Small healthy habits can make a big difference.</p>
            </div>
            <span>{visibleTips.length} Tips</span>
          </div>

          <div className="health-tips-grid">
            {visibleTips.map((tip, index) => {
              const translated = tip.translations[language];

              return (
                <article className="health-tip-card" key={index}>
                  <div className="health-tip-top">
                    <div className="health-tip-icon">
                      {categoryIcons[tip.category] || '💚'}
                    </div>
                    <span className="health-tip-category">
                      {tip.category}
                    </span>
                  </div>

                  <h3>{translated.title}</h3>
                  <p>{translated.content}</p>

                  <button
                    type="button"
                    className="health-read-button"
                    onClick={() => setSelectedArticle({
                      title: translated.title,
                      content: translated.content,
                      category: tip.category,
                      language,
                      summary: '',
                    })}
                  >
                    Learn more <span>→</span>
                  </button>
                </article>
              );
            })}
          </div>

          {loading ? (
            <p className="muted">Loading published articles...</p>
          ) : articles.length > 0 ? (
            <>
              <div className="health-section-heading">
                <div>
                  <h3>📖 Published Health Articles</h3>
                  <p>More information from your healthcare library.</p>
                </div>
              </div>

              <div className="health-published-list">
                {articles.map(article => (
                  <div className="health-published-card" key={article.id}>
                    <div>
                      <strong>{article.title}</strong>
                      <p className="muted">
                        {article.category} · {article.language}
                      </p>
                      {article.summary && (
                        <p>{article.summary}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setSelectedArticle(article)}
                    >
                      Read
                    </button>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="muted">
              No additional published articles are available yet.
            </p>
          )}
        </>
      )}

      <div className="health-library-disclaimer">
        <span>ℹ️</span>
        <p>
          For personal symptoms, diagnosis or treatment, please
          consult a qualified healthcare professional.
        </p>
      </div>
    </div>
  );
}
