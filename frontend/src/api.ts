// The ONLY place that talks to the backend. One TanStack hook per route (PLAN §2 API).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Bounty, BountyDetailResponse, ClipperHomeResponse, CreateBountyBody, CreateSubmissionBody, Hook,
  RadarResponse, ReleaseResponse, ReleaseTask, ReportResponse, ReviewBody, Submission, TimelineResponse,
} from '@rr/shared/types';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch('/api' + path, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}
const get = <T,>(path: string) => request<T>(path);
const post = <T,>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

export const useRelease = () => useQuery({ queryKey: ['release'], queryFn: () => get<ReleaseResponse>('/release') });
export const useHooks = () => useQuery({ queryKey: ['hooks'], queryFn: () => get<Hook[]>('/hooks') });
export const useBounties = () => useQuery({ queryKey: ['bounties'], queryFn: () => get<Bounty[]>('/bounties') });
export const useBounty = (id: string) =>
  useQuery({ queryKey: ['bounty', id], queryFn: () => get<BountyDetailResponse>(`/bounties/${id}`) });
export const useReport = (id: string) =>
  useQuery({ queryKey: ['report', id], queryFn: () => get<ReportResponse>(`/bounties/${id}/report`) });
export const useClipperHome = (token: string) =>
  useQuery({ queryKey: ['clipper', token], queryFn: () => get<ClipperHomeResponse>(`/c/${token}`) });
export const useClipperSubmissions = (token: string) =>
  useQuery({ queryKey: ['clipper', token, 'submissions'], queryFn: () => get<Submission[]>(`/c/${token}/submissions`) });
export const useTimeline = () => useQuery({ queryKey: ['timeline'], queryFn: () => get<TimelineResponse>('/timeline') });
export const useRadar = () => useQuery({ queryKey: ['radar'], queryFn: () => get<RadarResponse>('/radar') });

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
