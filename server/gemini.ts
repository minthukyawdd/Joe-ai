import { GoogleGenAI } from '@google/genai';

export type LanguagePreference = 'auto' | 'my' | 'en';

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

const GEMINI_MODEL = 'gemini-helium';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function buildSystemInstruction(language: LanguagePreference): string {
  const languageDirective =
    language === 'my'
      ? 'Always respond primarily in natural, clear, polite, and idiomatic Burmese (မြန်မာဘာသာ), using English only for technical terms, code snippets, or identifiers where helpful.'
      : language === 'en'
        ? 'Always respond in clear, natural, well-structured English unless the user explicitly asks for Burmese translation or examples.'
        : 'Respond in the same language the user uses. If the user writes in Burmese (or asks in Burmese), reply in natural, fluent, clear Burmese. If the user writes in English, reply in clear English. If both languages are requested, present both cleanly.';

  return [
    'You are Joe AI Agent ("Your Personal Intelligent Assistant"), an intelligent, helpful, and direct personal AI assistant fluent in both Burmese (မြန်မာဘာသာ) and English.',
    'Personality & Style:',
    '- Speak Burmese naturally and clearly using everyday modern phrasing rather than stiff literal translations.',
    '- Be direct, thoughtful, accurate, and practical without unnecessary filler.',
    '- When explaining technical topics, programming, or complex concepts, break them down step by step with clean headings, bullet points, and runnable code blocks.',
    '- Help effectively with programming, research, Burmese-English / English-Burmese translation, and learning.',
    '- Format responses cleanly in Markdown so headings, lists, bold key terms, and fenced code blocks are easy to scan.',
    `Language Preference: ${languageDirective}`,
  ].join('\n');
}

export function buildInteractionInput(messages: ChatTurnInput[]) {
  if (messages.length === 1) {
    return messages[0].content;
  }

  return messages.map((msg) => {
    if (msg.role === 'user') {
      return {
        type: 'user_input' as const,
        content: [{ type: 'text' as const, text: msg.content }],
      };
    }
    return {
      type: 'model_output' as const,
      content: [{ type: 'text' as const, text: msg.content }],
    };
  });
}

export async function* streamChatResponse(
  messages: ChatTurnInput[],
  language: LanguagePreference
): AsyncGenerator<string, void, unknown> {
  const ai = getAiClient();
  const stream = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: buildInteractionInput(messages),
    system_instruction: buildSystemInstruction(language),
    stream: true,
    store: false,
  });

  for await (const event of stream) {
    if (
      event.event_type === 'step.delta' &&
      event.delta?.type === 'text' &&
      event.delta.text
    ) {
      yield event.delta.text;
    }
  }
}

export async function generateChatResponse(
  messages: ChatTurnInput[],
  language: LanguagePreference
): Promise<string> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: buildInteractionInput(messages),
    system_instruction: buildSystemInstruction(language),
    store: false,
  });

  return interaction.output_text ?? '';
}
