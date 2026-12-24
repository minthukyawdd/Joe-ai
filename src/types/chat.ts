export type LanguagePreference = 'auto' | 'my' | 'en';

export type MessageRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  language: LanguagePreference;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface StarterPrompt {
  id: string;
  category: string;
  title: string;
  prompt: string;
  languageHint: LanguagePreference;
}

export interface SseEventPayload {
  type: 'delta' | 'done' | 'error';
  text?: string;
  error?: string;
}
