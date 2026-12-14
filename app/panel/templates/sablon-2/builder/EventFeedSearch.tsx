'use client';

/* eslint-disable @next/next/no-img-element */
import { useEffect, useId, useState } from 'react';
import { parseAspectRatio, recommendPartnerImage, type PartnerFeedEvent, type PartnerFeedImage } from '@/lib/partnerFeedImages';
import { useTemplate2Store } from './store';
import type { GalleryBlock, HeroBlock, ImageBlock, ProductBlock, TemplateBlock } from './types';

type Props = {
  className?: string;
  compact?: boolean;
} & (
  | { block: ImageBlock | HeroBlock | ProductBlock; imageId?: never }
  | { block: GalleryBlock; imageId: string }
);

const DEBOUNCE_MS = 300;

type SearchResult = { query: string; events: PartnerFeedEvent[]; error?: string };

function eventImages(event: PartnerFeedEvent): PartnerFeedImage[] {
  if (event.images?.length) return event.images;
  return event.image ? [{ kind: 'poster', src: event.image }] : [];
}

function updateImage(
  block: TemplateBlock,
  imageId: string | undefined,
  src: string,
  event?: PartnerFeedEvent,
): TemplateBlock {
  const images = event ? eventImages(event) : undefined;
  switch (block.type) {
    case 'image':
      return {
        ...block,
        content: {
          ...block.content,
          src,
          ...(event && { link: event.url, alt: event.name, partnerImages: images }),
        },
      };
    case 'hero':
    case 'product': {
      const eventContent = event && {
        buttonUrl: event.url,
        title: event.name,
        buttonText: block.content.buttonText || 'Satın Al',
        partnerImages: images,
      };
      return { ...block, content: { ...block.content, image: src, ...eventContent } } as HeroBlock | ProductBlock;
    }
    case 'gallery': {
      if (!block.content.images.some((image) => image.id === imageId)) return block;
      const galleryImages = block.content.images.map((image) => image.id === imageId ? {
        ...image,
        src,
        ...(event && {
          link: event.url,
          alt: event.name,
          buttonUrl: event.url,
          showButton: true,
          caption: image.caption?.trim() ? image.caption : event.name,
          partnerImages: images,
        }),
      } : image);
      const captionsEnabled = event
        ? galleryImages.slice(0, block.style.columns).some((image) => Boolean(image.caption?.trim()))
        : block.content.captionsEnabled;
      return { ...block, content: { ...block.content, images: galleryImages, captionsEnabled } };
    }
    default:
      return block;
  }
}

export default function EventFeedSearch({ block, imageId, className = '', compact = false }: Props) {
  const inputId = useId();
  const updateBlock = useTemplate2Store((state) => state.updateBlock);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<SearchResult>();
  const term = query.trim();
  const currentResult = result?.query === term ? result : undefined;
  const events = currentResult?.events ?? [];
  const loading = Boolean(term && !currentResult);
  const error = currentResult?.error;

  const imageField = block.type === 'gallery' ? block.content.images.find((image) => image.id === imageId) : block.content;
  const selectedSrc = imageField && ('src' in imageField ? imageField.src : imageField.image);
  const savedImages = imageField?.partnerImages;
  const choices = Array.isArray(savedImages) && savedImages.some((image) => image?.src === selectedSrc)
    ? savedImages.filter((image) => Boolean(image?.src))
    : [];
  const targetRatio = block.type === 'gallery'
    ? parseAspectRatio(block.style.imageAspectRatio) ?? block.style.cropAspect ?? 1
    : block.type === 'image' ? 4 / 5 : 16 / 9;
  const recommended = recommendPartnerImage(choices, targetRatio);
  const fontSize = compact ? 'text-[11px]' : 'text-xs';

  const selectImage = (src: string, event?: PartnerFeedEvent) => {
    if (!event && src === selectedSrc) return;
    updateBlock(block.id, (current) => current.type === block.type ? updateImage(current, imageId, src, event) : current);
  };

  useEffect(() => {
    if (!term) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/gise/partner-feed?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('feed-error');
        const data = (await response.json()) as { events?: PartnerFeedEvent[] };
        if (!controller.signal.aborted) {
          setResult({ query: term, events: Array.isArray(data.events) ? data.events : [] });
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ query: term, events: [], error: 'Etkinlikler yüklenemedi. Lütfen tekrar deneyiniz.' });
        }
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  return (
    <div
      className={`rounded-xl border border-gray-200 bg-white ${compact ? 'p-2' : 'p-3'} ${className}`}
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <label
        htmlFor={inputId}
        className={`mb-1 block font-semibold text-gray-600 ${compact ? 'text-[10px]' : 'text-xs'}`}
      >
        Etkinlik ara
      </label>
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(event) => {
          const value = event.target.value;
          if (value.trim() !== term) setResult(undefined);
          setQuery(value);
        }}
        placeholder="Etkinlik adı…"
        className={`w-full rounded-lg border border-gray-200 text-gray-900 outline-none focus:border-[#ae256c] ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-3 py-2 text-sm'
        }`}
        autoComplete="off"
      />
      {loading ? (
        <p className={`mt-1 text-gray-500 ${compact ? 'text-[10px]' : 'text-xs'}`}>Aranıyor…</p>
      ) : null}
      {error ? (
        <p className={`mt-1 text-red-500 ${compact ? 'text-[10px]' : 'text-xs'}`}>{error}</p>
      ) : null}
      {!loading && !error && term && events.length === 0 ? (
        <p className={`mt-1 text-gray-500 ${compact ? 'text-[10px]' : 'text-xs'}`}>Sonuç yok.</p>
      ) : null}
      {events.length > 0 ? (
        <ul className={`mt-1 space-y-1 overflow-y-auto ${compact ? 'max-h-36' : 'max-h-56'}`}>
          {events.map((event) => {
            const images = eventImages(event);
            const choice = images.find((image) => image.src === selectedSrc) ?? recommendPartnerImage(images, targetRatio);
            if (!choice) return null;

            return (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => {
                    selectImage(choice.src, event);
                    setQuery('');
                    setResult(undefined);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg text-left hover:bg-[#ae256c]/5 ${
                    compact ? 'px-1 py-1' : 'px-2 py-1.5'
                  }`}
                >
                  <img
                    src={choice.src}
                    alt=""
                    loading="lazy"
                    className={`shrink-0 rounded bg-gray-50 object-contain ${compact ? 'h-8 w-6' : 'h-10 w-8'}`}
                  />
                  <span
                    className={`line-clamp-2 font-medium text-gray-800 ${
                      compact ? 'text-[10px] leading-tight' : 'text-xs'
                    }`}
                  >
                    {event.name}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {choices.length > 0 && !term ? (
        <fieldset className="mt-2 min-w-0 space-y-1.5">
          <legend className={`pb-1 font-semibold text-gray-600 ${fontSize}`}>Etkinlik görseli</legend>
          {choices.map((image) => {
            const selected = image.src === selectedSrc;
            const dimensions = image.width && image.height ? `${image.width} × ${image.height} px` : image.aspectRatio;
            return (
              <button
                key={image.kind}
                type="button"
                aria-pressed={selected}
                onClick={() => selectImage(image.src)}
                className={`flex w-full items-center gap-2 rounded-lg border p-1.5 text-left ${compact ? 'flex-wrap' : ''} ${selected ? 'border-[#ae256c] bg-[#ae256c]/5' : 'border-gray-200 hover:bg-gray-50'}`}
              >
                <img src={image.src} alt="" className="h-8 w-8 shrink-0 rounded bg-gray-50 object-contain" />
                <span className={`min-w-0 text-gray-700 ${fontSize}`}>
                  <span className="block font-semibold">{image.kind === 'poster' ? 'Dikey afiş' : 'Yatay kart'}</span>
                  {dimensions ? <span className="block">{dimensions}</span> : null}
                  {image.src === recommended?.src && choices.length > 1 ? <span className="block text-[#ae256c]">Önerilen</span> : null}
                </span>
              </button>
            );
          })}
        </fieldset>
      ) : null}
    </div>
  );
}
