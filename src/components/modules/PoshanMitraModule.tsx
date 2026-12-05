import React, { useState } from 'react';
import { Mic, MicOff, Send, Volume2, Trash2, Languages } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { requestMitraReply } from '../../services/apiClient.ts';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const SUGGESTED_QUESTIONS: Array<{ lang: 'kn' | 'en'; text: string }> = [
  { lang: 'kn', text: 'ಮಕ್ಕಳಿಗೆ ಯಾವ ಆಹಾರ ಒಳ್ಳೆಯದು?' },
  { lang: 'kn', text: 'ಕಡಿಮೆ ಖರ್ಚಿನಲ್ಲಿ ಪೌಷ್ಟಿಕ ಆಹಾರ ಯಾವುದು?' },
  { lang: 'kn', text: 'ರಾಗಿ ಮಾಲ್ಟ್ ಹೇಗೆ ತಯಾರಿಸುವುದು?' },
  { lang: 'en', text: 'What are affordable protein-rich foods for children?' },
  { lang: 'en', text: 'What should I include in a balanced meal?' },
];

export function PoshanMitraModule() {
  const { firebaseUser, isSandboxMode } = useAuth();
  const [language, setLanguage] = useState<'kn' | 'en'>('kn');
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'ನಮಸ್ಕಾರ! ನಾನು POSHAN Mitra. ಮಕ್ಕಳ ಪೌಷ್ಟಿಕ ಆಹಾರ, ರಾಗಿ ಮಾಲ್ಟ್, ಅಥವಾ ಬಜೆಟ್ ಅಡುಗೆ ಕುರಿತು ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಕೇಳಿ.',
    },
  ]);

  const speakText = (text: string, lang: 'kn' | 'en') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  };

  const handleVoiceInput = () => {
    setSpeechNotice(null);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setSpeechNotice(
        'Voice input is not supported in this browser. Please type your question in Kannada or English below.',
      );
      return;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const recognition = new SpeechRec() as any;
      recognition.lang = language === 'kn' ? 'kn-IN' : 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setListening(true);
      recognition.onend = () => setListening(false);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onerror = () => {
        setListening(false);
        setSpeechNotice(
          language === 'kn'
            ? 'Kannada voice recognition was unavailable in this browser. Please type your question below.'
            : 'Microphone recognition error. Please type your question below.',
        );
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setInput(transcript);
          void sendQuestion(transcript);
        }
      };
      recognition.start();
    } catch {
      setListening(false);
      setSpeechNotice('Could not start voice input. Please use the text box below.');
    }
  };

  const sendQuestion = async (textOverride?: string) => {
    const q = (textOverride ?? input).trim();
    if (!q || loading) return;
    setInput('');
    setSpeechNotice(null);

    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: q }];
    setMessages(nextHistory);

    if (isSandboxMode || !firebaseUser) {
      setMessages([
        ...nextHistory,
        {
          role: 'assistant',
          text: 'Please sign in with your verified account to chat with live POSHAN Mitra AI in Kannada and English.',
        },
      ]);
      return;
    }

    setLoading(true);
    try {
      const { reply } = await requestMitraReply({
        message: q,
        language,
        history: nextHistory.slice(-8),
      });
      setMessages([...nextHistory, { role: 'assistant', text: reply }]);
      speakText(reply, language);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not reach POSHAN Mitra.';
      setMessages([...nextHistory, { role: 'assistant', text: `Error: ${msg}` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            POSHAN Mitra – ನಿಮ್ಮ ಪೌಷ್ಟಿಕ ಆಹಾರ ಸಹಾಯಕ
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Bilingual Kannada &amp; English child-nutrition guidance. Voice recordings are never stored. Not for medical diagnosis.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setLanguage('kn')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 ${
                language === 'kn' ? 'bg-white text-[#176B45] shadow-sm' : 'text-slate-600'
              }`}
            >
              <Languages className="w-3.5 h-3.5" />
              ಕನ್ನಡ
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                language === 'en' ? 'bg-white text-[#176B45] shadow-sm' : 'text-slate-600'
              }`}
            >
              English
            </button>
          </div>
          <button
            type="button"
            onClick={() =>
              setMessages([
                {
                  role: 'assistant',
                  text:
                    language === 'kn'
                      ? 'ಹೊಸ ಸಂಭಾಷಣೆ ಪ್ರಾರಂಭವಾಗಿದೆ. ಮಕ್ಕಳ ಆಹಾರದ ಬಗ್ಗೆ ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಕೇಳಿ.'
                      : 'Conversation cleared. Ask any question about child nutrition and affordable local foods.',
                },
              ])
            }
            className="p-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50"
            title="Clear history"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Suggested Questions */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((sq, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => {
              setLanguage(sq.lang);
              void sendQuestion(sq.text);
            }}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 hover:border-[#228B5A] hover:text-[#176B45]"
          >
            {sq.text}
          </button>
        ))}
      </div>

      {speechNotice && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          {speechNotice}
        </div>
      )}

      {/* Chat Transcript */}
      <div className="bg-white border border-slate-200 rounded-xl flex flex-col h-[440px]">
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#176B45] text-white'
                    : 'bg-[#F7FAF7] border border-slate-200 text-slate-800'
                }`}
              >
                <p>{m.text}</p>
                {m.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => speakText(m.text, language)}
                    className="mt-2 inline-flex items-center gap-1 text-xs text-[#176B45] font-medium hover:underline"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Listen
                  </button>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="text-xs text-slate-500">POSHAN Mitra is preparing a helpful answer...</div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion();
          }}
          className="p-3 border-t border-slate-200 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={handleVoiceInput}
            className={`p-2.5 rounded-lg border transition-colors ${
              listening
                ? 'bg-red-600 text-white border-red-600'
                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
            title="Speak question"
            aria-label="Voice input"
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              language === 'kn'
                ? 'ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಪ್ರಶ್ನೆ ಟೈಪ್ ಮಾಡಿ...'
                : 'Ask a child nutrition question...'
            }
            className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#176B45] text-white text-sm font-medium rounded-lg hover:bg-[#228B5A] disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
