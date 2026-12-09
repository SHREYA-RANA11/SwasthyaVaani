
import { useEffect, useRef, useState } from 'react';
import { askHealthAssistant, errorMessage, speakGujarati } from '../api';
import './FloatingHealthAssistant.css';

const LANGUAGES = [
  { name: 'English', native: 'English', code: 'en-IN' },
  { name: 'Hindi', native: 'हिन्दी', code: 'hi-IN' },
  { name: 'Gujarati', native: 'ગુજરાતી', code: 'gu-IN' },
  { name: 'Marathi', native: 'मराठी', code: 'mr-IN' },
  { name: 'Bengali', native: 'বাংলা', code: 'bn-IN' },
  { name: 'Tamil', native: 'தமிழ்', code: 'ta-IN' },
  { name: 'Telugu', native: 'తెలుగు', code: 'te-IN' },
  { name: 'Kannada', native: 'ಕನ್ನಡ', code: 'kn-IN' },
  { name: 'Malayalam', native: 'മലയാളം', code: 'ml-IN' },
  { name: 'Punjabi', native: 'ਪੰਜਾਬੀ', code: 'pa-IN' },
  { name: 'Odia', native: 'ଓଡ଼ିଆ', code: 'or-IN' },
  { name: 'Assamese', native: 'অসমীয়া', code: 'as-IN' },
];


const QUICK_QUESTIONS = [
  {
    icon: '💊',
    label: 'Understand my medicines',
    question: 'Please explain the medicines in my prescription.',
  },
  {
    icon: '🕒',
    label: 'Medicine instructions',
    question: 'Please explain the instructions written on my prescription.',
  },
  {
    icon: '📄',
    label: 'My prescription',
    question: 'Please help me understand my prescription.',
  },
];

export default function FloatingHealthAssistant({
  preferredLanguage = 'English',
}) {
  const [message, setMessage] = useState('');
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const audioRef = useRef(null);
 const [selectedLanguage, setSelectedLanguage] = useState(
  preferredLanguage
);

  const currentLanguage =
    LANGUAGES.find((item) => item.name === selectedLanguage) ||
    LANGUAGES[0];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }, [messages]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);
async function sendMessage(event, questionText = message) {
  event?.preventDefault();

  const question = questionText.trim();

  if (!question || isLoading) return;

  const userMessage = {
    id: Date.now(),
    sender: 'user',
    text: question,
  };

  setMessages((previous) => [...previous, userMessage]);
  setMessage('');
  setIsLoading(true);

  try {
    const response = await askHealthAssistant(
      question,
      selectedLanguage
    );

    setMessages((previous) => [
      ...previous,
      {
        id: Date.now() + 1,
        sender: 'assistant',
        text: response.answer,
        sources: response.sources || [],
      },
    ]);
  } catch (error) {
    setMessages((previous) => [
      ...previous,
      {
        id: Date.now() + 1,
        sender: 'assistant',
        text: errorMessage(error),
      },
    ]);
  } finally {
    setIsLoading(false);
  }
}

  function startListening() {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert(
        'Voice input is not supported in this browser. Please type your question.'
      );
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = currentLanguage.code;
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => setListening(true);

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join('');

      setMessage(transcript);
    };

    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  }




async function readMessage(text) {
  if (!text?.trim()) return;

  // Stop any previous speech or audio
  window.speechSynthesis?.cancel();

  if (audioRef.current) {
    audioRef.current.pause();
    audioRef.current = null;
  }

  const cleanText = text
    .replace(/\*\*/g, '')
    .replace(/[#*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Use local Indic Tiny TTS for Gujarati
  if (selectedLanguage === 'Gujarati') {
    try {
      const audioBlob = await speakGujarati(cleanText);
      const audioUrl = URL.createObjectURL(audioBlob);

      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        audioRef.current = null;
      };

      audio.onerror = () => {
        URL.revokeObjectURL(audioUrl);
        audioRef.current = null;
        console.error('Gujarati audio playback failed.');
      };

      await audio.play();
    } catch (error) {
      console.error('Gujarati TTS error:', error);
      alert('Gujarati speech generation failed. Please try again.');
    }

    return;
  }

  // Keep browser TTS for other languages
  const synth = window.speechSynthesis;
  if (!synth) return;

  const voices = synth.getVoices();
  const languageCode = currentLanguage.code;
  const languagePrefix = languageCode.split('-')[0].toLowerCase();

  const selectedVoice =
    voices.find(v => v.lang.toLowerCase() === languageCode.toLowerCase()) ||
    voices.find(v => v.lang.toLowerCase().startsWith(languagePrefix));

  const chunks = cleanText.match(/[^.!?।]+[.!?।]?/g) || [cleanText];

  chunks.forEach(chunk => {
    const sentence = chunk.trim();
    if (!sentence) return;

    const utterance = new SpeechSynthesisUtterance(sentence);
    utterance.lang = selectedVoice?.lang || languageCode;

    if (selectedVoice) utterance.voice = selectedVoice;

    utterance.rate = 0.85;
    utterance.pitch = 1;
    utterance.volume = 1;

    synth.speak(utterance);
  });
}

function stopSpeaking() {
  window.speechSynthesis?.cancel();

  if (audioRef.current) {
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
    audioRef.current = null;
  }
}
  return (
    <section
      className="sv-health-assistant"
      aria-label="SwasthyaVaani Health Assistant"
    >
      <div className="sv-assistant-heading">
        <div className="sv-assistant-brand">
          <div className="sv-assistant-avatar">♥</div>
          <div>
            <span className="sv-assistant-eyebrow">
              SWASTHYAVAANI
            </span>
            <h2>Health Assistant</h2>
            <p>Your personal health guide</p>
          </div>
        </div>

        <div className="sv-language-selector">
  <label htmlFor="assistant-language">🌐 Language</label>

  <select
    id="assistant-language"
    value={selectedLanguage}
    onChange={(event) => setSelectedLanguage(event.target.value)}
  >
    {LANGUAGES.map((language) => (
      <option key={language.name} value={language.name}>
        {language.native}
      </option>
    ))}
  </select>
</div>
      </div>

      <div className="sv-assistant-intro">
        <h3>How can we help you today?</h3>
        <p>
          Ask about your prescription or medicines.
          You can type your question or speak in your language.
        </p>
      </div>

      {messages.length === 0 && (
        <div className="sv-assistant-quick-actions">
          {QUICK_QUESTIONS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={(event) =>
                sendMessage(event, item.question)
              }
              className="sv-assistant-quick-card"
            >
              <span>{item.icon}</span>
              <strong>{item.label}</strong>
              <span className="sv-quick-arrow">→</span>
            </button>
          ))}
        </div>
      )}

      <div className="sv-assistant-conversation" aria-live="polite">
        {messages.length === 0 ? (
          <p className="sv-assistant-welcome">
            👋 Hello! I'm here to help you understand your
            prescription. Choose a question above or ask me
            something below.
          </p>
        ) : (
          messages.map((item) => (
            <div
              key={item.id}
              className={`sv-message sv-message-${item.sender}`}
            >
              <div className="sv-message-bubble">
                {item.text}
              </div>
              {item.sender === 'assistant' && item.sources?.length > 0 && (
  <div className="sv-message-sources">
    <strong>📄 Based on your prescription:</strong>

    {item.sources.map((source) => (
      <div key={source.prescription_id}>
        {source.prescription_title}
        {source.prescription_date && (
          <small>
            {new Date(source.prescription_date).toLocaleDateString()}
          </small>
        )}
      </div>
    ))}
  </div>
)}

              {item.sender === 'assistant' && (
                <div className="sv-message-actions">
                  <button
                    type="button"
                    onClick={() => readMessage(item.text)}
                  >
                    🔊 Listen
                  </button>
                  <button
                    type="button"
                    onClick={stopSpeaking}
                  >
                    ■ Stop
                  </button>
                </div>
              )}
            </div>
          ))
        )}
        {isLoading && (
  <div className="sv-message sv-message-assistant">
    <div className="sv-message-bubble">
      SwasthyaVaani is thinking...
    </div>
  </div>
)}
        <div ref={messagesEndRef} />
      </div>

      <form
        className="sv-assistant-input-area"
        onSubmit={(event) => sendMessage(event)}
      >
        <button
          type="button"
          className={`sv-assistant-mic ${
            listening ? 'sv-listening' : ''
          }`}
          onClick={startListening}
          aria-label={
            listening ? 'Stop recording' : 'Speak your question'
          }
        >
          {listening ? '■' : '🎙️'}
        </button>

        <input
          type="text"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Type your health question here..."
          aria-label="Your health question"
          maxLength={1000}
        />

        <button
          type="submit"
          className="sv-assistant-send"
          disabled={!message.trim()}
        >
          Send ➤
        </button>
      </form>

      <div className="sv-assistant-language">
  🌐 Asking in: <strong>{currentLanguage.native}</strong>
</div>

      <p className="sv-assistant-disclaimer">
        For urgent medical help, contact a healthcare professional.
        Always follow verified instructions from your healthcare provider.
      </p>
    </section>
  );
}
