import { useEffect, useState } from 'react';
import type { Account } from './ayarlar/page';
import type { Post } from './Publications';

export const api = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3005') + '/marketing/instagram';
type Template = { id: string; height: number; slots: [number, number, number, number][] };
type Feed = {
  templates: Template[];
  posts: Post[];
  configured: boolean;
  canEdit: boolean;
  settings: Account | null;
  username?: string;
};

export async function request(path = '', init?: RequestInit) {
  const response = await fetch(api + path, {
    ...init, headers: { Authorization: 'Bearer ' + localStorage.getItem('accessToken'), ...init?.headers },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'İşlem başarısız.');
  return data;
}

export function useFeed(poll = false) {
  const [feed, setFeed] = useState<Feed>();
  const [loadError, setLoadError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const data = await request('', { signal: controller.signal });
        if (!controller.signal.aborted) {
          setFeed(data);
          setLoadError('');
        }
      } catch (error) {
        if (!controller.signal.aborted) setLoadError((error as Error).message);
      }
    }
    refresh();
    const timer = poll ? setInterval(refresh, 10_000) : undefined;
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [poll]);
  return { feed, setFeed, loadError };
}
