'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFeed, request } from './api';
import { publicationTime } from './athensTime';
import { SavedPreview } from './InstagramPreview';

export type Post = {
  id: string;
  template: string;
  scheduledAt: string;
  publishedAt: string | null;
  caption: string;
  status: string;
  errorMessage: string | null;
  firstComment: string | null;
  commentError: string | null;
};

type FilterTab = 'published' | 'upcoming';

const PENDING_STATUSES = ['SCHEDULED', 'PROCESSING', 'PUBLISHING'];

const labels: Record<string, string> = {
  SCHEDULED: 'Planlandı',
  PROCESSING: 'İşleniyor',
  PUBLISHING: 'Yayınlanıyor',
  PUBLISHED: 'Yayınlandı',
  CANCELLED: 'İptal edildi',
  ERROR: 'Hata',
};

const colors: Record<string, string> = {
  SCHEDULED: 'bg-indigo-50 text-[#2b2973] border border-indigo-100',
  PROCESSING: 'bg-amber-50 text-amber-700 border border-amber-100',
  PUBLISHING: 'bg-blue-50 text-blue-700 border border-blue-100',
  PUBLISHED: 'bg-emerald-50 text-emerald-700 border border-emerald-100',
  CANCELLED: 'bg-gray-100 text-gray-500 border border-gray-200',
  ERROR: 'bg-red-50 text-red-700 border border-red-100',
};

export default function Publications({ pending = false }: { pending?: boolean }) {
  const { feed, setFeed, loadError } = useFeed(true);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<Post>();
  const [tab, setTab] = useState<FilterTab>(pending ? 'upcoming' : 'published');

  async function cancel(id: string) {
    setError('');
    try {
      await request('/' + id, { method: 'DELETE' });
      setFeed(await request());
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!feed) {
    return (
      <div className="flex items-center justify-center py-20">
        {loadError ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {loadError}
          </p>
        ) : (
          <div className="flex items-center gap-3 text-sm text-gray-500" role="status">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-gray-200 border-t-[#2b2973]" />
            Yükleniyor…
          </div>
        )}
      </div>
    );
  }

  const { posts } = feed;
  const upcoming = posts.filter((post) => PENDING_STATUSES.includes(post.status));
  const published = posts.filter((post) => !PENDING_STATUSES.includes(post.status));

  const renderPostItem = (post: Post) => (
    <article
      key={post.id}
      className="flex flex-col gap-3 py-4 transition-colors sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700">
            {post.template === 'reels' ? 'Reels' : post.template === 'story' || post.template === 'story-video' ? 'Story' : 'Post'}
          </span>
          <span className="text-sm font-medium text-gray-900">
            {publicationTime.format(new Date(post.publishedAt || post.scheduledAt))}
          </span>
          <span
            className={
              'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ' +
              (colors[post.status] || 'bg-indigo-50 text-[#2b2973]')
            }
          >
            {labels[post.status] || post.status}
          </span>
        </div>

        {post.caption && (
          <p className="line-clamp-2 whitespace-pre-wrap break-words text-sm text-gray-600">
            {post.caption}
          </p>
        )}
        {post.firstComment && (
          <p className="truncate text-xs text-gray-400">İlk yorum: {post.firstComment}</p>
        )}
        {post.commentError && (
          <p className="text-xs text-amber-700">İlk yorum gönderilemedi: {post.commentError}</p>
        )}
        {post.errorMessage && (
          <p className="break-words text-xs text-red-600">{post.errorMessage}</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {post.status !== 'CANCELLED' && (
          <button
            type="button"
            onClick={() => setPreview(post)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:border-[#2b2973]/30 hover:bg-indigo-50/50 hover:text-[#2b2973]"
          >
            Önizle
          </button>
        )}
        {post.status === 'SCHEDULED' && (
          <button
            type="button"
            onClick={() => cancel(post.id)}
            className="rounded-lg border border-red-200 bg-red-50/50 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-100"
          >
            İptal et
          </button>
        )}
      </div>
    </article>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Instagram Gönderileri</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-500">
            {feed.username ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-gray-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />@{feed.username}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-amber-600">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Hesap bağlı değil
              </span>
            )}
            <span>·</span>
            <span>Atina saati</span>
          </div>
        </div>

        {/* Sağ Üst Aksiyonlar: Hesap Ayarları + Gönderi Oluştur */}
        <div className="flex flex-wrap items-center gap-2.5">
          {feed.canEdit && (
            <Link
              href="/panel/marketing/ayarlar"
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-all hover:border-gray-300 hover:bg-gray-50"
            >
              <svg className="h-4 w-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.75}
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Hesap Ayarları
            </Link>
          )}
          <Link
            href="/panel/marketing/olustur"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2b2973] to-[#4a3f9f] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:shadow-lg hover:shadow-purple-500/25"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Gönderi Oluştur
          </Link>
        </div>
      </div>

      {(error || loadError) && (
        <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error || loadError}
        </div>
      )}

      {/* Sekmeler */}
      <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1">
        {(
          [
            { id: 'published', label: 'Gönderilenler', count: published.length },
            { id: 'upcoming', label: 'Yayınlanacaklar', count: upcoming.length },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
              tab === item.id
                ? 'bg-[#2b2973] text-white shadow-sm'
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            }`}
          >
            <span>{item.label}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                tab === item.id ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
              }`}
            >
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {/* Gönderilenler */}
      {tab === 'published' && (
        <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <div>
                <h2 className="text-base font-semibold text-gray-900">Gönderilenler</h2>
                <p className="text-xs text-gray-500">Yayınlanan ve geçmiş gönderiler</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              {published.length}
            </span>
          </div>

          <div className="divide-y divide-gray-100 px-6">
            {published.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-400">Henüz gönderi yok.</p>
            ) : (
              published.map(renderPostItem)
            )}
          </div>
        </section>
      )}

      {/* Yayınlanacaklar */}
      {preview && <SavedPreview post={preview} username={feed.username} onClose={() => setPreview(undefined)} />}
      {tab === 'upcoming' && (
        <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-[#2b2973]">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </span>
              <div>
                <h2 className="text-base font-semibold text-gray-900">Yayınlanacaklar</h2>
                <p className="text-xs text-gray-500">Planlanan ve yayın sırasındaki gönderiler</p>
              </div>
            </div>
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-[#2b2973]">
              {upcoming.length}
            </span>
          </div>

          <div className="divide-y divide-gray-100 px-6">
            {upcoming.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-400">Yayınlanacak gönderi yok.</p>
            ) : (
              upcoming.map(renderPostItem)
            )}
          </div>
        </section>
      )}
    </div>
  );
}
