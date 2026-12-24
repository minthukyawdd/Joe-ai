import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { ChatMessage } from '../types/chat';
import { copyTextToClipboard } from '../utils/chatHelpers';
import { BrandMark } from './BrandMark';
import { MessageContent } from './MessageContent';

interface ChatMessageItemProps {
  message: ChatMessage;
  isStreaming?: boolean;
}

export function ChatMessageItem({ message, isStreaming = false }: ChatMessageItemProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(message.content);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  if (message.role === 'user') {
    return (
      <div className="flex justify-end" data-testid="message-user">
        <div className="max-w-[85%] sm:max-w-[76%] rounded-2xl rounded-tr-sm bg-[#16233E] border border-blue-500/25 px-4 py-3 text-[15px] leading-[1.65] text-slate-100 whitespace-pre-wrap break-words">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <article
      className="flex items-start gap-3 sm:gap-4 group"
      data-testid="message-assistant"
      aria-label="Joe AI Agent response"
    >
      <div className="pt-0.5">
        <BrandMark size="sm" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-display font-semibold text-slate-200">Joe</span>
            <span aria-hidden="true">·</span>
            <time className="font-mono tabular-nums text-[11px] text-slate-500">
              {new Date(message.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </time>
          </div>
          {!isStreaming && message.content.trim().length > 0 && (
            <button
              type="button"
              onClick={handleCopy}
              aria-label={copied ? 'Response copied' : 'Copy response'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[32px] rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800/80 border border-transparent hover:border-slate-700/70 transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-blue-400" />
                  <span className="text-blue-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="rounded-2xl bg-[#0F1625] border border-slate-800/80 px-4 py-3.5 sm:px-5 sm:py-4">
          {message.content ? (
            <MessageContent content={message.content} />
          ) : (
            <div className="flex items-center gap-2 text-sm text-slate-400 py-0.5">
              <span>Thinking</span>
              <span className="inline-flex gap-1" aria-hidden="true">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-bounce [animation-delay:-0.2s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.1s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" />
              </span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
