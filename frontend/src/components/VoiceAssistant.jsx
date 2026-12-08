import { useEffect, useRef, useState } from 'react';
import API, { errorMessage } from '../api';
import { speak, stopSpeaking } from '../speech';


const LANGUAGES = {
  English: 'en-IN',
  Hindi: 'hi-IN',
  Gujarati: 'gu-IN',
  Marathi: 'mr-IN',
  Bengali: 'bn-IN',
  Tamil: 'ta-IN',
  Telugu: 'te-IN',
  Kannada: 'kn-IN',
  Malayalam: 'ml-IN',
  Punjabi: 'pa-IN',
  Odia: 'or-IN',
  Assamese: 'as-IN',
};


export default function VoiceAssistant({ preferredLanguage = 'English' }) {
  const [language, setLanguage] = useState(
    LANGUAGES[preferredLanguage] ? preferredLanguage : 'English'
  );
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recognitionRef = useRef(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  function startListening() {
    setError('');
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        'Speech recognition is not supported in this browser. Please type your question.'
      );
      return;
    }

    recognitionRef.current?.abort();

    const recognition = new SpeechRecognition();
    recognition.lang = LANGUAGES[language];
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setQuestion(transcript);
    };

    recognition.onerror = (event) => {
      setError(
        event.error === 'not-allowed'
          ? 'Please allow microphone access in your browser settings.'
          : 'Could not recognize your speech. Please try again or type your question.'
      );
      setListening(false);
    };

    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      setListening(false);
      setError('Unable to start the microphone. Please try again.');
    }
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setListening(false);
  }

  async function askQuestion(event) {
    event.preventDefault();

    const text = question.trim();
    if (text.length < 3 || loading) return;

    setLoading(true);
    setError('');
    setAnswer('');
    stopSpeaking();

    try {
      const response = await API.post('/health-assistant/ask', {
        question: text,
        language,
      });

      setAnswer(response.data.answer);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function readAnswer() {
    if (!answer) return;

    const worked = speak(answer, language);

    if (!worked) {
      setError(
        `A ${language} speech voice is unavailable on this device.`
      );
    }
  }

  return (
    <section className="card">
      <h2>🎙️ Voice Health Assistant</h2>

      <p className="muted">
        Ask general healthcare questions in your preferred language.
        You can speak or type your question.
      </p>

      <div className="upload-fields">
        <label>
          Select language
          <select
            value={language}
            onChange={(event) => {
              setLanguage(event.target.value);
              setAnswer('');
              setError('');
              stopSpeaking();
            }}
            disabled={loading || listening}
          >
            {Object.keys(LANGUAGES).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>

      <button
        type="button"
        className="btn btn-ghost"
        onClick={listening ? stopListening : startListening}
        disabled={loading}
      >
        {listening ? '⏹ Stop listening' : '🎤 Speak your question'}
      </button>

      {listening && (
        <p className="muted">Listening... Please speak clearly.</p>
      )}

      <form onSubmit={askQuestion}>
        <label>
          Your health question
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Type your health question here..."
            rows={4}
            maxLength={1000}
            required
            disabled={loading}
          />
        </label>

        <button
          type="submit"
          className="btn"
          disabled={loading || question.trim().length < 3}
        >
          {loading ? 'Getting answer...' : 'Ask health assistant'}
        </button>
      </form>

      {error && (
        <div className="alert alert-err" role="alert">
          {error}
        </div>
      )}

      {answer && (
        <div className="card">
          <h3>Healthcare guidance</h3>

          <p style={{ whiteSpace: 'pre-wrap' }}>{answer}</p>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={readAnswer}
          >
            🔊 Read answer aloud
          </button>

          <p className="muted">
            This information is for health education only.
            It is not a medical diagnosis or a substitute
            for professional medical advice.
          </p>
        </div>
      )}
    </section>
  );
}
