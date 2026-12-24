import { useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import Modal from './Modal';
import type { Post } from './Publications';

type PreviewProps = {
  username?: string;
  caption: string;
  firstComment?: string | null;
  story?: boolean;
  onClose: () => void;
};

export default function InstagramPreview({
  username, caption, firstComment, story, onClose, children,
}: PreviewProps & { children: ReactNode }) {
  return (
    <Modal title="Instagram önizlemesi" onClose={onClose}>
      <div className="mx-auto max-w-[420px] text-sm">
        {username && <div className="flex items-center gap-2 px-4 py-3 font-semibold">
          <span className="flex size-8 items-center justify-center rounded-full bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 text-xs uppercase text-white">
            {username.slice(0, 2)}
          </span>
          @{username}
        </div>}
        {children}
        {!story && (
          <div className="space-y-3 px-4 py-4">
            {caption && <p className="whitespace-pre-wrap break-words">
              {username && <strong className="mr-1.5">{username}</strong>}{caption}
            </p>}
            {firstComment && <div className="border-t border-gray-100 pt-3">
              <p className="mb-1 text-xs text-gray-500">İlk yorum</p>
              <p className="whitespace-pre-wrap break-words">
                {username && <strong className="mr-1.5">{username}</strong>}{firstComment}
              </p>
            </div>}
          </div>
        )}
      </div>
    </Modal>
  );
}

export function SavedPreview({ post, username, onClose }: {
  post: Post; username?: string; onClose: () => void;
}) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let preview = '';
    async function getMedia() {
      try {
        const response = await fetch(api + '/preview/' + post.id, {
          headers: { Authorization: 'Bearer ' + localStorage.getItem('accessToken') },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const blob = await response.blob();
        if (!controller.signal.aborted) {
          preview = URL.createObjectURL(blob);
          setUrl(preview);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    getMedia();
    return () => {
      controller.abort();
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [post.id]);

  const story = post.template === 'story' || post.template === 'story-video';
  const video = post.template === 'reels' || post.template === 'story-video';
  return (
    <InstagramPreview username={username} caption={post.caption} firstComment={post.firstComment} story={story} onClose={onClose}>
      {!url ? <p role="status" className="p-5 text-center">{error ? 'Medya açılamadı.' : 'Medya yükleniyor…'}</p>
        : video
          ? <video src={url} className="mx-auto max-h-[58dvh] w-full object-contain" controls playsInline />
          // eslint-disable-next-line @next/next/no-img-element
          : <img src={url} alt="Paylaşım görseli" className="mx-auto max-h-[58dvh] w-full object-contain" />}
    </InstagramPreview>
  );
}
