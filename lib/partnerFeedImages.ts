export type PartnerFeedImage = {
  kind: 'poster' | 'card';
  src: string;
  width?: number;
  height?: number;
  aspectRatio?: string;
};

export function normalizeTr(value: string): string {
  return value.trim().toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu, '');
}

export type PartnerFeedEvent = {
  id: string;
  name: string;
  image: string;
  images: PartnerFeedImage[];
  url: string;
};

export function parseAspectRatio(value?: string): number | undefined {
  const [width, height = '1', extra] = (value || '').split(/[:/]/);
  const ratio = Number(width) / Number(height);
  return extra === undefined && Number(width) > 0 && Number(height) > 0 && Number.isFinite(ratio) && ratio > 0
    ? ratio
    : undefined;
}

function imageAspectRatio(image: PartnerFeedImage) {
  if (image.width && image.height && image.width > 0 && image.height > 0) {
    return image.width / image.height;
  }
  return parseAspectRatio(image.aspectRatio) ?? (image.kind === 'poster' ? 4 / 5 : 344 / 194);
}

export function recommendPartnerImage(images: PartnerFeedImage[], targetRatio: number): PartnerFeedImage | undefined {
  let best: PartnerFeedImage | undefined;
  let bestDistance = Infinity;
  for (const image of images) {
    const distance = Math.abs(Math.log(imageAspectRatio(image) / targetRatio));
    if (distance < bestDistance) {
      best = image;
      bestDistance = distance;
    }
  }
  return best ?? images[0];
}
