'use client';

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';

type AudienceType = 'event' | 'venue' | 'organisation' | 'city' | 'category';
type Channel = 'email' | 'sms';
type Target = { id: string; name: string };
type Choice = Target & { type: AudienceType };
type Selection = Choice & { contacts: string[] };
type Recipient = { email?: string; phoneNumber?: string };
type Page<T> = { items: T[]; nextCursor: string | null };
type AudienceLoad = {
  choice: Choice;
  recipients: Set<string>;
  cursor: string | null;
};

class AudienceRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryable = true,
  ) {
    super(message);
  }
}

const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3005';
const TARGET_TYPES: { type: AudienceType; label: string }[] = [
  { type: 'event', label: 'Etkinlikler' },
  { type: 'venue', label: 'Mekânlar' },
  { type: 'organisation', label: 'Organizasyonlar' },
  { type: 'city', label: 'Şehirler' },
  { type: 'category', label: 'Kategoriler' },
];

const choiceKey = (choice: Choice) => choice.type + ':' + choice.id;

async function readPage<T>(
  resource: 'targets' | 'recipients',
  params: URLSearchParams,
  signal: AbortSignal,
): Promise<Page<T>> {
  const token = localStorage.getItem('accessToken');
  let response: Response;
  try {
    response = await fetch(
      API_URL + '/gise-audiences/' + resource + '?' + params,
      {
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
        signal,
      },
    );
  } catch {
    throw new AudienceRequestError(
      'Gişe bağlantısı kurulamadı. Lütfen tekrar deneyiniz.',
      0,
    );
  }
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as {
      code?: string;
      message?: string;
    } | null;
    const serviceErrors: Record<string, string> = {
      'gise-audience-config':
        'PUS üzerinde Gişe bağlantısı yapılandırılmamış veya adres geçersiz.',
      'gise-audience-credentials':
        'Gişe API servis yetkilendirmesini kabul etmedi. Sunucu bağlantı ayarlarının kontrol edilmesi gerekiyor.',
      'gise-audience-core-route':
        'Gişe API hedef kitle adresi bulunamadı. Sunucu sürümünün kontrol edilmesi gerekiyor.',
      'gise-audience-index-not-ready':
        'Gişe hedef kitle indeksleri henüz hazır değil. Alıcı listesi, indeks kurulumu tamamlandığında yüklenebilir.',
    };
    const serviceError = error?.code && serviceErrors[error.code];
    if (serviceError)
      throw new AudienceRequestError(serviceError, response.status, false);
    if (
      response.status === 400 &&
      error?.message === 'Hedef türü geçersiz.' &&
      ['city', 'category'].includes(params.get('type') ?? '')
    ) {
      throw new AudienceRequestError(
        'Gişe API sürümü şehir ve kategori hedeflerini desteklemiyor.',
        400,
        false,
      );
    }
    const messages: Record<number, string> = {
      401: 'Oturum süreniz doldu. Lütfen yeniden giriş yapınız.',
      403: 'Gişe hedef kitlelerine erişim yetkiniz bulunmuyor.',
      404: 'PUS hedef kitle adresi bulunamadı. Sunucu sürümünün kontrol edilmesi gerekiyor.',
      429: 'Gişe şu anda başka bir sorgu işliyor veya istek sınırına ulaşıldı. Lütfen tekrar deneyiniz.',
    };
    throw new AudienceRequestError(
      messages[response.status] ||
        'Gişe verileri yüklenemedi. Lütfen tekrar deneyiniz.',
      response.status,
    );
  }
  try {
    const page: Page<T> = await response.json();
    if (
      !Array.isArray(page?.items) ||
      (page.nextCursor !== null && typeof page.nextCursor !== 'string')
    ) {
      throw new Error('Invalid audience page');
    }
    return page;
  } catch {
    throw new Error('Gişe yanıtı okunamadı. Lütfen tekrar deneyiniz.');
  }
}

export function useGiseAudience(channel: Channel) {
  const [selections, setSelections] = useState<Selection[]>([]);
  const [pending, setPending] = useState<Choice | null>(null);
  const [loadedCount, setLoadedCount] = useState(0);
  const [failure, setFailure] = useState<{
    load: AudienceLoad;
    message: string;
  } | null>(null);
  const request = useRef<{ key: string; controller: AbortController } | null>(
    null,
  );
  const dragged = useRef<Choice | null>(null);

  useEffect(() => () => request.current?.controller.abort(), []);

  const contacts = useMemo(
    () => [...new Set(selections.flatMap((item) => item.contacts))],
    [selections],
  );

  function reset() {
    request.current?.controller.abort();
    request.current = null;
    dragged.current = null;
    setPending(null);
    setLoadedCount(0);
    setFailure(null);
    setSelections([]);
  }

  async function select(
    choice: Choice,
    load: AudienceLoad = {
      choice,
      recipients: new Set(),
      cursor: null,
    },
  ) {
    const key = choiceKey(choice);
    if (
      request.current?.key === key ||
      selections.some((item) => choiceKey(item) === key)
    )
      return;
    request.current?.controller.abort();
    const controller = new AbortController();
    request.current = { controller, key };
    setPending(choice);
    setLoadedCount(load.recipients.size);
    setFailure(null);

    try {
      const params = new URLSearchParams({
        type: choice.type,
        id: choice.id,
        channel,
      });
      let consecutiveFailures = 0;
      while (!controller.signal.aborted) {
        if (load.cursor) params.set('cursor', load.cursor);
        let page: Page<Recipient>;
        try {
          page = await readPage<Recipient>(
            'recipients',
            params,
            controller.signal,
          );
        } catch (error) {
          if (controller.signal.aborted) return;
          if (
            !(error instanceof AudienceRequestError) ||
            !error.retryable ||
            ![0, 429, 502, 503, 504].includes(error.status) ||
            consecutiveFailures >= 4
          )
            throw error;
          await pause(750 * 2 ** consecutiveFailures);
          consecutiveFailures += 1;
          continue;
        }
        if (controller.signal.aborted) return;
        consecutiveFailures = 0;
        for (const recipient of page.items) {
          const value =
            channel === 'email' ? recipient.email : recipient.phoneNumber;
          if (value) load.recipients.add(value);
        }
        setLoadedCount(load.recipients.size);
        if (!page.nextCursor) {
          setSelections((items) => [
            ...items,
            { ...choice, contacts: [...load.recipients] },
          ]);
          return;
        }
        load.cursor = page.nextCursor;
        await pause(375);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setFailure({
          load,
          message:
            error instanceof Error ? error.message : 'Alıcılar yüklenemedi.',
        });
      }
    } finally {
      if (request.current?.controller === controller) {
        request.current = null;
        setPending(null);
      }
    }
  }

  return {
    contacts,
    selections,
    pending,
    loadedCount,
    failure,
    reset,
    select,
    dragged,
    remove: (choice: Choice) =>
      setSelections((items) =>
        items.filter((item) => choiceKey(item) !== choiceKey(choice)),
      ),
    dismiss: () => setFailure(null),
    retry: () => {
      if (failure) void select(failure.load.choice, failure.load);
    },
    cancel: () => {
      request.current?.controller.abort();
      request.current = null;
      setPending(null);
    },
  };
}

type Audience = ReturnType<typeof useGiseAudience>;

export function GiseAudienceCatalogue({
  audience,
  onSelect,
}: {
  audience: Audience;
  onSelect: (choice: Choice) => void;
}) {
  const [type, setType] = useState<AudienceType>('event');
  const [search, setSearch] = useState('');
  const [cursor, setCursor] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [items, setItems] = useState<Target[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          const params = new URLSearchParams({ type, q: search.trim() });
          if (cursor) params.set('cursor', cursor);
          const page = await readPage<Target>(
            'targets',
            params,
            controller.signal,
          );
          if (controller.signal.aborted) return;
          setItems((previous) =>
            cursor ? [...previous, ...page.items] : page.items,
          );
          setNextCursor(page.nextCursor);
        } catch (error) {
          if (!controller.signal.aborted)
            setError(
              error instanceof Error
                ? error.message
                : 'Gişe kataloğu yüklenemedi. Lütfen tekrar deneyiniz.',
            );
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      },
      cursor ? 0 : 300,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [type, search, cursor, attempt]);

  function resetPage() {
    setItems([]);
    setCursor(null);
    setNextCursor(null);
    setError('');
    setLoading(true);
    audience.dragged.current = null;
  }

  function startDrag(event: DragEvent<HTMLButtonElement>, choice: Choice) {
    audience.dragged.current = choice;
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData(
      'application/x-gise-audience',
      choiceKey(choice),
    );
  }

  return (
    <div className="space-y-3 min-w-0">
      <h3 className="text-sm font-medium text-gray-700">Mevcut Kampanyalar</h3>
      <div className="flex flex-wrap gap-1">
        {TARGET_TYPES.map((target) => (
          <button
            key={target.type}
            type="button"
            aria-pressed={type === target.type}
            className={
              'rounded-md px-2 py-1 text-xs ' +
              (type === target.type
                ? 'bg-purple-100 text-purple-800'
                : 'bg-gray-100 text-gray-700')
            }
            onClick={() => {
              if (type !== target.type) {
                resetPage();
                setType(target.type);
              }
            }}
          >
            {target.label}
          </button>
        ))}
      </div>
      <input
        type="search"
        aria-label="Gişe hedefi ara"
        placeholder="Hedef adı ile ara"
        maxLength={100}
        className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900"
        value={search}
        onChange={(event) => {
          resetPage();
          setSearch(event.target.value);
        }}
      />
      <div
        className="min-h-[260px] max-h-[260px] overflow-y-auto space-y-2 rounded-xl bg-gray-50 p-4"
        aria-busy={loading}
      >
        {items.map((item) => {
          const choice = { ...item, type };
          const key = choiceKey(choice);
          const selected = audience.selections.some(
            (selection) => choiceKey(selection) === key,
          );
          const pending =
            audience.pending !== null && choiceKey(audience.pending) === key;
          return (
            <button
              type="button"
              key={key}
              disabled={selected || pending}
              draggable={!selected && !pending}
              onDragStart={(event) => startDrag(event, choice)}
              onDragEnd={() => {
                audience.dragged.current = null;
              }}
              onClick={() => onSelect(choice)}
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white p-3 text-left text-sm disabled:opacity-60"
            >
              <span className="truncate">{item.name}</span>
              <span className="shrink-0 text-xs text-purple-700">
                {selected ? 'Eklendi' : pending ? 'Yükleniyor' : 'Ekle'}
              </span>
            </button>
          );
        })}
        {loading && (
          <p role="status" className="text-sm text-gray-500">
            Hedefler yükleniyor.
          </p>
        )}
        {error && (
          <div role="alert" className="text-sm text-red-700">
            <p>{error}</p>
            <button
              type="button"
              className="underline"
              onClick={() => {
                setError('');
                setLoading(true);
                setAttempt((value) => value + 1);
              }}
            >
              Yeniden dene
            </button>
          </div>
        )}
        {!loading && !error && items.length === 0 && (
          <p className="text-sm text-gray-500">Hedef bulunamadı.</p>
        )}
        {!loading && !error && nextCursor && (
          <button
            type="button"
            className="text-sm font-medium text-purple-700"
            onClick={() => {
              setLoading(true);
              setCursor(nextCursor);
            }}
          >
            Daha fazla göster
          </button>
        )}
      </div>
    </div>
  );
}

export function GiseAudienceSelections({ audience }: { audience: Audience }) {
  return (
    <>
      {audience.selections.map((item) => (
        <div
          key={choiceKey(item)}
          className="flex items-center justify-between gap-2 rounded-lg border border-green-200 bg-white p-3"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-gray-900">
              {item.name}
            </p>
            <p className="text-xs text-gray-500">
              {item.contacts.length.toLocaleString('tr-TR')} alıcı
            </p>
          </div>
          <button
            type="button"
            aria-label={item.name + ' hedefini kaldır'}
            onClick={() => audience.remove(item)}
            className="text-xs font-medium text-red-700"
          >
            Kaldır
          </button>
        </div>
      ))}
      {audience.pending && (
        <div className="flex items-center justify-between gap-2 text-sm text-gray-700">
          <span role="status">
            {audience.pending.name} alıcıları yükleniyor.
            {audience.loadedCount > 0 &&
              ' ' +
                audience.loadedCount.toLocaleString('tr-TR') +
                ' alıcı bulundu.'}
          </span>
          <button
            type="button"
            className="text-xs underline"
            onClick={audience.cancel}
          >
            İptal et
          </button>
        </div>
      )}
      {audience.failure && (
        <div role="alert" className="space-y-1 text-sm text-red-700">
          <p>
            {audience.failure.load.choice.name} · {audience.failure.message}
          </p>
          <button
            type="button"
            className="mr-3 underline"
            onClick={audience.retry}
          >
            Yeniden dene
          </button>
          <button
            type="button"
            className="underline"
            onClick={audience.dismiss}
          >
            Kaldır
          </button>
        </div>
      )}
    </>
  );
}
