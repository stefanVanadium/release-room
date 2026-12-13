// The ONLY place that talks to the backend. One TanStack hook per route (PLAN §2 API).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type {
  Bounty, BountyDetailResponse, BountyMessage, CityInsightsResponse, ClipperHomeResponse, CommunityResponse, CreateBountyBody, CreateSubmissionBody, Hook,
  RadarResponse, ReleaseResponse, ReleaseTask, ReportResponse, ReviewBody, Submission, SubmissionComment, TimelineResponse,
} from '@rr/shared/types';
import { selectTrack, useActiveTrackId } from './lib/tracks';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch('/api' + path, {
    ...init,
    headers: init?.headers ?? (init?.body ? { 'Content-Type': 'application/json' } : undefined),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const issue = Array.isArray(body?.issues) ? body.issues[0] : null;
    const message = issue?.message
      ? `${Array.isArray(issue.path) && issue.path.length ? `${issue.path.join('.')}: ` : ''}${issue.message}`
      : (body?.error ?? `HTTP ${res.status}`);
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}
const get = <T,>(path: string) => request<T>(path);
const post = <T,>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

export function useReleases() {
  const activeId = useActiveTrackId();
  const query = useQuery({
    queryKey: ['releases'],
    queryFn: () => get<ReleaseResponse[]>('/releases'),
  });
  useEffect(() => {
    if (query.isSuccess && query.data.length > 0 && !query.data.some((r) => r.id === activeId)) {
      selectTrack(query.data[0].id);
    }
  }, [query.isSuccess, query.data, activeId]);
  return query;
}

export interface UploadReleaseInput {
  title: string;
  artist: string;
  releaseDate: string;
  file: File;
}

export function useUploadRelease() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ title, artist, releaseDate, file }: UploadReleaseInput) => {
      const params = new URLSearchParams({
        title: title.trim(),
        artist: artist.trim(),
        releaseDate,
      });
      return request<ReleaseResponse>(`/releases?${params.toString()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file,
      });
    },
    onSuccess: (created) => {
      qc.setQueryData<ReleaseResponse[]>(['releases'], (prev) => {
        if (!prev) return [created];
        return prev.some((r) => r.id === created.id) ? prev : [...prev, created];
      });
      selectTrack(created.id);
      void qc.invalidateQueries({ queryKey: ['releases'] });
    },
  });
}

export const useRelease = (id?: string) => {
  const activeId = useActiveTrackId();
  const releaseId = id || activeId;
  return useQuery({
    queryKey: ['release', releaseId],
    queryFn: () => get<ReleaseResponse>(`/releases/${encodeURIComponent(releaseId)}`),
  });
};

export const useHooks = (id?: string) => {
  const activeId = useActiveTrackId();
  const releaseId = id || activeId;
  return useQuery({
    queryKey: ['hooks', releaseId],
    queryFn: () => get<Hook[]>(`/releases/${encodeURIComponent(releaseId)}/hooks`),
  });
};

export const useBounties = () => {
  const releaseId = useActiveTrackId();
  return useQuery({
    queryKey: ['bounties', releaseId],
    queryFn: () => get<Bounty[]>(`/releases/${encodeURIComponent(releaseId)}/bounties`),
  });
};

export const useBounty = (id: string) =>
  useQuery({ queryKey: ['bounty', id], queryFn: () => get<BountyDetailResponse>(`/bounties/${id}`) });
export const useReport = (id: string) =>
  useQuery({ queryKey: ['report', id], queryFn: () => get<ReportResponse>(`/bounties/${id}/report`) });
export const useClipperHome = (token: string) =>
  useQuery({ queryKey: ['clipper', token], queryFn: () => get<ClipperHomeResponse>(`/c/${token}`) });
export const useClipperSubmissions = (token: string) =>
  useQuery({
    queryKey: ['clipper', token, 'submissions'],
    queryFn: () => get<(Submission & { comments?: SubmissionComment[] })[]>(`/c/${token}/submissions`),
  });
export const useClipperMessages = (token: string, bountyId?: string) =>
  useQuery({
    queryKey: ['clipper-messages', token, bountyId],
    queryFn: () => get<BountyMessage[]>(`/c/${token}/bounties/${bountyId}/messages`),
    enabled: Boolean(token && bountyId),
    refetchInterval: 10_000,
  });
export function usePostClipperMessage(token: string, bountyId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => post<BountyMessage>(`/c/${token}/bounties/${bountyId}/messages`, { body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clipper-messages', token, bountyId] }),
  });
}
export const useClipperCommunity = (token: string, bountyId?: string) =>
  useQuery({
    queryKey: ['clipper-community', token, bountyId],
    queryFn: () => get<CommunityResponse>(`/c/${token}/bounties/${bountyId}/community`),
    enabled: Boolean(token && bountyId),
    refetchInterval: 10_000,
  });

export const useTimeline = () => {
  const releaseId = useActiveTrackId();
  return useQuery({
    queryKey: ['timeline', releaseId],
    queryFn: () => get<TimelineResponse>(`/releases/${encodeURIComponent(releaseId)}/timeline`),
  });
};
export const useRadar = () => useQuery({ queryKey: ['radar'], queryFn: () => get<RadarResponse>('/radar') });
export const useCityInsights = () => useQuery({ queryKey: ['radar', 'city-insights'], queryFn: () => get<CityInsightsResponse>('/radar/city-insights') });

export function useChooseHook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => post<Hook>(`/hooks/${id}/choose`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hooks'] }),
  });
}

export function useCreateBounty() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateBountyBody) => post<Bounty>('/bounties', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bounties'] }),
  });
}

export function useReviewSubmission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string } & ReviewBody) => post<Submission>(`/submissions/${id}/review`, { status }),
    // payout, spent, report and clipper earnings all change after a review
    onSuccess: () => qc.invalidateQueries(),
  });
}

export function useSubmitClip(token: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateSubmissionBody) => post<Submission>(`/c/${token}/submissions`, body),
    onSuccess: () => qc.invalidateQueries(),
  });
}

export function useToggleTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => post<ReleaseTask>(`/timeline/${id}/toggle`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['timeline'] }),
  });
}

import { getLang, translate, type Lang } from './lib/i18n';

// --- Copilot SSE hook (PLAN §2.3) ---
import { useCallback, useRef, useState } from 'react';

export interface CopilotContext {
  route: string;
  objectId?: string;
  releaseId?: string;
  currency?: 'USD' | 'EUR' | 'RON';
  lang?: Lang;
}

export interface CopilotToolCall {
  callId: string;
  name: string;
  input: Record<string, unknown>;
  status: 'done' | 'error';
}

export interface CopilotPendingConfirm {
  callId: string;
  name: string;
  input: Record<string, unknown>;
  summary: string;
  decision?: 'approved' | 'rejected';
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  tools?: CopilotToolCall[];
  confirm?: CopilotPendingConfirm;
  streaming?: boolean;
}

const MUTATING_TOOLS = new Set([
  'choose_hook',
  'create_bounty',
  'review_submission',
  'toggle_task',
  'tweak_template',
]);

async function consumeSse(
  res: Response,
  onEvent: (event: string, data: Record<string, unknown>) => void,
  signal: AbortSignal,
) {
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `HTTP ${res.status}`);
  }
  const reader = res.body?.getReader();
  if (!reader) throw new Error('Răspuns fără stream.');
  const decoder = new TextDecoder();
  let buffer = '';

  const flushBlock = (block: string) => {
    const lines = block.split(/\r?\n/);
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) eventName = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) return;
    const raw = dataLines.join('\n');
    try {
      onEvent(eventName, JSON.parse(raw) as Record<string, unknown>);
    } catch {
      onEvent(eventName, { raw });
    }
  };

  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() ?? '';
      for (const part of parts) {
        if (part.trim()) flushBlock(part);
      }
    }
    if (buffer.trim()) flushBlock(buffer);
  } finally {
    reader.releaseLock();
  }
}

export function useCopilot(options?: { onNavigate?: (route: string) => void }) {
  const qc = useQueryClient();
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const onNavigateRef = useRef(options?.onNavigate);
  onNavigateRef.current = options?.onNavigate;

  const runStream = useCallback(
    async (path: string, body: unknown, assistantId: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);
      let sawTerminal = false;

      try {
        const res = await fetch('/api' + path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        await consumeSse(
          res,
          (event, data) => {
            if (event === 'done') sawTerminal = true;
            if (event === 'meta' && typeof data.conversationId === 'string') {
              setConversationId(data.conversationId);
            } else if (event === 'text' && typeof data.delta === 'string') {
              const delta = data.delta;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, text: m.text + delta } : m)),
              );
            } else if (event === 'tool') {
              const toolCall: CopilotToolCall = {
                callId: String(data.callId ?? ''),
                name: String(data.name ?? ''),
                input: (data.input as Record<string, unknown>) ?? {},
                status: data.status === 'error' ? 'error' : 'done',
              };
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, tools: [...(m.tools ?? []), toolCall] } : m,
                ),
              );
              if (MUTATING_TOOLS.has(toolCall.name)) {
                void qc.invalidateQueries();
              }
            } else if (event === 'confirm') {
              sawTerminal = true;
              const confirm: CopilotPendingConfirm = {
                callId: String(data.callId ?? ''),
                name: String(data.name ?? ''),
                input: (data.input as Record<string, unknown>) ?? {},
                summary: String(data.summary ?? ''),
              };
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, confirm, streaming: false } : m)),
              );
            } else if (event === 'navigate' && typeof data.route === 'string') {
              onNavigateRef.current?.(data.route);
            } else if (event === 'error') {
              sawTerminal = true;
              const key = data.code === 'AI_UNAVAILABLE' ? 'copilot.unavailable'
                : data.code === 'AI_INCOMPLETE' ? 'copilot.incomplete'
                : data.code === 'AI_TOOL_LIMIT' ? 'copilot.toolLimit'
                : 'copilot.aiError';
              setError(translate(getLang(), key));
            }
          },
          controller.signal,
        );
        if (!sawTerminal && !controller.signal.aborted) {
          setError(translate(getLang(), 'copilot.connectionError'));
        }
      } catch {
        if (!controller.signal.aborted) {
          setError(translate(getLang(), 'copilot.connectionError'));
        }
      } finally {
        setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)));
        if (abortRef.current === controller) setLoading(false);
      }
    },
    [qc],
  );

  const sendMessage = useCallback(
    async (text: string, context: CopilotContext) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;
      const userMsg: CopilotMessage = { id: `u_${Date.now()}`, role: 'user', text: trimmed };
      const assistantId = `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const assistantMsg: CopilotMessage = {
        id: assistantId,
        role: 'assistant',
        text: '',
        tools: [],
        streaming: true,
      };
      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      await runStream('/ai/chat', { conversationId, message: trimmed, context }, assistantId);
    },
    [conversationId, loading, runStream],
  );

  const respondConfirm = useCallback(
    async (callId: string, approve: boolean) => {
      if (!conversationId || loading) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.confirm?.callId === callId
            ? { ...m, confirm: { ...m.confirm, decision: approve ? 'approved' : 'rejected' } }
            : m,
        ),
      );
      const assistantId = `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setMessages((prev) => [
        ...prev,
        { id: assistantId, role: 'assistant', text: '', tools: [], streaming: true },
      ]);
      await runStream('/ai/confirm', { conversationId, callId, approve }, assistantId);
    },
    [conversationId, loading, runStream],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)));
    setLoading(false);
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setConversationId(null);
    setError(null);
    setLoading(false);
  }, []);

  return { messages, conversationId, loading, error, sendMessage, respondConfirm, stop, reset };
}
