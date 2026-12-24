'use client';

import { useParams, useRouter } from 'next/navigation';
import { useFeed } from '../../api';
import { SavedPreview } from '../../InstagramPreview';
import Publications from '../../Publications';

export default function PreviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { feed, loadError } = useFeed();
  if (!feed) return <p role="status">{loadError || 'Yükleniyor…'}</p>;
  const post = feed.posts.find(item => item.id === id);
  if (!post) return <p>Yayın bulunamadı.</p>;

  return (
    <>
      <Publications />
      <SavedPreview post={post} username={feed.username} onClose={() => router.replace('/panel/marketing')} />
    </>
  );
}
