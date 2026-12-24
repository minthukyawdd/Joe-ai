import { MessageSquare, Plus, Trash2, X } from 'lucide-react';
import type { Conversation } from '../types/chat';
import { formatRelativeTime } from '../utils/chatHelpers';
import { BrandMark } from './BrandMark';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onNewConversation: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
}

export function Sidebar({
  conversations,
  activeConversationId,
  isOpenMobile,
  onCloseMobile,
  onNewConversation,
  onSelectConversation,
  onDeleteConversation,
}: SidebarProps) {
  const sidebarBody = (
    <div className="flex flex-col h-full bg-[#0C111D] border-r border-slate-800/80">
      {/* Brand Block */}
      <div className="flex items-center justify-between gap-3 px-4 py-4 border-b border-slate-800/70">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark size="md" />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-[0.03em] text-white truncate">
              JOE AI AGENT
            </div>
            <div className="text-xs text-slate-400 truncate">
              Your Personal Intelligent Assistant
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Action */}
      <div className="p-3">
        <button
          type="button"
          onClick={() => {
            onNewConversation();
            onCloseMobile();
          }}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-sm font-medium flex items-center justify-center gap-2 shadow-sm shadow-blue-950/50 transition-all active:scale-[0.99] whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New Conversation</span>
        </button>
      </div>

      {/* History List */}
      <div className="px-4 pt-2 pb-1.5 flex items-center justify-between text-xs text-slate-500">
        <span className="font-medium">Chat History</span>
        <span className="font-mono tabular-nums">{conversations.length}</span>
      </div>

      <nav
        aria-label="Chat history"
        className="flex-1 overflow-y-auto chat-scroll px-2.5 pb-4 space-y-1"
      >
        {conversations.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <MessageSquare className="w-6 h-6 text-slate-600 mx-auto mb-2" />
            <p className="text-xs text-slate-400 leading-relaxed">
              No saved conversations yet. Start chatting in Burmese or English.
            </p>
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-1 rounded-xl transition-colors ${
                  isActive
                    ? 'bg-[#162138] border border-blue-500/30'
                    : 'border border-transparent hover:bg-slate-800/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectConversation(conv.id);
                    onCloseMobile();
                  }}
                  aria-label={`Open conversation ${conv.title}`}
                  aria-current={isActive ? 'page' : undefined}
                  className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
                >
                  <div
                    className={`text-sm truncate ${
                      isActive ? 'text-white font-medium' : 'text-slate-300'
                    }`}
                  >
                    {conv.title}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    <span>{formatRelativeTime(conv.updatedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{conv.messages.length} msgs</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteConversation(conv.id);
                  }}
                  aria-label={`Delete conversation ${conv.title}`}
                  className="min-h-[40px] min-w-[40px] mr-1 flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-all shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-[280px] shrink-0 h-full">{sidebarBody}</aside>

      {/* Mobile Drawer */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Conversation history menu"
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[84%] max-w-[320px] h-full shadow-2xl">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
