/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react';
import { normalizeTr, recommendPartnerImage, type PartnerFeedEvent, type PartnerFeedImage } from '@/lib/partnerFeedImages';
import Modal from './Modal';

const feedUrl = '/api/gise/partner-feed';

export default function EventPicker({ ratio, onSelect, onClose }: {
  ratio: number;
  onSelect: (file: File) => void;
  onClose: () => void;
}) {
  const [events, setEvents] = useState<PartnerFeedEvent[]>();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<PartnerFeedEvent>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = await fetch(feedUrl + '?list=1', { signal: controller.signal });
        if (!result.ok) throw new Error();
        const data = await result.json();
        setEvents(data.events);
      } catch {
        if (!controller.signal.aborted) setError('Etkinlikler yüklenemedi. Tekrar deneyin.');
      }
    }
    load();
    return () => controller.abort();
  }, []);

  async function select(event: PartnerFeedEvent, image: PartnerFeedImage) {
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams({ eventId: event.id, kind: image.kind });
      const response = await fetch(feedUrl + '?' + params);
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type.split('/')[1];
      onSelect(new File([blob], event.name + '.' + extension, { type: blob.type }));
    } catch {
      setError('Etkinlik görseli alınamadı. Başka bir görsel seçin veya tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  }

  const matches = events?.filter(item => normalizeTr(item.name).includes(normalizeTr(query)));
  return (
    <Modal title="Etkinlik seç" onClose={onClose}>
      <div className="space-y-4 p-5">
        {selected ? (
          <>
            <button type="button" className="text-sm font-medium text-[#2b2973]" disabled={busy}
              onClick={() => { setSelected(undefined); setError(''); }}>← Etkinlikler</button>
            <h3 className="font-semibold">{selected.name}</h3>
            <div className="grid grid-cols-2 gap-3">
              {selected.images.map(image => (
                <button key={image.kind} type="button" disabled={busy}
                  onClick={() => select(selected, image)}
                  className="rounded-xl border border-gray-200 p-3 text-sm hover:border-[#2b2973]">
                  <img src={image.src} alt="" className="h-40 w-full object-contain" />
                  <span className="mt-2 block font-medium">{image.kind === 'poster' ? 'Dikey afiş' : 'Yatay kart'}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <input type="search" aria-label="Etkinlik ara" placeholder="Etkinlik adı ara" value={query}
              onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}
              onChange={event => setQuery(event.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" />
            <div className="max-h-[55dvh] divide-y divide-gray-100 overflow-y-auto">
              {matches?.map(item => (
                <button type="button" key={item.id} onClick={() => setSelected(item)}
                  className="flex w-full items-center gap-3 rounded-lg p-2 text-left text-sm font-medium hover:bg-gray-50">
                  <img src={recommendPartnerImage(item.images, ratio)?.src} alt="" loading="lazy"
                    className="h-16 w-12 shrink-0 rounded-md object-cover" />
                  {item.name}
                </button>
              ))}
              {matches?.length === 0 && <p className="py-4 text-sm text-gray-500">Etkinlik bulunamadı.</p>}
            </div>
          </>
        )}
        <p role="status" className={error ? 'text-sm text-red-700' : 'text-sm text-gray-500'}>
          {error || (busy ? 'Görsel yükleniyor…' : !events ? 'Etkinlikler yükleniyor…' : '')}
        </p>
      </div>
    </Modal>
  );
}
