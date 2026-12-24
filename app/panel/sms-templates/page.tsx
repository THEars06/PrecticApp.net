'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  fetchBoundTemplateIds,
  type TemplateListTab,
} from '@/lib/transactionalTemplateIds';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3005';
const SMS_MAX_CHARS = 480;

const PLACEHOLDERS = [
  { key: '{{fullName}}', label: 'Ad Soyad' },
  { key: '{{firstName}}', label: 'Ad' },
  { key: '{{email}}', label: 'E-posta' },
  { key: '{{phoneNumber}}', label: 'Telefon' },
  { key: '{{eventName}}', label: 'Etkinlik' },
  { key: '{{eventDate}}', label: 'Tarih' },
  { key: '{{eventVenue}}', label: 'Mekan' },
  { key: '{{pnr}}', label: 'PNR' },
  { key: '{{amount}}', label: 'Tutar' },
  { key: '{{currency}}', label: 'Para birimi' },
] as const;

type SmsTemplate = {
  id: string;
  name: string;
  description: string | null;
  textContent: string;
  isActive: boolean;
  createdAt: string;
};

function personalizePreview(text: string) {
  return text
    .replace(/\{\{\s*fullName\s*\}\}/gi, 'Ahmet Yılmaz')
    .replace(/\{\{\s*firstName\s*\}\}/gi, 'Ahmet')
    .replace(/\{\{\s*email\s*\}\}/gi, 'ahmet@mail.com')
    .replace(/\{\{\s*phoneNumber\s*\}\}/gi, '905551234567');
}

export default function SmsTemplatesPage() {
  const [templates, setTemplates] = useState<SmsTemplate[]>([]);
  const [autoIds, setAutoIds] = useState<Set<string>>(() => new Set());
  const [listTab, setListTab] = useState<TemplateListTab>('marketing');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SmsTemplate | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [textContent, setTextContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const [res, bound] = await Promise.all([
        fetch(`${API_URL}/sms/templates/all`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetchBoundTemplateIds(API_URL, token),
      ]);
      if (res.ok) setTemplates(await res.json());
      setAutoIds(bound.sms);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const filteredTemplates = useMemo(() => {
    if (listTab === 'otomatik') {
      return templates.filter((t) => autoIds.has(t.id));
    }
    return templates.filter((t) => !autoIds.has(t.id));
  }, [templates, autoIds, listTab]);

  const marketingCount = templates.filter((t) => !autoIds.has(t.id)).length;
  const otomatikCount = templates.filter((t) => autoIds.has(t.id)).length;

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setTextContent('');
    setModalOpen(true);
  };

  const openEdit = (t: SmsTemplate) => {
    setEditing(t);
    setName(t.name);
    setDescription(t.description || '');
    setTextContent(t.textContent);
    setModalOpen(true);
  };

  const insertPlaceholder = (token: string) => {
    const el = textareaRef.current;
    if (!el) {
      setTextContent((prev) => prev + token);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next =
      textContent.slice(0, start) + token + textContent.slice(end);
    if (next.length > SMS_MAX_CHARS) return;
    setTextContent(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSave = async () => {
    if (!name.trim() || !textContent.trim()) return;
    if (textContent.length > SMS_MAX_CHARS) return;
    setSaving(true);
    try {
      const token = localStorage.getItem('accessToken');
      const body = {
        name: name.trim(),
        description: description.trim() || undefined,
        textContent,
      };
      const url = editing
        ? `${API_URL}/sms/templates/${editing.id}`
        : `${API_URL}/sms/templates`;
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setModalOpen(false);
        fetchTemplates();
      } else {
        const err = await res.json();
        alert(err.message || 'Kayıt başarısız');
      }
    } catch (e: any) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/sms/templates/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setDeleteId(null);
        fetchTemplates();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const previewLen = personalizePreview(textContent).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">SMS Şablonları</h1>
          <p className="text-sm text-gray-500 mt-1">
            Düz metin şablonları — {'{{fullName}}'}, {'{{email}}'} vb.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {listTab === 'marketing' ? (
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#2b2973] to-[#4a3f9f] text-white text-sm font-semibold rounded-xl hover:shadow-lg hover:shadow-purple-500/25 transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Yeni şablon oluştur
            </button>
          ) : (
            <Link
              href="/panel/otomatik-bildirimler"
              className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-800 text-sm font-medium rounded-xl hover:bg-gray-50 transition-all"
            >
              Otomatik Bildirimler
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setListTab('marketing')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            listTab === 'marketing'
              ? 'bg-[#2b2973] text-white'
              : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          Marketing ({marketingCount})
        </button>
        <button
          type="button"
          onClick={() => setListTab('otomatik')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            listTab === 'otomatik'
              ? 'bg-[#2b2973] text-white'
              : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          Otomatik ({otomatikCount})
        </button>
      </div>
      {listTab === 'otomatik' ? (
        <p className="text-xs text-gray-500 -mt-3">
          Gişe iade, iptal, erteleme ve davetiye bildirimlerine bağlı SMS şablonları.
        </p>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <svg className="animate-spin h-8 w-8 text-[#2b2973]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            {listTab === 'otomatik' ? 'Otomatik şablon yok' : 'Henüz marketing şablon yok'}
          </h3>
          <p className="text-gray-500 mb-6">
            {listTab === 'otomatik'
              ? 'Otomatik Bildirimler sayfasından şablon bağlandığında burada görünür.'
              : 'İlk SMS şablonunuzu oluşturmak için başlayın'}
          </p>
          {listTab === 'marketing' ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#2b2973] to-[#4a3f9f] text-white text-sm font-semibold rounded-xl hover:shadow-lg hover:shadow-purple-500/25 transition-all"
            >
              Yeni şablon oluştur
            </button>
          ) : (
            <Link
              href="/panel/otomatik-bildirimler"
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#2b2973] text-white text-sm font-medium rounded-lg hover:bg-[#1e1e5c] transition-colors"
            >
              Otomatik Bildirimler
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filteredTemplates.map((t) => (
            <div
              key={t.id}
              className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:border-[#2b2973]/40 hover:shadow-md transition-all group flex flex-col"
            >
              {/* SMS Önizleme Alanı */}
              <div className="h-36 bg-gradient-to-br from-gray-50 to-gray-100 border-b border-gray-200 relative overflow-hidden p-3">
                {t.textContent ? (
                  <div className="h-full overflow-hidden rounded-xl rounded-bl-sm bg-white border border-gray-200/80 px-2.5 py-2 shadow-xs">
                    <p className="text-[11px] leading-relaxed text-gray-700 whitespace-pre-wrap break-words line-clamp-5">
                      {t.textContent}
                    </p>
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <svg className="w-9 h-9 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                  </div>
                )}

                {/* Hover overlay */}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 px-2">
                  <button
                    type="button"
                    onClick={() => openEdit(t)}
                    className="px-2.5 py-1 bg-white text-gray-900 text-xs font-medium rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteId(t.id)}
                    className="px-2.5 py-1 bg-red-500 text-white text-xs font-medium rounded-lg hover:bg-red-600 transition-colors"
                  >
                    Sil
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="p-3 flex-1 flex flex-col">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-semibold text-sm text-gray-900 truncate flex-1 min-w-0">
                    {t.name}
                  </h3>
                  {autoIds.has(t.id) ? (
                    <span className="shrink-0 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                      Otomatik
                    </span>
                  ) : null}
                  {!t.isActive && (
                    <span className="shrink-0 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
                      Pasif
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1 truncate">
                  {t.description || 'Açıklama yok'}
                </p>
                <div className="flex items-center justify-between mt-auto pt-2.5 mt-2.5 border-t border-gray-100">
                  <span className="text-[11px] text-gray-400">
                    {t.textContent.length}/{SMS_MAX_CHARS} kr
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(t)}
                    className="text-xs text-[#2b2973] font-medium hover:underline"
                  >
                    Düzenle →
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto text-black">
            <h2 className="text-lg font-bold text-black">
              {editing ? 'Şablon Düzenle' : 'Yeni SMS Şablonu'}
            </h2>
            <div>
              <label className="text-xs text-gray-600">İsim</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"
                style={{ color: '#000' }}
              />
            </div>
            <div>
              <label className="text-xs text-gray-600">Açıklama</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"
                style={{ color: '#000' }}
              />
            </div>
            <div>
              <label className="text-xs text-gray-600">Metin</label>
              <div className="flex flex-wrap gap-1.5 mt-1 mb-2">
                {PLACEHOLDERS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => insertPlaceholder(p.key)}
                    className="px-2 py-1 text-xs rounded-md bg-indigo-50 text-[#2b2973] border border-indigo-100"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <textarea
                ref={textareaRef}
                value={textContent}
                onChange={(e) => {
                  if (e.target.value.length <= SMS_MAX_CHARS) {
                    setTextContent(e.target.value);
                  }
                }}
                rows={5}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm font-mono bg-white"
                style={{ color: '#000' }}
              />
              <div className="flex justify-between text-xs mt-1">
                <span
                  className={
                    textContent.length > SMS_MAX_CHARS
                      ? 'text-red-600'
                      : 'text-gray-500'
                  }
                >
                  Ham: {textContent.length}/{SMS_MAX_CHARS}
                </span>
                <span
                  className={
                    previewLen > SMS_MAX_CHARS ? 'text-red-600' : 'text-gray-500'
                  }
                >
                  Örnek render: {previewLen}/{SMS_MAX_CHARS}
                </span>
              </div>
            </div>
            {textContent && (
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs text-gray-600 mb-1">Önizleme</p>
                <p className="text-sm whitespace-pre-wrap" style={{ color: '#000' }}>
                  {personalizePreview(textContent)}
                </p>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-3 py-2 text-sm border rounded-lg text-black"
              >
                İptal
              </button>
              <button
                type="button"
                disabled={saving || !name.trim() || !textContent.trim()}
                onClick={handleSave}
                className="px-3 py-2 text-sm rounded-lg bg-[#2b2973] text-white disabled:opacity-40"
              >
                {saving ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4">
            <p className="font-medium text-gray-900">Şablon silinsin mi?</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteId(null)}
                className="px-3 py-2 text-sm border rounded-lg"
              >
                İptal
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deleteId)}
                className="px-3 py-2 text-sm rounded-lg bg-red-600 text-white"
              >
                Sil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
