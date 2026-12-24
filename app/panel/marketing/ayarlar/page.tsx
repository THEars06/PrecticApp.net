'use client';

import { useState, type FormEvent } from 'react';
import { request, useFeed } from '../api';
import Link from 'next/link';

export type Account = {
  accountId: string;
  username: string;
  apiVersion: string;
  publicUrl: string;
};

export default function SettingsPage() {
  const { feed, setFeed, loadError } = useFeed();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const settings: Account = await request('/settings', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
          accountId: String(values.get('accountId')).trim(),
          token: String(values.get('token')).trim(),
          apiVersion: String(values.get('apiVersion')).trim(),
          publicUrl: String(values.get('publicUrl')).trim(),
        }),
      });
      setFeed(current => current && { ...current, settings, username: settings.username, configured: true });
      const input = form.elements.namedItem('token') as HTMLInputElement;
      input.value = '';
      setNotice('Instagram hesabı doğrulandı ve kaydedildi.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!feed) return <p role="status">{loadError || 'Yükleniyor…'}</p>;
  if (!feed.canEdit) return <p>Hesap ayarlarını yalnızca yöneticiler düzenleyebilir.</p>;
  const account = feed.settings;
  const input = 'mt-1 block w-full rounded-lg border border-gray-200 p-3 font-normal';
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/panel/marketing" aria-label="Gönderilere dön" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">←</Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Hesap Ayarları</h1>
          <p className="mt-0.5 text-sm text-gray-500">Instagram profesyonel hesap bağlantısı</p>
        </div>
      </div>
      <form onSubmit={submit} className="max-w-2xl rounded-2xl border border-gray-100 bg-white p-6">
      {account && <h2 className="mb-5 font-semibold">@{account.username}</h2>}
      <fieldset disabled={saving} className="grid gap-4 text-sm font-medium sm:grid-cols-2">
        <label>Instagram profesyonel hesap ID
          <input name="accountId" required inputMode="numeric" pattern="[0-9]+" defaultValue={account?.accountId} className={input} />
        </label>
        <label>Graph API sürümü
          <input name="apiVersion" required defaultValue={account?.apiVersion || 'v23.0'} className={input} />
        </label>
        <label className="sm:col-span-2">Instagram erişim anahtarı
          <input type="password" name="token" autoComplete="new-password" required={!account}
            placeholder={account ? 'Mevcut anahtarı korumak için boş bırakın' : 'Access Token'} className={input} />
        </label>
        <label className="sm:col-span-2">Herkese açık API adresi
          <input type="url" name="publicUrl" required placeholder="https://api.example.com"
            defaultValue={account?.publicUrl} className={input} />
          <span className="mt-1 block text-xs font-normal text-gray-500">Instagram medyayı bu HTTPS adresinden alır.</span>
        </label>
        <div className="flex gap-3 sm:col-span-2">
          <button type="submit" className="rounded-xl bg-gradient-to-r from-[#2b2973] to-[#4a3f9f] px-5 py-2.5 font-semibold text-white">
            {saving ? 'Kontrol ediliyor…' : 'Bağlantıyı doğrula ve kaydet'}
          </button>
          <Link href="/panel/marketing/olustur" className="px-3 py-2 text-gray-600">Gönderi oluştur</Link>
        </div>
      </fieldset>
      {notice && <p role="status" className="mt-3 text-sm text-green-700">{notice}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      </form>
    </div>
  );
}
