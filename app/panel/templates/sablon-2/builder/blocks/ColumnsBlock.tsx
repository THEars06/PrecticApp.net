'use client';

import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { ColumnsBlock as ColumnsBlockType, TemplateBlock } from '../types';
import { useTemplate2Store } from '../store';
import BlockFrame from './BlockFrame';
import HeadingBlock from './HeadingBlock';
import TextBlock from './TextBlock';
import ImageBlock from './ImageBlock';
import GalleryBlock from './GalleryBlock';
import ButtonBlock from './ButtonBlock';
import CouponBlock from './CouponBlock';
import FooterBlock from './FooterBlock';
import ProductBlock from './ProductBlock';
import SocialBlock from './SocialBlock';
import HeroBlock from './HeroBlock';
import DividerBlock from './DividerBlock';
import SpacerBlock from './SpacerBlock';

function renderNested(block: TemplateBlock) {
  switch (block.type) {
    case 'heading':
      return <HeadingBlock key={block.id} block={block} />;
    case 'text':
      return <TextBlock key={block.id} block={block} />;
    case 'image':
      return <ImageBlock key={block.id} block={block} />;
    case 'gallery':
      return <GalleryBlock key={block.id} block={block} />;
    case 'hero':
      return <HeroBlock key={block.id} block={block} />;
    case 'button':
      return <ButtonBlock key={block.id} block={block} />;
    case 'coupon':
      return <CouponBlock key={block.id} block={block} />;
    case 'footer':
      return <FooterBlock key={block.id} block={block} />;
    case 'product':
      return <ProductBlock key={block.id} block={block} />;
    case 'social':
      return <SocialBlock key={block.id} block={block} />;
    case 'divider':
      return <DividerBlock key={block.id} block={block} />;
    case 'spacer':
      return <SpacerBlock key={block.id} block={block} />;
    case 'columns':
      return <ColumnsBlock key={block.id} block={block} />;
  }
}

export default function ColumnsBlock({ block }: { block: ColumnsBlockType }) {
  const device = useTemplate2Store((state) => state.deviceMode);
  const leftWidth = block.style.leftWidth ?? 50;
  return (
    <BlockFrame id={block.id} label="İki Sütun" backgroundColor={block.style.blockBg}>
      <div
        className="grid gap-3"
        style={{
          gap: block.style.gap,
          padding: block.style.padding,
          gridTemplateColumns: device === 'mobile'
            ? 'minmax(0, 1fr)'
            : `minmax(0, ${leftWidth}fr) minmax(0, ${100 - leftWidth}fr)`,
        }}
      >
        {[block.content.left, block.content.right].map((children, index) => (
          <div key={index} className="min-w-0 rounded-xl border border-dashed border-gray-200 bg-gray-50 p-1 sm:p-2">
            <SortableContext items={children.map((child) => child.id)} strategy={verticalListSortingStrategy}>
              {children.map(renderNested)}
            </SortableContext>
          </div>
        ))}
      </div>
    </BlockFrame>
  );
}
