'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  fetchBoundTemplateIds,
  type TemplateListTab,
} from '@/lib/transactionalTemplateIds';

type Template = {
  id: string;
  name: string;
  subject: string | null;
  description: string | null;
  htmlContent: string;
  cssContent: string | null;
  designJson?: { source?: string } | null;
  thumbnail: string | null;
  isActive: boolean;
  createdAt: string;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3005';
const isTemplate2 = (template: Template) => template.designJson?.source === 'template2';
const editHref = (template: Template) =>
  isTemplate2(template) ? `/panel/templates/sablon-2/${template.id}` : `/panel/templates/${template.id}`;

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [autoIds, setAutoIds] = useState<Set<string>>(() => new Set());
  const [listTab, setListTab] = useState<TemplateListTab>('marketing');
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState<string | null>(null);

  // İsim düzenleme state'leri
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [renaming, setRenaming] = useState(false);

  const fetchTemplates = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const [response, bound] = await Promise.all([
        fetch(`${API_URL}/templates`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
        fetchBoundTemplateIds(API_URL, token),
      ]);
      if (response.ok) {
        const data = await response.json();
        setTemplates(data);
      }
      setAutoIds(bound.mail);
    } catch (error) {
      console.error('Şablonlar yüklenirken hata:', error);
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

  const handleDelete = async (id: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch(`${API_URL}/templates/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      if (response.ok) {
        setTemplates(templates.filter(t => t.id !== id));
        setDeleteModal(null);
      }
    } catch (error) {
      console.error('Şablon silinirken hata:', error);
    }
  };

  // İsim düzenlemeyi başlat
  const startRename = (template: Template) => {
    setEditingId(template.id);
    setEditingName(template.name);
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingName('');
  };

  // İsmi kaydet
  const handleRename = async (id: string) => {
    const newName = editingName.trim();
    if (!newName) {
      alert('Şablon adı boş olamaz!');
      return;
    }
    const current = templates.find(t => t.id === id);
    if (current && current.name === newName) {
      cancelRename();
      return;
    }

    setRenaming(true);
    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch(`${API_URL}/templates/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newName }),
      });
      if (response.ok) {
        const updated = await response.json();
        setTemplates(prev => prev.map(t => (t.id === id ? { ...t, name: updated.name ?? newName } : t)));
        cancelRename();
      } else {
        alert('Şablon adı güncellenemedi!');
      }
    } catch (error) {
      console.error('Şablon adı güncellenirken hata:', error);
      alert('Bir hata oluştu!');
    } finally {
      setRenaming(false);
    }
  };

  const handleClone = async (id: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch(`${API_URL}/templates/${id}/clone`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      if (response.ok) {
        const cloned = await response.json();
        setTemplates(prev => [cloned, ...prev]);
      }
    } catch (error) {
      console.error('Şablon kopyalanırken hata:', error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Mail Şablonları</h1>
          <p className="text-sm text-gray-500 mt-1">
            Marketing kampanyaları ve Gişe otomatik bildirim şablonları
          </p>
        </div>
        <div className="flex items-center gap-3">
          {listTab === 'marketing' ? (
            <Link
              href="/panel/templates/sablon-2/new"
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#2b2973] to-[#4a3f9f] text-white text-sm font-semibold rounded-xl hover:shadow-lg hover:shadow-purple-500/25 transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Yeni şablon oluştur
            </Link>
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
          Gişe iade, iptal, erteleme bildirimlerine bağlı şablonlar. Bağlantı için Otomatik Bildirimler sayfasını kullanın.
        </p>
      ) : null}

      {/* Templates Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <svg className="animate-spin h-8 w-8 text-[#2b2973]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            {listTab === 'otomatik' ? 'Otomatik şablon yok' : 'Henüz marketing şablon yok'}
          </h3>
          <p className="text-gray-500 mb-6">
            {listTab === 'otomatik'
              ? 'Otomatik Bildirimler sayfasından şablon bağlandığında burada görünür.'
              : 'İlk mail şablonunuzu oluşturmak için başlayın'}
          </p>
          {listTab === 'marketing' ? (
            <div className="flex justify-center gap-3">
              <Link
                href="/panel/templates/sablon-2/new"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#2b2973] to-[#4a3f9f] text-white text-sm font-semibold rounded-xl hover:shadow-lg hover:shadow-purple-500/25 transition-all"
              >
                Yeni şablon oluştur
              </Link>
            </div>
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
          {filteredTemplates.map((template) => (
            <div key={template.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:border-[#2b2973]/40 hover:shadow-md transition-all group">
              {/* Thumbnail / Preview - HTML önizleme */}
              <div className="h-36 bg-white border-b border-gray-200 relative overflow-hidden">
                {template.htmlContent ? (
                  <iframe
                    srcDoc={(() => {
                      const previewCss = '<style>html,body{overflow:hidden !important;margin:0 !important;padding:0 !important;scrollbar-width:none !important;}::-webkit-scrollbar{display:none !important;}</style>';
                      const isFullHtml = template.htmlContent.trim().startsWith('<!DOCTYPE') || template.htmlContent.trim().toLowerCase().startsWith('<html');
                      if (isFullHtml) {
                        return template.htmlContent.includes('</head>')
                          ? template.htmlContent.replace('</head>', `${previewCss}</head>`)
                          : `${previewCss}${template.htmlContent}`;
                      }
                      return `<!DOCTYPE html><html><head><meta charset="utf-8">${previewCss}<style>${template.cssContent || ''}</style></head><body>${template.htmlContent}</body></html>`;
                    })()}
                    scrolling="no"
                    style={{
                      width: '640px',
                      height: '640px',
                      transform: 'translateX(-50%) scale(0.38)',
                      transformOrigin: 'top center',
                    }}
                    className="absolute top-0 left-1/2 border-0 overflow-hidden pointer-events-none"
                    title={template.name}
                    sandbox=""
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <svg className="w-9 h-9 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                )}
                {/* Hover overlay */}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 px-2">
                  <Link
                    href={editHref(template)}
                    className="px-2.5 py-1 bg-white text-gray-900 text-xs font-medium rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    Düzenle
                  </Link>
                  <button
                    onClick={() => handleClone(template.id)}
                    className="px-2.5 py-1 bg-blue-500 text-white text-xs font-medium rounded-lg hover:bg-blue-600 transition-colors"
                  >
                    Kopyala
                  </button>
                  <button
                    onClick={() => setDeleteModal(template.id)}
                    className="px-2.5 py-1 bg-red-500 text-white text-xs font-medium rounded-lg hover:bg-red-600 transition-colors"
                  >
                    Sil
                  </button>
                </div>
              </div>
              
              {/* Content */}
              <div className="p-3">
                <div className="flex items-center gap-1.5">
                  {editingId === template.id ? (
                    <input
                      type="text"
                      value={editingName}
                      autoFocus
                      disabled={renaming}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRename(template.id);
                        if (e.key === 'Escape') cancelRename();
                      }}
                      onBlur={() => handleRename(template.id)}
                      className="flex-1 min-w-0 px-2 py-0.5 border border-[#2b2973] rounded-lg text-xs font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#2b2973]/20"
                    />
                  ) : (
                    <h3 className="font-semibold text-sm text-gray-900 truncate flex-1 min-w-0">{template.name}</h3>
                  )}
                  {autoIds.has(template.id) ? (
                    <span className="shrink-0 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                      Otomatik
                    </span>
                  ) : null}
                  {isTemplate2(template) ? (
                    <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      Şablon 2
                    </span>
                  ) : null}
                  {editingId === template.id ? (
                    <button
                      onMouseDown={(e) => { e.preventDefault(); handleRename(template.id); }}
                      disabled={renaming}
                      title="Kaydet"
                      className="shrink-0 text-emerald-600 hover:text-emerald-700 disabled:opacity-50"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </button>
                  ) : (
                    <button
                      onClick={() => startRename(template)}
                      title="İsmi düzenle"
                      className="shrink-0 text-gray-400 hover:text-[#2b2973] transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1 truncate">{template.description || 'Açıklama yok'}</p>
                <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-gray-100">
                  <span className="text-[11px] text-gray-400">
                    {new Date(template.createdAt).toLocaleDateString('tr-TR')}
                  </span>
                  <Link
                    href={editHref(template)}
                    className="text-xs text-[#2b2973] font-medium hover:underline"
                  >
                    Düzenle →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete Modal */}
      {deleteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">Şablonu Sil</h3>
            <p className="text-gray-500 text-center text-sm mb-6">Bu şablonu silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.</p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteModal(null)}
                className="flex-1 px-4 py-2 border border-gray-200 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
              >
                İptal
              </button>
              <button
                onClick={() => handleDelete(deleteModal)}
                className="flex-1 px-4 py-2 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600 transition-colors"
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
