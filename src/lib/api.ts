import type { Snapshot } from '../../shared/types';

const API_BASE = '/api';

interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = 'GET', headers, body } = options;

  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (headers) {
    Object.assign(defaultHeaders, headers);
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers: defaultHeaders,
    body,
  });

  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`);
  }

  return res.json();
}

export async function fetchSnapshots(): Promise<Snapshot[]> {
  const res = await fetch(`${API_BASE}/snapshots`);
  if (!res.ok) throw new Error('Failed to fetch snapshots');
  return res.json();
}

export async function createSnapshot(data: Omit<Snapshot, 'id' | 'createdAt'>): Promise<Snapshot> {
  const res = await fetch(`${API_BASE}/snapshots`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to create snapshot');
  return res.json();
}

export async function deleteSnapshot(id: number): Promise<void> {
  const res = await fetch(`${API_BASE}/snapshots/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete snapshot');
}
