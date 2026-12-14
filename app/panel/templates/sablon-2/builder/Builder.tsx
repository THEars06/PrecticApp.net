'use client';

import { DndContext, DragEndEvent, DragOverlay, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import BlockPalette from './BlockPalette';
import Canvas from './Canvas';
import DeviceFrame, { MOBILE_PREVIEW_WIDTH } from './DeviceFrame';
import Inspector from './Inspector';
import { saveTemplate2, previewTemplate2 } from './api';
import { useTemplate2Store } from './store';
import { DeviceMode } from './types';
import { isPaletteBlockId } from './palette';
import { validateDesign, validateMeta } from './validators';
import { ImageUploadProvider } from './ImageUploadContext';

type Props = {
  templateId?: string;
  draftKey: string;
};

const editorPanels = [
  { id: 'blocks', label: 'Bloklar' },
  { id: 'design', label: 'Tasarım' },
  { id: 'settings', label: 'Ayarlar' },
] as const;

const previewDevices: { id: DeviceMode; label: string }[] = [
  { id: 'desktop', label: 'Masaüstü' },
  { id: 'mobile', label: 'Mobil' },
];

export default function Builder({ templateId, draftKey }: Props) {
  const router = useRouter();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const meta = useTemplate2Store((state) => state.meta);
  const setMeta = useTemplate2Store((state) => state.setMeta);
  const design = useTemplate2Store((state) => state.design);
  const addBlock = useTemplate2Store((state) => state.addBlock);
  const moveBlock = useTemplate2Store((state) => state.moveBlock);
  const undo = useTemplate2Store((state) => state.undo);
  const redo = useTemplate2Store((state) => state.redo);
  const device = useTemplate2Store((state) => state.deviceMode);
  const setDevice = useTemplate2Store((state) => state.setDeviceMode);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<{ html: string; device: DeviceMode } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [editorPanel, setEditorPanel] = useState<(typeof editorPanels)[number]['id']>('design');
  const [draggedBlock, setDraggedBlock] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [infoModal, setInfoModal] = useState(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    setDirty(true);
    localStorage.setItem(draftKey, JSON.stringify({ meta, design }));
  }, [meta, design, draftKey]);

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const handleDragEnd = (event: DragEndEvent) => {
    setDraggedBlock(null);
    const activeId = String(event.active.id);
    const overId = event.over ? String(event.over.id) : null;
    if (!overId) return;

    if (activeId.startsWith('palette:')) {
      const type = activeId.replace('palette:', '');
      if (!isPaletteBlockId(type)) return;
      addBlock(type, overId === 'canvas' ? undefined : overId);
      return;
    }

    if (overId !== 'canvas') moveBlock(activeId, overId);
  };

  const handleSave = async () => {
    setError('');
    const metaError = validateMeta(meta);
    const designError = validateDesign(design);
    if (metaError || designError) {
      setError(metaError || designError || '');
      return;
    }

    setSaving(true);
    try {
      await saveTemplate2({ id: templateId, meta, design });
      localStorage.removeItem(draftKey);
      setDirty(false);
      router.push('/panel/templates');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Şablon kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = async () => {
    setError('');
    const designError = validateDesign(design);
    if (designError) {
      setError(designError);
      return;
    }

    const previewDevice = window.matchMedia('(max-width: 639px)').matches ? 'mobile' : device;
    setPreviewing(true);
    try {
      setPreview({ html: await previewTemplate2(design), device: previewDevice });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Önizleme oluşturulamadı.');
    } finally {
      setPreviewing(false);
    }
  };

  return (
    <ImageUploadProvider>
    <div className="flex h-[calc(100dvh-180px)] min-h-[480px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm xl:min-h-[560px]">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-white p-2 sm:px-4">
        <button
          type="button"
          onClick={() => setInfoModal(true)}
          className="group flex min-w-0 max-w-full items-center gap-2 rounded-lg px-2 py-1 text-left hover:bg-gray-50"
          title="Mail bilgilerini düzenle"
        >
          <div className="min-w-0 break-words">
            <div className="text-sm font-bold text-gray-900">{meta.name || 'Şablon 2'}</div>
            <div className="text-xs text-gray-500">{meta.subject || 'Konu girilmedi'}</div>
          </div>
          <svg className="h-4 w-4 text-gray-400 group-hover:text-[#ae256c]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={undo} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50">
            Geri Al
          </button>
          <button type="button" onClick={redo} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50">
            İleri Al
          </button>
          <button
            type="button"
            onClick={() => setDevice(device === 'desktop' ? 'mobile' : 'desktop')}
            className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            {device === 'desktop' ? 'Mobil Düzen' : 'Masaüstü Düzen'}
          </button>
          <button
            type="button"
            onClick={handlePreview}
            disabled={previewing}
            className="rounded-lg border border-[#ae256c] px-3 py-2 text-xs font-semibold text-[#ae256c] hover:bg-purple-50 disabled:opacity-50"
          >
            {previewing ? 'Hazırlanıyor' : 'E-posta Önizleme'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg bg-[#ae256c] px-4 py-2 text-xs font-bold text-white hover:bg-[#8a1d56] disabled:opacity-50"
          >
            {saving ? 'Kaydediliyor' : 'Kaydet'}
          </button>
        </div>
      </div>

      {error ? <div className="shrink-0 border-b border-red-100 bg-red-50 px-4 py-2 text-sm text-red-600">{error}</div> : null}

      <div className="grid shrink-0 grid-cols-3 gap-1 border-b border-gray-200 p-2 xl:hidden" role="group" aria-label="Düzenleyici bölümleri">
        {editorPanels.map((panel) => (
          <button
            key={panel.id}
            type="button"
            aria-pressed={editorPanel === panel.id}
            onClick={() => setEditorPanel(panel.id)}
            className={`rounded-lg px-2 py-2 text-xs font-semibold ${editorPanel === panel.id ? 'bg-purple-50 text-[#ae256c]' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            {panel.label}
          </button>
        ))}
      </div>

      <DndContext
        sensors={sensors}
        onDragStart={({ active }) => setDraggedBlock(active.data.current?.label ?? null)}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setDraggedBlock(null)}
      >
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden xl:grid-cols-[260px_minmax(0,1fr)_320px]">
          <div className={`min-h-0 min-w-0 xl:block ${editorPanel === 'blocks' ? '' : 'hidden'}`}>
            <BlockPalette onAdd={(type) => {
              addBlock(type);
              setEditorPanel('design');
            }} />
          </div>
          <div className={`min-h-0 min-w-0 xl:block ${editorPanel === 'design' ? '' : 'hidden'}`}>
            <DeviceFrame device={device}>
              <Canvas />
            </DeviceFrame>
          </div>
          <div className={`min-h-0 min-w-0 xl:block ${editorPanel === 'settings' ? '' : 'hidden'}`}>
            <Inspector />
          </div>
        </div>
        <DragOverlay dropAnimation={null}>
          {draggedBlock ? (
            <div className="rounded-lg border border-purple-200 bg-white px-3 py-2.5 text-sm font-medium text-gray-800 shadow-lg">
              {draggedBlock}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {infoModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <h3 className="text-base font-bold text-gray-900">Mail Bilgileri</h3>
              <button type="button" onClick={() => setInfoModal(false)} className="rounded-lg px-2 py-1 text-sm text-gray-500 hover:bg-gray-100">
                Kapat
              </button>
            </div>
            <div className="space-y-4 p-5">
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">Şablon Adı *</span>
                <input
                  value={meta.name}
                  onChange={(event) => setMeta({ name: event.target.value })}
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-900 outline-none focus:border-[#ae256c]"
                  placeholder="Örn: Mayıs Kampanyası"
                  autoFocus
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">Mail Başlığı</span>
                <input
                  value={meta.subject}
                  onChange={(event) => setMeta({ subject: event.target.value })}
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-900 outline-none focus:border-[#ae256c]"
                  placeholder="Örn: Sana özel fırsatlar"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">Mail Şablonu Açıklaması</span>
                <textarea
                  value={meta.description}
                  onChange={(event) => setMeta({ description: event.target.value })}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-900 outline-none focus:border-[#ae256c]"
                  placeholder="Mail şablonunun açıklaması..."
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-200 px-5 py-4">
              <button
                type="button"
                onClick={() => setInfoModal(false)}
                className="rounded-xl bg-[#ae256c] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#8a1d56]"
              >
                Tamam
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {preview ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="template2-preview-title"
            className="flex h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="shrink-0 border-b border-gray-200 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="template2-preview-title" className="text-sm font-bold text-gray-900">E-posta Önizleme</h3>
                <button type="button" onClick={() => setPreview(null)} className="rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-gray-100">
                  Kapat
                </button>
              </div>
              <div className="mt-2 inline-flex gap-1 rounded-lg bg-gray-100 p-1" role="group" aria-label="Önizleme görünümü">
                {previewDevices.map((viewport) => (
                  <button
                    key={viewport.id}
                    type="button"
                    aria-pressed={preview.device === viewport.id}
                    onClick={() => setPreview({ ...preview, device: viewport.id })}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold ${preview.device === viewport.id ? 'bg-white text-[#ae256c] shadow-sm' : 'text-gray-600 hover:bg-gray-50'}`}
                  >
                    {viewport.label}
                  </button>
                ))}
              </div>
            </div>
            <div className={`min-h-0 flex-1 overflow-auto ${preview.device === 'mobile' ? 'flex justify-center bg-slate-100 sm:p-3' : ''}`}>
              <iframe
                title="E-posta Önizleme"
                srcDoc={preview.html}
                className={`block h-full w-full border-0 bg-white ${preview.device === 'mobile' ? 'sm:rounded-xl sm:shadow-sm' : 'min-w-[800px]'}`}
                style={preview.device === 'mobile' ? { maxWidth: MOBILE_PREVIEW_WIDTH } : undefined}
                sandbox="allow-same-origin allow-popups allow-top-navigation-by-user-activation"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
    </ImageUploadProvider>
  );
}
