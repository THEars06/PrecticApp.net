export const blockGroups = [
  {
    label: 'Etkinlik ve Bilet',
    items: [
      { id: 'ticket-card', label: 'Bilet Satış Kartı' },
      { id: 'event-details', label: 'Etkinlik Bilgileri' },
      { id: 'hero', label: 'Tanıtım Başlığı' },
      { id: 'product', label: 'Ürün Kartı' },
      { id: 'coupon', label: 'İndirim Kodu' },
      { id: 'button', label: 'Buton' },
    ],
  },
  {
    label: 'İçerik',
    items: [
      { id: 'heading', label: 'Başlık' },
      { id: 'text', label: 'Metin' },
      { id: 'image', label: 'Görsel' },
      { id: 'gallery', label: 'Yan Yana Görseller' },
    ],
  },
  {
    label: 'Düzen',
    items: [
      { id: 'image-text', label: 'Görsel ve Metin' },
      { id: 'gallery-text', label: 'İki Görsel ve Metin' },
      { id: 'columns', label: 'İki Sütun' },
      { id: 'divider', label: 'Ayırıcı' },
      { id: 'spacer', label: 'Boşluk' },
    ],
  },
  {
    label: 'Marka ve İletişim',
    items: [
      { id: 'social', label: 'Sosyal Medya Bağlantıları' },
      { id: 'footer', label: 'E-posta Alt Bilgisi' },
    ],
  },
] as const;

export type PaletteBlockId = (typeof blockGroups)[number]['items'][number]['id'];

export function isPaletteBlockId(value: string): value is PaletteBlockId {
  return blockGroups.some((group) => group.items.some((item) => item.id === value));
}
