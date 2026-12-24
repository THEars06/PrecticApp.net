'use client';

import { useParams } from 'next/navigation';
import PostComposer from '../../PostComposer';

export default function CreatePostTemplatePage() {
  const { template } = useParams<{ template: string }>();
  return <PostComposer initialTemplate={template} />;
}
