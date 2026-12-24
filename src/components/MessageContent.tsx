import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyTextToClipboard } from '../utils/chatHelpers';
import {
  parseInlineSegments,
  parseMarkdownBlocks,
  type InlineSegment,
} from '../utils/markdownParser';

interface MessageContentProps {
  content: string;
}

function renderInlineSegments(segments: InlineSegment[]) {
  return segments.map((segment, index) => {
    switch (segment.type) {
      case 'bold':
        return (
          <strong key={index} className="font-semibold text-white">
            {segment.text}
          </strong>
        );
      case 'italic':
        return (
          <em key={index} className="italic text-slate-200">
            {segment.text}
          </em>
        );
      case 'code':
        return (
          <code
            key={index}
            className="font-mono text-[0.875em] px-1.5 py-0.5 rounded-md bg-slate-800/90 text-blue-200 border border-slate-700/70"
          >
            {segment.text}
          </code>
        );
      case 'link':
        return (
          <a
            key={index}
            href={segment.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 underline underline-offset-2 hover:text-blue-300 transition-colors"
          >
            {segment.label}
          </a>
        );
      default:
        return <span key={index}>{segment.text}</span>;
    }
  });
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-slate-800 bg-[#0B101B]">
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#111827] border-b border-slate-800/80">
        <span className="font-mono text-xs text-slate-400 lowercase">{language}</span>
        <button
          type="button"
          onClick={handleCopyCode}
          aria-label={copied ? 'Code copied' : `Copy ${language} code`}
          className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white px-2 py-1 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-blue-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed text-slate-200 font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MessageContent({ content }: MessageContentProps) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div className="space-y-3 text-[15px] leading-[1.7] text-slate-200 break-words">
      {blocks.map((block, index) => {
        if (block.type === 'code') {
          return <CodeBlock key={index} language={block.language} code={block.code} />;
        }

        if (block.type === 'hr') {
          return <hr key={index} className="border-t border-slate-800/80 my-3" />;
        }

        if (block.type === 'table') {
          return (
            <div
              key={index}
              className="my-3 overflow-x-auto rounded-xl border border-slate-800/90 bg-[#0B101B]"
            >
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#111827]">
                    {block.headers.map((header, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-3.5 py-2.5 font-display font-semibold text-xs text-slate-200 whitespace-nowrap"
                      >
                        {renderInlineSegments(parseInlineSegments(header))}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-slate-800/30 transition-colors">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-2.5 text-slate-300 align-top">
                          {renderInlineSegments(parseInlineSegments(cell))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === 'heading') {
          const headingStyles =
            block.level === 1
              ? 'text-lg font-semibold text-white pt-1'
              : block.level === 2
                ? 'text-base font-semibold text-white pt-1'
                : 'text-[15px] font-semibold text-slate-100';
          return (
            <h3 key={index} className={`font-display ${headingStyles}`}>
              {renderInlineSegments(parseInlineSegments(block.text))}
            </h3>
          );
        }

        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={index}
              className="rounded-xl bg-slate-900/70 border border-slate-800 px-4 py-3 text-slate-300"
            >
              {renderInlineSegments(parseInlineSegments(block.text))}
            </blockquote>
          );
        }

        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          const listClass = block.ordered
            ? 'list-decimal pl-5 space-y-1.5 marker:text-blue-400'
            : 'list-disc pl-5 space-y-1.5 marker:text-purple-400';

          return (
            <ListTag key={index} className={listClass}>
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="pl-1">
                  {renderInlineSegments(parseInlineSegments(item))}
                </li>
              ))}
            </ListTag>
          );
        }

        const lines = block.text.split('\n');
        return (
          <p key={index} className="whitespace-pre-wrap">
            {lines.map((line, lineIdx) => (
              <span key={lineIdx}>
                {renderInlineSegments(parseInlineSegments(line))}
                {lineIdx < lines.length - 1 && <br />}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
