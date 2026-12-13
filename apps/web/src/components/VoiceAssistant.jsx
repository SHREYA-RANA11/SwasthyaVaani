
import { useEffect, useRef, useState } from 'react';
import { api, apiAudio } from '../api';
import { useAuth } from '../auth';

const LANGUAGES = {
  en: {
    label: 'English',
    speech: 'en-IN',
    placeholder: 'Ask your health question...',
    welcome: 'Hello! I am Vaani AI. How can I help you today?',
    send: 'Send',
    listening: 'Listening...',
    disclaimer: 'I can explain health information, but I cannot diagnose conditions, prescribe medicines, or change your treatment.',
  },
  hi: {
    label: 'हिन्दी',
    speech: 'hi-IN',
    placeholder: 'अपना स्वास्थ्य प्रश्न पूछें...',
    welcome: 'नमस्ते! मैं वाणी AI हूँ। आज मैं आपकी कैसे मदद कर सकती हूँ?',
    send: 'भेजें',
    listening: 'सुन रही हूँ...',
    disclaimer: 'मैं स्वास्थ्य संबंधी जानकारी समझा सकती हूँ, लेकिन बीमारी का निदान, दवा लिखना या आपका इलाज बदलना नहीं कर सकती।',
  },
  gu: {
    label: 'ગુજરાતી',
    speech: 'gu-IN',
    placeholder: 'તમારો સ્વાસ્થ્ય પ્રશ્ન પૂછો...',
    welcome: 'નમસ્તે! હું વાણી AI છું. આજે હું તમારી કેવી રીતે મદદ કરી શકું?',
    send: 'મોકલો',
    listening: 'સાંભળી રહી છું...',
    disclaimer: 'હું આરોગ્ય સંબંધિત માહિતી સમજાવી શકું છું, પરંતુ રોગનું નિદાન, દવા લખવી અથવા તમારી સારવાર બદલવી શકતી નથી.',
  },
};

export default function VoiceAssistant() {
  const { user } = useAuth();
  const language = LANGUAGES[user?.language] ? user.language : 'en';
  const currentLanguage = LANGUAGES[language];

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');

  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const audioRef = useRef(null);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (audioRef.current) {
  audioRef.current.pause();
  URL.revokeObjectURL(audioRef.current.src);
  audioRef.current = null;
}
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  async function sendMessage(text = message) {
    const question = text.trim();

    if (!question || busy) return;

    const history = messages.slice(-10).map((item) => ({
      role: item.role,
      content: item.content,
    }));

    setMessages((previous) => [
      ...previous,
      { role: 'user', content: question },
    ]);

    setMessage('');
    setError('');
    setBusy(true);

    try {
      const result = await api('/assistant/chat', {
        method: 'POST',
        body: {
          message: question,
          history,
        },
      });

      setMessages((previous) => [
        ...previous,
        {
          role: 'assistant',
          content: result.reply,
        },
      ]);
    } catch (err) {
      setError(err.message || 'Unable to connect. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function startListening() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        'Voice input is not supported in this browser. Please type your question.'
      );
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    setError('');

    const recognition = new SpeechRecognition();
    recognition.lang = currentLanguage.speech;
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setListening(true);
    };

    recognition.onresult = (event) => {
      let transcript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcript += event.results[i][0].transcript;
        }
      }

      if (transcript.trim()) {
        setMessage((previous) =>
          previous ? `${previous} ${transcript.trim()}` : transcript.trim()
        );
        setError('');
      }
    };
    recognition.onnomatch = () => {
      setError('Speech not recognized. Please speak again.');
    };

    recognition.onerror = () => {
      setError(
        'Could not recognize your voice. Please try again or type your question.'
      );
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      setListening(false);
      setError('Could not start voice input. Please try again.');
    }
  }

  async function speak(text) {
    try {
      setError('');

      // Stop previously playing audio
      if (audioRef.current) {
        audioRef.current.pause();
        URL.revokeObjectURL(audioRef.current.src);
        audioRef.current = null;
      }

      // Generate speech using Mithi Tiny
      const audioBlob = await apiAudio('/assistant/speak', {
        text,
        language,
      });

      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);

      audioRef.current = audio;

      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        if (audioRef.current === audio) {
          audioRef.current = null;
        }
      };

      await audio.play();
    } catch (error) {
      setError(error.message || 'Unable to play the spoken response.');
    }
  }



  function closeAssistant() {
    recognitionRef.current?.stop();
    setListening(false);
    if (audioRef.current) {
      audioRef.current.pause();
      URL.revokeObjectURL(audioRef.current.src);
      audioRef.current = null;
    }
    setIsOpen(false);
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col items-end gap-3">
      {/* Floating chat window */}
      {isOpen && (
        <section
          className="flex h-[min(600px,calc(100vh-110px))] w-[min(380px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-2xl"
          aria-label="Vaani AI chat assistant"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-ink px-4 py-4 text-white">
            <div className="flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-full bg-white/15 text-2xl">
                ♡
              </div>

              <div>
                <h2 className="font-semibold">Vaani AI</h2>
                <p className="text-xs text-white/80">
                  Your voice. Your health. Your companion.
                </p>
                <p className="mt-1 text-[11px] text-white/70">
                  {currentLanguage.label}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={closeAssistant}
              className="flex size-9 items-center justify-center rounded-full text-xl transition hover:bg-white/15"
              aria-label="Close Vaani AI"
            >
              ×
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto bg-mist/40 p-4">
            {messages.length === 0 && (
              <div className="flex justify-start">
                <div className="max-w-[88%] rounded-2xl rounded-tl-sm bg-white p-3 text-sm text-ink shadow-sm">
                  {currentLanguage.welcome}
                </div>
              </div>
            )}

            {messages.map((item, index) => (
              <div
                key={`${index}-${item.role}`}
                className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl p-3 text-sm leading-relaxed shadow-sm ${item.role === 'user'
                      ? 'rounded-br-sm bg-ink text-white'
                      : 'rounded-bl-sm bg-white text-ink'
                    }`}
                >
                  <p className="whitespace-pre-wrap">{item.content}</p>

                  {item.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => speak(item.content)}
                      className="mt-2 text-xs font-medium text-leaf hover:underline"
                      aria-label="Listen to this response"
                    >
                      🔊 Listen
                    </button>
                  )}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-white px-4 py-3 text-sm text-ink shadow-sm">
                  <span className="animate-pulse">
                    Vaani AI is thinking...
                  </span>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Error */}
          {error && (
            <div
              role="alert"
              className="border-t border-clay/20 bg-clay-soft px-3 py-2 text-xs text-clay"
            >
              {error}
            </div>
          )}

          {/* Safety notice */}
          <div className="border-t border-ink/10 bg-turmeric-soft px-3 py-2">
            <p className="text-[11px] leading-relaxed text-ink/80">
              {currentLanguage.disclaimer}
            </p>
          </div>

          {/* Input */}
          <div className="border-t border-ink/10 bg-white p-3">
            {listening && (
              <p className="mb-2 text-center text-xs font-medium text-leaf">
                ● {currentLanguage.listening}
              </p>
            )}

            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={startListening}
                disabled={busy}
                className={`flex size-11 shrink-0 items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${listening
                    ? 'bg-clay text-white'
                    : 'bg-leaf-soft text-ink hover:bg-pale-aqua'
                  }`}
                aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                title={listening ? 'Stop listening' : 'Speak'}
              >
                {listening ? '■' : '🎙'}
              </button>

              <textarea
                ref={inputRef}
                rows={1}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={currentLanguage.placeholder}
                disabled={busy}
                className="max-h-24 min-h-11 flex-1 resize-none rounded-xl border border-ink/15 bg-mist/40 px-3 py-3 text-sm text-ink outline-none placeholder:text-ink/45 focus:border-aqua disabled:opacity-60"
              />

              <button
                type="button"
                onClick={() => sendMessage()}
                disabled={busy || !message.trim()}
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-white transition hover:bg-leaf disabled:cursor-not-allowed disabled:opacity-40"
                aria-label={currentLanguage.send}
                title={currentLanguage.send}
              >
                ➤
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Floating launcher — visible only when chat is closed */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex size-14 items-center justify-center rounded-full bg-ink text-2xl text-white shadow-xl transition hover:scale-105 hover:bg-leaf focus:outline-none focus:ring-4 focus:ring-aqua/40"
          aria-label="Open Vaani AI"
          title="Chat with Vaani AI"
        >
          💬
        </button>
      )}
    </div>
  );
}
