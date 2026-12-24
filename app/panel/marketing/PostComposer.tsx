'use client';

import { useState, type FormEvent, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { athensToUtc } from './athensTime';
import { api, useFeed, request } from './api';
import MediaSlot from './MediaSlot';
import InstagramPreview from './InstagramPreview';

type Tag = { username: string; x: number; y: number };

const button = 'rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50';
const selected = 'bg-[#2b2973] text-white';
const idle = 'bg-gray-100 text-gray-600 hover:bg-gray-200';

function TemplateIcon({ id, active }: { id: string; active: boolean }) {
  const stroke = active ? 'border-[#2b2973] bg-indigo-100/70' : 'border-gray-300 bg-gray-100';
  if (id === 'reels') {
    return (
      <div className={`flex h-9 w-6 items-center justify-center rounded border ${stroke}`}>
        <svg className={`h-3 w-3 ${active ? 'text-[#2b2973]' : 'text-gray-500'}`} fill="currentColor" viewBox="0 0 20 20">
          <path d="M6.5 5.5v9l8-4.5-8-4.5z" />
        </svg>
      </div>
    );
  }
  if (id === 'post-2') {
    return (
      <div className={`grid h-9 w-7 grid-cols-2 gap-0.5 rounded border p-1 ${stroke}`}>
        <div className={`rounded-[2px] ${active ? 'bg-[#2b2973]/40' : 'bg-gray-300'}`} />
        <div className={`rounded-[2px] ${active ? 'bg-[#2b2973]/40' : 'bg-gray-300'}`} />
      </div>
    );
  }
  if (id === 'post-4') {
    return (
      <div className={`grid h-9 w-7 grid-cols-2 grid-rows-2 gap-0.5 rounded border p-1 ${stroke}`}>
        <div className={`rounded-[2px] ${active ? 'bg-[#2b2973]/40' : 'bg-gray-300'}`} />
        <div className={`rounded-[2px] ${active ? 'bg-[#2b2973]/40' : 'bg-gray-300'}`} />
        <div className={`rounded-[2px] ${active ? 'bg-[#2b2973]/40' : 'bg-gray-300'}`} />
        <div className={`rounded-[2px] ${active ? 'bg-[#2b2973]/40' : 'bg-gray-300'}`} />
      </div>
    );
  }
  if (id === 'story') {
    return (
      <div className={`flex h-10 w-6 items-center justify-center rounded border p-1 ${stroke}`}>
        <div className={`h-full w-full rounded-[2px] ${active ? 'bg-[#2b2973]/40' : 'bg-gray-300'}`} />
      </div>
    );
  }
  return (
    <div className={`flex h-9 w-7 items-center justify-center rounded border p-1 ${stroke}`}>
      <div className={`h-full w-full rounded-[2px] ${active ? 'bg-[#2b2973]/40' : 'bg-gray-300'}`} />
    </div>
  );
}

function templateLabel(id: string, slots: number) {
  if (id === 'reels') return 'Reels';
  if (id === 'story') return 'Story';
  return `Post · ${slots} görsel`;
}

export default function PostComposer({ initialTemplate }: { initialTemplate?: string }) {
  const router = useRouter();
  const { feed, loadError } = useFeed();
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(initialTemplate || '');
  const [files, setFiles] = useState<File[]>([]);
  const [caption, setCaption] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<Tag[]>([]);
  const [planned, setPlanned] = useState(false);
  const [time, setTime] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [firstComment, setFirstComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const activeTemplateId = selectedTemplateId || feed?.templates[0]?.id || '';
  const template = feed?.templates.find((item) => item.id === activeTemplateId);
  const story = template?.id === 'story';
  const video = template?.id === 'reels';

  function selectTemplate(id: string) {
    if (id === activeTemplateId) return;
    setSelectedTemplateId(id);
    setFiles([]);
    setError('');
    if (id === 'reels' || id === 'story') {
      setTags([]);
      setTagInput('');
    }
    if (id === 'story') {
      setCaption('');
      setFirstComment('');
    }
  }

  function addTag(event?: MouseEvent<HTMLButtonElement>) {
    const username = tagInput.trim().replace(/^@/, '');
    if (
      !/^[a-zA-Z0-9._]{1,30}$/.test(username) ||
      tags.length >= 10 ||
      tags.some((tag) => tag.username.toLowerCase() === username.toLowerCase())
    ) {
      setError('Geçerli ve farklı bir kullanıcı adı girin. En fazla 10 kişi etiketleyebilirsiniz.');
      return;
    }
    const rect = event?.currentTarget.getBoundingClientRect();
    const x = rect && event?.detail ? (event.clientX - rect.left) / rect.width : 0.25 + (tags.length % 5) * 0.14;
    const y = rect && event?.detail ? (event.clientY - rect.top) / rect.height : 0.45 + Math.floor(tags.length / 5) * 0.1;
    setTags([...tags, { username, x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) }]);
    setTagInput('');
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !template) return;
    setError('');
    if (template.slots.some((_, index) => !files[index])) {
      setError('Tüm beyaz alanlara dosya ekleyin.');
      return;
    }
    const scheduledAt = planned ? athensToUtc(time) : null;
    if (planned && !scheduledAt) {
      setError('Atina saatine göre geçerli bir tarih ve saat seçin.');
      return;
    }
    if (scheduledAt && scheduledAt.getTime() <= Date.now()) {
      setError('İleri bir tarih ve saat seçin.');
      return;
    }
    if (!story && !video && tagInput.trim()) {
      setError('Kullanıcı etiketini ekleyin veya kutuyu temizleyin.');
      return;
    }
    const form = event.currentTarget;
    const body = new FormData(form);
    if (video) {
      body.set('shareToFeed', String(body.has('shareToFeed')));
      if (!body.get('thumbOffset')) body.delete('thumbOffset');
    } else if (!story && tags.length) {
      body.set('userTags', JSON.stringify(tags));
    }
    body.append('template', template.id);
    body.append('caption', story ? '' : caption);
    if (scheduledAt) body.append('scheduledAt', scheduledAt.toISOString());
    files.forEach((file) => body.append('files', file));
    setBusy(true);
    try {
      await request('', { method: 'POST', body });
      router.push('/panel/marketing');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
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

  if (!template) {
    return <p className="text-sm text-gray-500">Şablon bulunamadı.</p>;
  }

  function renderTemplate(readOnly: boolean) {
    if (!template) return null;
    return (
      <div
        className="relative mx-auto shadow-sm"
        style={{
          width: readOnly
            ? `min(100%, calc(58dvh * 1080 / ${template.height}))`
            : `min(100%, 380px, max(180px, calc((100dvh - 284px) * 1080 / ${template.height})))`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={api + '/templates/' + template.id}
          width={1080}
          height={template.height}
          alt="Gişe Kıbrıs Instagram şablonu"
          className="block h-auto w-full object-contain"
        />
        {template.slots.map((slot, index) => (
          <MediaSlot
            key={template.id + index + Boolean(files[index])}
            slot={slot}
            height={template.height}
            video={video}
            allowVideo={story}
            index={index}
            file={files[index]}
            onChange={readOnly ? undefined : (file) => {
              const next = files.slice();
              next[index] = file;
              setFiles(next);
            }}
          />
        ))}
        {!video && !story &&
          tags.map((tag) => (
            <span
              key={tag.username}
              style={{ left: tag.x * 100 + '%', top: tag.y * 100 + '%' }}
              className="pointer-events-none absolute max-w-full -translate-x-1/2 -translate-y-1/2 truncate rounded bg-black/75 px-2 py-1 text-xs text-white"
            >
              @{tag.username}
            </span>
          ))}
        {!readOnly && !video && !story && tagInput.trim() && (
          <button
            type="button"
            aria-label="Etiketi görsele yerleştir"
            className="absolute inset-0 cursor-crosshair ring-2 ring-inset ring-fuchsia-500"
            onClick={addTag}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/panel/marketing" aria-label="Gönderilere dön" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
          ←
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gönderi Oluştur</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {feed.username ? `@${feed.username} · ` : ''}Şablonu seçin, medyayı ekleyin ve yayınlayın
          </p>
        </div>
      </div>

      {/* Şablon Seçici */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {feed.templates.map((item) => {
          const isSelected = item.id === template.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTemplate(item.id)}
              className={`flex items-center gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                isSelected
                  ? 'border-[#2b2973] bg-indigo-50/50 shadow-sm'
                  : 'border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50'
              }`}
            >
              <TemplateIcon id={item.id} active={isSelected} />
              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-semibold ${isSelected ? 'text-[#2b2973]' : 'text-gray-900'}`}>
                  {templateLabel(item.id, item.slots.length)}
                </p>
                <p className="text-xs text-gray-400">1080 × {item.height}</p>
              </div>
            </button>
          );
        })}
      </div>

      <form onSubmit={submit} className="min-w-0 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <fieldset disabled={busy} className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="flex min-w-0 flex-col items-center gap-3">
            <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-gray-500">1080 × {template.height} px</span>
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="rounded-lg border border-gray-200 px-3 py-1.5 font-medium text-[#2b2973] hover:bg-gray-50"
              >
                Instagram önizlemesi
              </button>
            </div>
            <div className="w-full">{renderTemplate(false)}</div>
            <p className="text-xs text-gray-500">
              {video
                ? 'MP4 veya MOV · 3–90 sn · En fazla 150 MB'
                : story
                  ? 'JPG, PNG, WebP, MP4 veya MOV · Görsel 10 MB, video 3–60 sn ve 150 MB'
                  : 'JPG, PNG veya WebP · Görsel başına 10 MB'}
            </p>
          </div>

          <div className="min-w-0 space-y-4">
            <h2 className="text-lg font-bold text-gray-900">{story ? 'Story bilgileri' : 'Gönderi bilgileri'}</h2>
            {story ? (
              <p className="text-sm text-gray-500">
                Bu şablon Instagram Story olarak yayınlanır. Açıklama, etiket ve ilk yorum Story için kullanılmaz.
              </p>
            ) : (
              <>
            <label className="block text-sm font-medium">
              Açıklama
              <textarea
                maxLength={2200}
                rows={5}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Açıklama, @bahsetmeler ve #hashtagler"
                className="mt-2 block w-full rounded-xl border border-gray-200 p-3 font-normal"
              />
              <span className="block text-right text-xs text-gray-500">{caption.length}/2200</span>
            </label>
            <details className="rounded-lg border border-gray-200 p-3 text-sm">
              <summary className="cursor-pointer font-medium">İlk yorum, etiketler ve konum</summary>
              <div className="mt-3 space-y-3">
                <label className="block">
                  Yayın sonrası otomatik ilk yorum
                  <textarea
                    name="firstComment"
                    value={firstComment}
                    onChange={(event) => setFirstComment(event.target.value)}
                    rows={2}
                    maxLength={2200}
                    placeholder="#etkinlik #kıbrıs"
                    className="mt-1 block w-full rounded-lg border border-gray-200 p-2"
                  />
                </label>
                {!video && (
                  <div>
                    <label htmlFor="tagInput">Kullanıcı adı yazıp görselde bir noktaya tıklayın</label>
                    <div className="mt-1 flex gap-2">
                      <input
                        id="tagInput"
                        value={tagInput}
                        onChange={(event) => setTagInput(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            addTag();
                          }
                        }}
                        placeholder="@kullaniciadi"
                        className="min-w-0 flex-1 rounded-lg border border-gray-200 p-2"
                      />
                      <button type="button" className={button + ' ' + idle} onClick={() => addTag()}>
                        Ekle
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {tags.map((tag) => (
                        <button
                          type="button"
                          key={tag.username}
                          className={button + ' ' + idle}
                          aria-label={tag.username + ' etiketini kaldır'}
                          onClick={() => setTags(tags.filter((item) => item !== tag))}
                        >
                          @{tag.username} ×
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <label className="block">
                  Konum ID
                  <input
                    name="locationId"
                    inputMode="numeric"
                    pattern="[0-9]+"
                    placeholder="Facebook konum ID"
                    className="mt-1 block w-full rounded-lg border border-gray-200 p-2"
                  />
                </label>
              </div>
            </details>
              </>
            )}
            {video && (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="shareToFeed" defaultChecked />
                  Ana akışta paylaş
                </label>
                <label>
                  Kapak karesi (ms)
                  <input
                    name="thumbOffset"
                    type="number"
                    min={0}
                    max={89999}
                    placeholder="1500"
                    className="ml-2 w-24 rounded-lg border border-gray-200 p-2"
                  />
                </label>
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                className={button + ' flex-1 ' + (!planned ? selected : idle)}
                aria-pressed={!planned}
                onClick={() => setPlanned(false)}
              >
                Hemen
              </button>
              <button
                type="button"
                className={button + ' flex-1 ' + (planned ? selected : idle)}
                aria-pressed={planned}
                onClick={() => setPlanned(true)}
              >
                Planla
              </button>
            </div>
            {planned && (
              <label className="block text-sm font-medium">
                Yayın zamanı (Atina)
                <input
                  type="datetime-local"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="mt-2 block w-full rounded-lg border border-gray-200 p-3"
                />
              </label>
            )}
            {!feed.configured && (
              <p className="text-sm text-amber-700">
                {feed.canEdit ? (
                  <Link href="/panel/marketing/ayarlar" className="underline">
                    Instagram hesabını bağla
                  </Link>
                ) : (
                  'Instagram hesabını bir yönetici bağlamalı.'
                )}
              </p>
            )}
            <button
              type="submit"
              disabled={!feed.configured || busy}
              className={
                button +
                ' w-full bg-gradient-to-r from-[#2b2973] to-[#4a3f9f] py-3 text-white hover:shadow-lg hover:shadow-purple-500/25'
              }
            >
              {busy ? 'Medya hazırlanıyor…' : planned ? 'Yayını planla' : 'Hemen yayınla'}
            </button>
            {error && (
              <p role="status" className="text-sm text-red-700">
                {error}
              </p>
            )}
          </div>
        </fieldset>
      </form>
      {previewOpen && (
        <InstagramPreview
          username={feed.username}
          caption={story ? '' : caption}
          firstComment={story ? '' : firstComment}
          story={story}
          onClose={() => setPreviewOpen(false)}
        >
          {renderTemplate(true)}
        </InstagramPreview>
      )}
    </div>
  );
}
