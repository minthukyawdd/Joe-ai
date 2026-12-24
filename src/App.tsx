import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Menu, Plus, RotateCcw } from 'lucide-react';
import { ChatInput } from './components/ChatInput';
import { ChatMessageItem } from './components/ChatMessageItem';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import type {
  ChatMessage,
  Conversation,
  LanguagePreference,
  StarterPrompt,
} from './types/chat';
import {
  LANGUAGE_STORAGE_KEY,
  STORAGE_KEY,
  createConversation,
  createMessage,
  deriveConversationTitle,
  loadConversationsFromStorage,
  parseSseLines,
  removeConversation,
  upsertConversation,
} from './utils/chatHelpers';

const LANGUAGE_TABS: Array<{ value: LanguagePreference; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'my', label: 'မြန်မာ' },
  { value: 'en', label: 'English' },
];

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    try {
      return loadConversationsFromStorage(localStorage.getItem(STORAGE_KEY));
    } catch {
      return [];
    }
  });

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [language, setLanguage] = useState<LanguagePreference>(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === 'auto' || saved === 'my' || saved === 'en') {
        return saved;
      }
    } catch {
      // Ignore storage access failure
    }
    return 'auto';
  });

  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{
    message: string;
    conversationId: string;
  } | null>(null);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  // Persist conversations
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore quota errors
    }
  }, [conversations]);

  // Persist language preference
  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }, [language]);

  // Auto-scroll chat feed
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConversation?.messages.length, streamingMessageId, errorState]);

  const handleNewConversation = () => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
    setStreamingMessageId(null);
    setErrorState(null);
    setActiveConversationId(null);
    setInputValue('');
  };

  const handleSelectConversation = (id: string) => {
    if (isLoading) {
      abortControllerRef.current?.abort();
      setIsLoading(false);
      setStreamingMessageId(null);
    }
    setErrorState(null);
    setActiveConversationId(id);
    const target = conversations.find((c) => c.id === id);
    if (target) {
      setLanguage(target.language);
    }
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => removeConversation(prev, id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
      setErrorState(null);
    }
  };

  const handleChangeLanguage = (nextLang: LanguagePreference) => {
    setLanguage(nextLang);
    if (activeConversation) {
      const updated: Conversation = {
        ...activeConversation,
        language: nextLang,
      };
      setConversations((prev) => upsertConversation(prev, updated));
    }
  };

  const streamAssistantReply = async (
    targetConversation: Conversation,
    historyMessages: ChatMessage[],
    langPref: LanguagePreference
  ) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const assistantMsg = createMessage('assistant', '');
    setIsLoading(true);
    setStreamingMessageId(assistantMsg.id);
    setErrorState(null);

    const withPlaceholder: Conversation = {
      ...targetConversation,
      messages: [...historyMessages, assistantMsg],
      updatedAt: Date.now(),
    };
    setConversations((prev) => upsertConversation(prev, withPlaceholder));

    let accumulated = '';

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: langPref,
          messages: historyMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';

      if (!response.ok) {
        let errText = 'Failed to reach Joe AI Agent. Please try again.';
        if (contentType.includes('application/json')) {
          const errJson = await response.json().catch(() => null);
          if (errJson?.error) {
            errText = errJson.error;
          }
        }
        throw new Error(errText);
      }

      if (!response.body) {
        throw new Error('Response stream is unavailable.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        sseBuffer += decoder.decode(value, { stream: true });
        const { events, remainder } = parseSseLines(sseBuffer);
        sseBuffer = remainder;

        for (const evt of events) {
          if (evt.type === 'delta' && evt.text) {
            accumulated += evt.text;
            setConversations((prev) =>
              prev.map((conv) => {
                if (conv.id !== targetConversation.id) return conv;
                return {
                  ...conv,
                  updatedAt: Date.now(),
                  messages: conv.messages.map((msg) =>
                    msg.id === assistantMsg.id ? { ...msg, content: accumulated } : msg
                  ),
                };
              })
            );
          } else if (evt.type === 'error') {
            throw new Error(evt.error || 'An error occurred while generating a response.');
          }
        }
      }

      if (!accumulated.trim()) {
        throw new Error('No response was returned. Please retry.');
      }
    } catch (err) {
      if (controller.signal.aborted) {
        // Remove empty placeholder if aborted by user switching chats
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== targetConversation.id) return conv;
            return {
              ...conv,
              messages: conv.messages.filter(
                (msg) => !(msg.id === assistantMsg.id && !msg.content.trim())
              ),
            };
          })
        );
        return;
      }

      const errMessage =
        err instanceof Error ? err.message : 'Unable to connect to the server. Please retry.';

      // Remove empty placeholder on failure so Retry cleanly regenerates
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== targetConversation.id) return conv;
          return {
            ...conv,
            messages: conv.messages.filter((msg) => msg.id !== assistantMsg.id),
          };
        })
      );

      setErrorState({
        message: errMessage,
        conversationId: targetConversation.id,
      });
    } finally {
      setIsLoading(false);
      setStreamingMessageId(null);
    }
  };

  const handleSendText = async (rawText: string, overrideLang?: LanguagePreference) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    const effectiveLang = overrideLang ?? language;
    if (overrideLang) {
      setLanguage(overrideLang);
    }

    const userMsg = createMessage('user', trimmed);
    const baseConversation = activeConversation
      ? activeConversation
      : createConversation(effectiveLang);

    const isFirstMessage = baseConversation.messages.length === 0;
    const nextTitle = isFirstMessage
      ? deriveConversationTitle(trimmed)
      : baseConversation.title;

    const nextMessages = [...baseConversation.messages, userMsg];
    const updatedConversation: Conversation = {
      ...baseConversation,
      title: nextTitle,
      language: effectiveLang,
      messages: nextMessages,
      updatedAt: Date.now(),
    };

    setActiveConversationId(updatedConversation.id);
    setInputValue('');

    await streamAssistantReply(updatedConversation, nextMessages, effectiveLang);
  };

  const handleRetry = async () => {
    if (!activeConversation || isLoading) return;
    if (activeConversation.messages.length === 0) return;

    // Ensure history ends at the latest user message
    const msgs = [...activeConversation.messages];
    while (msgs.length > 0 && msgs[msgs.length - 1].role !== 'user') {
      msgs.pop();
    }
    if (msgs.length === 0) return;

    await streamAssistantReply(activeConversation, msgs, language);
  };

  const handleSelectStarter = (starter: StarterPrompt) => {
    const nextLang = starter.languageHint;
    handleSendText(starter.prompt, nextLang);
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#090D16] text-slate-100">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        isOpenMobile={isMobileDrawerOpen}
        onCloseMobile={() => setIsMobileDrawerOpen(false)}
        onNewConversation={handleNewConversation}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Compact Mobile Top Bar (56px <= 15% cap) */}
        <header className="md:hidden h-14 shrink-0 flex items-center justify-between gap-2 px-2 bg-[#0C111D]/95 backdrop-blur-md border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            aria-label="Open chat history menu"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0 text-center">
            <div className="font-display text-sm font-bold tracking-[0.03em] text-white truncate">
              JOE AI AGENT
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewConversation}
            aria-label="New conversation"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-blue-400 hover:text-blue-300 hover:bg-slate-800/70 transition-colors"
          >
            <Plus className="w-5 h-5" />
          </button>
        </header>

        {/* Desktop Workspace Header */}
        <header className="hidden md:flex h-14 shrink-0 items-center justify-between gap-6 px-6 border-b border-slate-800/80 bg-[#090D16]/90 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="font-display text-sm font-semibold text-slate-200 truncate">
              {activeConversation ? activeConversation.title : 'New Conversation'}
            </h2>
          </div>

          <div
            className="flex items-center gap-1 p-1 rounded-xl bg-[#0F1625] border border-slate-800 shrink-0"
            role="group"
            aria-label="Language mode"
          >
            {LANGUAGE_TABS.map((tab) => {
              const active = language === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => handleChangeLanguage(tab.value)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 rounded-lg text-xs leading-normal font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* Mobile Quick Language Bar (only when chatting, clean inline strip) */}
        {activeConversation && (
          <div className="md:hidden flex items-center justify-between gap-2 px-4 py-2 bg-[#0B101B] border-b border-slate-800/60">
            <span className="text-xs text-slate-400 truncate">
              {activeConversation.title}
            </span>
            <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Language mode">
              {LANGUAGE_TABS.map((tab) => {
                const active = language === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => handleChangeLanguage(tab.value)}
                    aria-pressed={active}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 overflow-y-auto chat-scroll flex flex-col">
          {!activeConversation || activeConversation.messages.length === 0 ? (
            <WelcomeScreen
              language={language}
              onChangeLanguage={handleChangeLanguage}
              onSelectPrompt={handleSelectStarter}
            />
          ) : (
            <div className="w-full max-w-3xl mx-auto px-3 sm:px-6 py-6 space-y-6 flex-1">
              {activeConversation.messages.map((msg) => (
                <ChatMessageItem
                  key={msg.id}
                  message={msg}
                  isStreaming={msg.id === streamingMessageId}
                />
              ))}

              {errorState && errorState.conversationId === activeConversation.id && (
                <div
                  role="alert"
                  className="rounded-2xl bg-rose-950/35 border border-rose-500/35 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 text-sm text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{errorState.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-xs font-medium text-rose-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* Composer */}
        <footer className="shrink-0 bg-gradient-to-t from-[#090D16] via-[#090D16] to-transparent pt-1">
          <ChatInput
            value={inputValue}
            isLoading={isLoading}
            onChange={setInputValue}
            onSubmit={() => handleSendText(inputValue)}
          />
        </footer>
      </div>
    </div>
  );
}
