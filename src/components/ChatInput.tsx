import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowUp, Loader2, Mic, MicOff } from 'lucide-react';

interface ChatInputProps {
  value: string;
  isLoading: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function ChatInput({ value, isLoading, onChange, onSubmit }: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading && value.trim().length > 0) {
        onSubmit();
      }
    }
  };

  const handleMicToggle = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechCtor) {
      setVoiceNotice(
        'Voice input UI is ready for future voice support. Live microphone dictation is not supported in this browser.'
      );
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = 'my-MM';
      recognition.interimResults = false;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onChange(value ? `${value} ${transcript}` : transcript);
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
        setVoiceNotice(
          'Voice input UI is ready for future voice support. Microphone access was unavailable.'
        );
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setVoiceNotice(null);
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceNotice('Voice input UI is ready for future voice support.');
    }
  };

  const canSend = !isLoading && value.trim().length > 0;

  return (
    <div className="w-full max-w-3xl mx-auto px-3 sm:px-4 pt-2 pb-safe">
      {voiceNotice && (
        <div
          role="status"
          className="mb-2 flex items-center justify-between gap-3 rounded-xl bg-[#11192C] border border-purple-500/30 px-3.5 py-2 text-xs text-slate-300"
        >
          <span>{voiceNotice}</span>
          <button
            type="button"
            onClick={() => setVoiceNotice(null)}
            className="text-slate-400 hover:text-white underline underline-offset-2 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSend) onSubmit();
        }}
        className="flex items-end gap-2 rounded-2xl bg-[#11192C] border border-slate-700/80 focus-within:border-blue-500/70 px-3 py-2 shadow-lg shadow-black/25 transition-colors"
      >
        <button
          type="button"
          onClick={handleMicToggle}
          aria-label={isListening ? 'Stop voice input' : 'Voice input'}
          aria-pressed={isListening}
          title="Voice input (future voice support)"
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors shrink-0 ${
            isListening
              ? 'bg-purple-600/25 text-purple-300 border border-purple-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
          }`}
        >
          {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        <label htmlFor="chat-composer" className="sr-only">
          Message Joe AI Agent
        </label>
        <textarea
          id="chat-composer"
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Joe in English or မြန်မာ..."
          className="flex-1 bg-transparent text-[15px] leading-relaxed text-slate-100 placeholder:text-slate-500 resize-none py-2.5 max-h-[168px] focus:outline-none"
        />

        <button
          type="submit"
          disabled={!canSend}
          aria-label={isLoading ? 'Sending message' : 'Send message'}
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-all shrink-0 ${
            canSend
              ? 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white shadow-sm active:scale-[0.97]'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          {isLoading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <ArrowUp className="w-5 h-5" />
          )}
        </button>
      </form>

      <p className="text-[11px] text-slate-500 text-center mt-2">
        JOE AI AGENT supports Burmese and English · Verify important code or facts.
      </p>
    </div>
  );
}
