import { useEffect, useRef, useState } from 'react';
import EventPicker from './EventPicker';

export default function MediaSlot({ file, slot, height, video, allowVideo, index, onChange }: {
  file?: File;
  slot: [number, number, number, number];
  height: number;
  video: boolean;
  allowVideo?: boolean;
  index: number;
  onChange?: (file: File) => void;
}) {
  const image = useRef<HTMLImageElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    const element = image.current ?? player.current;
    if (!file || !element) return;
    const url = URL.createObjectURL(file);
    element.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function select(selected: File) {
    onChange?.(selected);
    setPicking(false);
  }

  const [x, y, w, h] = slot;
  const playing = video || Boolean(file?.type.startsWith('video/'));
  const imagesOnly = !video && !allowVideo;
  const label = video ? 'Video yükle' : allowVideo ? 'Görsel veya video yükle' : 'Yükle';
  const accept = video
    ? 'video/mp4,video/quicktime'
    : allowVideo
      ? 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime'
      : 'image/jpeg,image/png,image/webp';
  const action = 'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-center text-[10px] font-semibold leading-tight text-[#2b2973] hover:bg-indigo-50 focus-within:bg-indigo-50';
  return (
    <>
      <div style={{ left: x / 10.8 + '%', top: y / height * 100 + '%',
        width: w / 10.8 + '%', height: h / height * 100 + '%' }}
        className="group absolute flex overflow-hidden bg-white">
        {file && (
          <div className="absolute inset-0">
            {playing ? <video ref={player} className="size-full object-cover" muted autoPlay loop playsInline controls={!onChange} />
              // eslint-disable-next-line @next/next/no-img-element
              : <img ref={image} className="size-full object-cover" alt={file.name} />}
          </div>
        )}
        {onChange && <div className={file
          ? 'absolute inset-x-0 bottom-0 flex min-h-11 bg-white/95 shadow-sm pointer-fine:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
          : 'flex w-full'}>
          <label className={action + ' cursor-pointer'}>
            <input type="file" className="sr-only" aria-label={label + ' ' + (index + 1)}
              accept={accept}
              onChange={event => {
                const selected = event.target.files?.[0];
                if (selected) select(selected);
                event.target.value = '';
              }} />
            {!file && <span aria-hidden="true" className="text-xl font-normal">↑</span>}
            {label}
          </label>
          {imagesOnly || (allowVideo && !playing) ? <button type="button" className={action + ' border-l border-gray-200'}
            onClick={() => setPicking(true)} aria-label={'Etkinlik seç ' + (index + 1)}>
            {!file && <span aria-hidden="true" className="text-xl font-normal">＋</span>}
            <span>Etkinlik seç</span>
          </button> : null}
        </div>}
      </div>
      {picking && <EventPicker ratio={w / h} onSelect={select} onClose={() => setPicking(false)} />}
    </>
  );
}
