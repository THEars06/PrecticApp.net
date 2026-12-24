import { NextRequest, NextResponse } from 'next/server';
import { normalizeTr, parseAspectRatio, type PartnerFeedEvent, type PartnerFeedImage } from '@/lib/partnerFeedImages';

type RawFeedImage = {
  src?: string | null;
  width?: number | null;
  height?: number | null;
  aspectRatio?: string | null;
};

type RawFeedItem = {
  id?: string;
  eventId?: string;
  name?: string | null;
  image?: string | null;
  imageCard?: string | null;
  images?: {
    poster?: RawFeedImage;
    card?: RawFeedImage;
  };
  url?: string | null;
  isCancelled?: boolean;
};

const DEFAULT_CORE = 'https://core.gisekibris.com';
const DEFAULT_FEED_ID = 'ee5030b706d64fe2bdc9';
const FETCH_TIMEOUT_MS = 12_000;

function cleanString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readDimension(value: number | null | undefined): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function readImage(kind: PartnerFeedImage['kind'], image: RawFeedImage | undefined, fallback?: string | null): PartnerFeedImage | null {
  const src = cleanString(image?.src) || cleanString(fallback);
  if (!src) return null;

  const aspectRatio = cleanString(image?.aspectRatio);
  return {
    kind,
    src,
    width: readDimension(image?.width),
    height: readDimension(image?.height),
    aspectRatio: parseAspectRatio(aspectRatio) ? aspectRatio : undefined,
  };
}

function mapItem(item: RawFeedItem | null): PartnerFeedEvent | null {
  if (!item || item.isCancelled === true) return null;
  const id = String(item.id || item.eventId || '').trim();
  const name = String(item.name || '').trim();
  const url = String(item.url || '').trim();
  const poster = readImage('poster', item.images?.poster, item.image);
  const card = readImage('card', item.images?.card, item.imageCard);
  const images: PartnerFeedImage[] = [];
  if (poster) images.push(poster);
  if (card && card.src !== poster?.src) images.push(card);
  if (!id || !name || !url || !images.length) return null;
  return { id, name, image: images[0].src, images, url };
}

async function eventImage(image: PartnerFeedImage, signal: AbortSignal) {
  const url = new URL(image.src);
  if (url.origin !== 'https://img-cdn.gisekibris.com') {
    return NextResponse.json({ error: 'image-source' }, { status: 400 });
  }
  const response = await fetch(url, { signal, redirect: 'error', cache: 'no-store' });
  const type = response.headers.get('content-type')?.split(';')[0] || '';
  const limit = 10 * 1024 * 1024;
  if (!response.ok || !response.body || !['image/jpeg', 'image/png', 'image/webp'].includes(type)
      || Number(response.headers.get('content-length')) > limit) {
    return NextResponse.json({ error: 'image-invalid' }, { status: 422 });
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      return NextResponse.json({ error: 'image-size' }, { status: 413 });
    }
    chunks.push(value);
  }
  return new NextResponse(Buffer.concat(chunks), { headers: { 'Content-Type': type } });
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') || '').trim();
  const eventId = request.nextUrl.searchParams.get('eventId');
  const kind = request.nextUrl.searchParams.get('kind');
  if (!q && !eventId && request.nextUrl.searchParams.get('list') !== '1') {
    return NextResponse.json({ events: [] as PartnerFeedEvent[] });
  }

  const coreBase = (
    process.env.NEXT_PUBLIC_GISE_CORE_API_URL ||
    process.env.GISE_CORE_API_URL ||
    DEFAULT_CORE
  ).replace(/\/+$/, '');
  const feedId = (
    process.env.NEXT_PUBLIC_PES_PARTNER_FEED_ID ||
    process.env.PES_PARTNER_FEED_ID ||
    DEFAULT_FEED_ID
  ).trim();

  if (!feedId) {
    return NextResponse.json({ error: 'feed-id-missing' }, { status: 500 });
  }

  const feedUrl = `${coreBase}/partners/feed/${encodeURIComponent(feedId)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(feedUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      next: { revalidate: 60 },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: 'feed-upstream', status: response.status },
        { status: 502 },
      );
    }

    const raw = (await response.json()) as unknown;
    if (!Array.isArray(raw)) {
      return NextResponse.json({ error: 'feed-invalid' }, { status: 502 });
    }

    const items = (raw as (RawFeedItem | null)[])
      .map(mapItem)
      .filter((item): item is PartnerFeedEvent => !!item);
    if (eventId) {
      const image = items.find(item => item.id === eventId)?.images.find(item => item.kind === kind);
      if (!image) return NextResponse.json({ error: 'image-missing' }, { status: 404 });
      return await eventImage(image, controller.signal);
    }
    const needle = normalizeTr(q);
    const events = items
      .filter((item) => normalizeTr(item.name).includes(needle))
      .slice(0, q ? 40 : 100);

    return NextResponse.json(
      { events },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
        },
      },
    );
  } catch {
    return NextResponse.json({ error: 'feed-unreachable' }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
