// Small typed wrappers around fetch('/api/...').

import type {
  AnswerRequest,
  CandidatesResponse,
  CommentDetail,
  CreateRequest,
  CreateResponse,
  IcebergActionResponse,
  MeResponse,
  StateResponse,
} from '../../shared/api';

const request = async <T>(path: string, body?: unknown): Promise<T> => {
  const response = await fetch(
    path,
    body === undefined
      ? undefined
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
  );
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data && typeof data.error === 'string'
        ? data.error
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return data;
};

export const fetchState = () => request<StateResponse>('/api/state');

export const fetchMe = () => request<MeResponse>('/api/me');

export const postIceberg = (body: CreateRequest) =>
  request<CreateResponse>('/api/create', body);

export const fetchComment = (commentId: string) =>
  request<CommentDetail>(`/api/comment/${encodeURIComponent(commentId)}`);

export const fetchCandidates = (icebergId: string, layer: number) =>
  request<CandidatesResponse>(
    `/api/candidates?icebergId=${encodeURIComponent(icebergId)}&layer=${layer}`
  );

export const saveAnswer = (body: AnswerRequest) =>
  request<IcebergActionResponse>('/api/answer', body);

export const lockNow = (icebergId: string) =>
  request<IcebergActionResponse>('/api/lock-now', { icebergId });

export const extendLayer = (icebergId: string) =>
  request<IcebergActionResponse>('/api/extend', { icebergId });
