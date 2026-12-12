import { ArrowUp, ChevronDown, RotateCcw, Sparkles, Square } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation, useMatch, useNavigate } from 'react-router';
import { useCopilot, type CopilotContext } from '../../api';
import { useLang, useT, type Translate } from '../../lib/i18n';
import { useCurrency } from '../../lib/currency';
import { formatShortcut } from '../../lib/platform';
import { Message } from './Message';
import { Suggestions } from './Suggestions';

export const ASK_COPILOT_EVENT = 'rr:ask-copilot';

export function askCopilot(prompt?: string) {
  window.dispatchEvent(new CustomEvent(ASK_COPILOT_EVENT, { detail: { prompt } }));
}

function getPageLabel(t: Translate, route: string, objectId?: string): string {
  if (route === '/') return t('nav.overview');
  if (route.startsWith('/hooks')) return t('nav.hooks');
  if (route.includes('/report')) return t('nav.report') + (objectId ? ` · ${objectId}` : '');
  if (route.startsWith('/bounties/new')) return t('copilot.newBounty');
  if (route.startsWith('/bounties/')) return t('copilot.bounty') + (objectId ? ` · ${objectId}` : '');
  if (route.startsWith('/bounties')) return t('nav.bounties');
  if (route.startsWith('/timeline')) return t('nav.timeline');
  if (route.startsWith('/radar')) return t('nav.radar');
  if (route.startsWith('/how-to')) return t('nav.howto');
  if (route.startsWith('/settings')) return t('nav.settings');
  return route;
}

export function CopilotDock() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const t = useT();
  const location = useLocation();
  const bounty = useMatch('/bounties/:id/*');
  const objectId = location.pathname === '/bounties/new' ? undefined : bounty?.params.id;
  const releaseId = new URLSearchParams(location.search).get('release') || undefined;
  const navigate = useNavigate();
  const [currency] = useCurrency();
  const [lang] = useLang();

  const context: CopilotContext = {
    route: location.pathname,
    currency,
    lang,
    ...(objectId ? { objectId } : {}),
    ...(releaseId ? { releaseId } : {}),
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

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  }, [draft, open]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loading]);

  useEffect(() => {
    const onAsk = (e: Event) => {
      const custom = e as CustomEvent<{ prompt?: string }>;
      setOpen(true);
      requestAnimationFrame(() => inputRef.current?.focus());
      if (custom.detail?.prompt) {
        void sendMessage(custom.detail.prompt, contextRef.current);
      }
    };
    window.addEventListener(ASK_COPILOT_EVENT, onAsk);
    return () => window.removeEventListener(ASK_COPILOT_EVENT, onAsk);
  }, [sendMessage]);

  const hide = () => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'j') {
        event.preventDefault();
        if (open) hide();
        else setOpen(true);
      } else if (event.key === 'Escape' && open) {
        hide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const hideLabel = lang === 'ro' ? 'Închide Copilot' : 'Close Copilot';

  const handleSend = () => {
    const text = draft.trim();
    if (!text || loading) return;
    setDraft('');
    void sendMessage(text, context);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={open ? hideLabel : lang === 'ro' ? 'Deschide Copilot' : 'Open Copilot'}
        aria-expanded={open}
        aria-controls="copilot-panel"
        onClick={() => open ? hide() : setOpen(true)}
        className={`fixed bottom-5 right-5 z-40 flex h-[52px] w-[52px] items-center justify-center rounded-full text-white shadow-lg transition-transform hover:scale-105 motion-reduce:transition-none print:hidden ${loading ? 'motion-safe:animate-pulse' : ''}`}
        style={{ background: 'radial-gradient(circle at 35% 30%, #fff, var(--acc) 40%, var(--acc-2) 75%)', boxShadow: '0 0 24px -2px var(--acc)' }}
      >
        <Sparkles className="h-5 w-5" aria-hidden="true" />
      </button>
      {open && <div className="fixed inset-0 z-40 bg-black/40 sm:hidden print:hidden" onClick={hide} aria-hidden="true" />}
      <aside
        id="copilot-panel"
        aria-label="Copilot"
        aria-hidden={!open}
        ref={(panel) => { if (panel) panel.inert = !open; }}
        className={`glass fixed inset-x-2 bottom-2 z-50 flex h-[80dvh] flex-col overflow-hidden rounded-[18px] shadow-2xl transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none sm:inset-x-auto sm:bottom-20 sm:right-5 sm:h-[min(680px,78vh)] sm:w-[400px] ${open ? 'open opacity-100' : 'pointer-events-none translate-y-3 scale-[0.98] opacity-0'}`}
      >
        <header
          className="flex items-center gap-2.5 border-b border-[var(--line-glass)] px-[18px] pb-3 pt-4 text-[13px] font-semibold"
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
            {getPageLabel(t, context.route, context.objectId)}
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={reset}
                title={t('copilot.newChat')}
                className="rounded-md p-1 text-[var(--fg-3)] transition-colors hover:bg-[var(--glass-2)] hover:text-[var(--fg)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
            <span className="text-xs font-normal text-[var(--fg-3)]">{formatShortcut('J')}</span>
            <button type="button" onClick={hide} aria-label={hideLabel} title={hideLabel} className="rounded-md p-1 text-[var(--fg-3)] hover:bg-[var(--glass-2)] hover:text-[var(--fg)]">
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col justify-between gap-4">
              <div className="pt-2 text-xs leading-relaxed text-[var(--fg-2)]">
                {t('copilot.intro')}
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
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 [[data-theme=light]_&]:text-rose-700">
              {error}
            </div>
          )}
        </div>

        <div className="border-t border-[var(--line-glass)] p-3">
          <div className="flex items-end gap-2 rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] pr-2 py-1 focus-within:border-[var(--acc)] focus-within:ring-1 focus-within:ring-[var(--acc)]">
            <textarea
              ref={inputRef}
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t('copilot.placeholder')}
              aria-label={t('copilot.message')}
              className="min-h-[40px] max-h-[120px] min-w-0 flex-1 resize-none bg-transparent px-3 py-2.5 text-[13px] leading-5 text-[var(--fg)] placeholder:text-[var(--fg-3)] focus:outline-none"
            />
            {loading ? (
              <button
                type="button"
                onClick={stop}
                title={t('copilot.stop')}
                className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--glass-2)] text-[var(--fg)] transition-opacity hover:opacity-80"
              >
                <Square className="h-3 w-3 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={handleSend}
                title={t('copilot.send')}
                className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-90 disabled:opacity-40"
                style={{ background: 'var(--acc)', color: 'var(--onacc)' }}
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
