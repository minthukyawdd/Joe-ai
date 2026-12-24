import type {
  ChatMessage,
  Conversation,
  LanguagePreference,
  SseEventPayload,
  StarterPrompt,
} from '../types/chat';

export const STORAGE_KEY = 'joe_ai_agent_conversations_v1';
export const LANGUAGE_STORAGE_KEY = 'joe_ai_agent_language_v1';

export const STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'my-explain',
    category: 'မြန်မာဘာသာ · Technical',
    title: 'API အလုပ်လုပ်ပုံကို အဆင့်လိုက်ရှင်းပြပါ',
    prompt:
      'REST API နဲ့ Backend Server ဘယ်လိုအလုပ်လုပ်လဲဆိုတာကို စတင်လေ့လာသူနားလည်လွယ်အောင် မြန်မာလို အဆင့်လိုက် ရှင်းပြပေးပါ။',
    languageHint: 'my',
  },
  {
    id: 'en-coding',
    category: 'Programming · TypeScript',
    title: 'Write a clean async retry helper',
    prompt:
      'Write a clean TypeScript async retry helper with exponential backoff and explain each step clearly.',
    languageHint: 'en',
  },
  {
    id: 'translate',
    category: 'Translation · Bilingual',
    title: 'မြန်မာ-အင်္ဂလိပ် ဘာသာပြန်ပေးပါ',
    prompt:
      'Translate this naturally into English and explain the tone: "နည်းပညာအသစ်တွေကို စနစ်တကျ လေ့လာနိုင်ဖို့ နေ့စဉ် အချိန်အနည်းငယ်ပေးပြီး လက်တွေ့လေ့ကျင့်ဖို့ လိုပါတယ်။"',
    languageHint: 'auto',
  },
  {
    id: 'research',
    category: 'Learning · Study Plan',
    title: '7-day React + Full-Stack study plan',
    prompt:
      'Create a focused 7-day study roadmap for mastering modern React, TypeScript, and Express APIs.',
    languageHint: 'en',
  },
];

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createConversation(
  language: LanguagePreference = 'auto',
  now = Date.now()
): Conversation {
  return {
    id: generateId('conv'),
    title: 'New Conversation',
    language,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function createMessage(
  role: ChatMessage['role'],
  content: string,
  now = Date.now()
): ChatMessage {
  return {
    id: generateId('msg'),
    role,
    content,
    createdAt: now,
  };
}

export function containsBurmeseScript(text: string): boolean {
  return /[\u1000-\u109F\uAA60-\uAA7F]/.test(text);
}

export function deriveConversationTitle(firstMessage: string): string {
  const normalized = firstMessage.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return 'New Conversation';
  }
  const chars = Array.from(normalized);
  if (chars.length <= 44) {
    return normalized;
  }
  return `${chars.slice(0, 42).join('').trimEnd()}…`;
}

export function upsertConversation(
  conversations: Conversation[],
  updated: Conversation
): Conversation[] {
  const filtered = conversations.filter((item) => item.id !== updated.id);
  return [updated, ...filtered].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function removeConversation(
  conversations: Conversation[],
  conversationId: string
): Conversation[] {
  return conversations.filter((item) => item.id !== conversationId);
}

export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const diffSeconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSeconds < 60) {
    return 'Just now';
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function loadConversationsFromStorage(raw: string | null): Conversation[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter(
        (item): item is Conversation =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          Array.isArray(item.messages) &&
          typeof item.createdAt === 'number' &&
          typeof item.updatedAt === 'number'
      )
      .map((item) => ({
        ...item,
        language:
          item.language === 'my' || item.language === 'en' || item.language === 'auto'
            ? item.language
            : 'auto',
        messages: item.messages.filter(
          (msg): msg is ChatMessage =>
            Boolean(msg) &&
            typeof msg.id === 'string' &&
            (msg.role === 'user' || msg.role === 'assistant') &&
            typeof msg.content === 'string'
        ),
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function parseSseLines(buffer: string): {
  events: SseEventPayload[];
  remainder: string;
} {
  const normalized = buffer.replace(/\r\n/g, '\n');
  const blocks = normalized.split('\n\n');
  const remainder = blocks.pop() ?? '';
  const events: SseEventPayload[] = [];

  for (const block of blocks) {
    const lines = block.split('\n');
    const dataLines = lines
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim());

    if (dataLines.length === 0) {
      continue;
    }

    const payloadText = dataLines.join('\n');
    try {
      const parsed = JSON.parse(payloadText) as SseEventPayload;
      if (parsed && typeof parsed.type === 'string') {
        events.push(parsed);
      }
    } catch {
      // Ignore malformed SSE chunk
    }
  }

  return { events, remainder };
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below when Clipboard API is blocked by permissions
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
