import { ArrowUp, RotateCcw, Square } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useCopilot, type CopilotContext } from '../../api';
import { Message } from './Message';
import { Suggestions } from './Suggestions';

export const ASK_COPILOT_EVENT = 'rr:ask-copilot';

export function askCopilot(prompt?: string) {
  window.dispatchEvent(new CustomEvent(ASK_COPILOT_EVENT, { detail: { prompt } }));
}

function getPageLabel(route: string, objectId?: string): string {
  if (route === '/') return 'Overview';
  if (route.startsWith('/hooks')) return 'Hook-uri';
  if (route.includes('/report')) return objectId ? `Raport · ${objectId}` : 'Raport';
  if (route.startsWith('/bounties/new')) return 'Bounty nou';
  if (route.startsWith('/bounties/')) return objectId ? `Bounty · ${objectId}` : 'Bounty';
  if (route.startsWith('/bounties')) return 'Bounties';
  if (route.startsWith('/timeline')) return 'Timeline';
  if (route.startsWith('/radar')) return 'Sound Radar';
  if (route.startsWith('/how-to')) return 'How it works';
  if (route.startsWith('/settings')) return 'Setări';
  return route;
}

export function CopilotDock({
  open,
  onToggleOpen,
}: {
  open?: boolean;
  onToggleOpen?: (next?: boolean) => void;
}) {
  const location = useLocation();
  const params = useParams();
  const navigate = useNavigate();

  const context: CopilotContext = {
    route: location.pathname,
    ...(params.id ? { objectId: params.id } : {}),
  };

  const { messages, loading, error, sendMessage, respondConfirm, stop, reset } = useCopilot({
    onNavigate: (route) => {
      if (route && route !== location.pathname) {
        void navigate(route);
      }
    },
  });

  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const contextRef = useRef(context);
  contextRef.current = context;

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loading]);

  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        onToggleOpen?.(!open);
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onToggleOpen]);

  useEffect(() => {
    const onAsk = (e: Event) => {
      const custom = e as CustomEvent<{ prompt?: string }>;
      onToggleOpen?.(true);
      requestAnimationFrame(() => inputRef.current?.focus());
      if (custom.detail?.prompt) {
        void sendMessage(custom.detail.prompt, contextRef.current);
      }
    };
    window.addEventListener(ASK_COPILOT_EVENT, onAsk);
    return () => window.removeEventListener(ASK_COPILOT_EVENT, onAsk);
  }, [onToggleOpen, sendMessage]);

  const handleSend = () => {
    const text = draft.trim();
    if (!text || loading) return;
    setDraft('');
    void sendMessage(text, context);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex h-full flex-col">
      <header
        onClick={() => onToggleOpen?.(!open)}
        className="flex cursor-pointer items-center gap-2.5 border-b border-[var(--line-glass)] px-[18px] pb-3 pt-4 text-[13px] font-semibold"
      >
        <span
          className="h-[22px] w-[22px] shrink-0 rounded-full"
          style={{
            background: 'radial-gradient(circle at 35% 30%, #fff, var(--acc) 40%, var(--acc-2) 75%)',
            boxShadow: '0 0 18px -2px var(--acc)',
          }}
        />
        <span>Copilot</span>
        <span className="truncate rounded-md bg-[var(--glass-2)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--fg-3)]">
          {getPageLabel(context.route, context.objectId)}
        </span>
        <div className="ml-auto flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={reset}
              title="Conversație nouă"
              className="rounded-md p-1 text-[var(--fg-3)] transition-colors hover:bg-[var(--glass-2)] hover:text-[var(--fg)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <span className="text-xs font-normal text-[var(--fg-3)]">⌘J</span>
        </div>
      </header>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="pt-2 text-xs leading-relaxed text-[var(--fg-2)]">
              Întreabă-mă orice despre lansare sau cere-mi să aleg un hook, să lansez un bounty ori să aprob clipuri.
            </div>
            <Suggestions
              route={context.route}
              disabled={loading}
              onPick={(prompt) => void sendMessage(prompt, context)}
            />
          </div>
        ) : (
          messages.map((msg) => (
            <Message
              key={msg.id}
              message={msg}
              loading={loading}
              onRespondConfirm={(callId, approve) => void respondConfirm(callId, approve)}
            />
          ))
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}
      </div>

      <div className="border-t border-[var(--line-glass)] p-3">
        <div className="flex items-end gap-2 rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 py-2 focus-within:border-[var(--acc)]">
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Scrie copilotului…"
            aria-label="Mesaj pentru copilot"
            className="max-h-28 flex-1 resize-none bg-transparent text-[13px] text-[var(--fg)] placeholder:text-[var(--fg-3)] focus:outline-none"
          />
          {loading ? (
            <button
              type="button"
              onClick={stop}
              title="Oprește"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--glass-2)] text-[var(--fg)] transition-opacity hover:opacity-80"
            >
              <Square className="h-3 w-3 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!draft.trim()}
              onClick={handleSend}
              title="Trimite"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-90 disabled:opacity-40"
              style={{ background: 'var(--acc)', color: 'var(--onacc)' }}
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
