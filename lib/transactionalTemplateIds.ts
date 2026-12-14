export type BoundTemplateIds = {
  mail: Set<string>;
  sms: Set<string>;
};

type BindingRow = {
  mailTemplateId?: string | null;
  smsTemplateId?: string | null;
};

/** Otomatik bildirimlere bağlı şablon ID'leri (iade / iptal / erteleme / davetiye). */
export async function fetchBoundTemplateIds(
  apiUrl: string,
  token: string | null,
): Promise<BoundTemplateIds> {
  const mail = new Set<string>();
  const sms = new Set<string>();
  if (!token) return { mail, sms };

  try {
    const response = await fetch(`${apiUrl}/transactional/bindings`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) return { mail, sms };
    const rows = (await response.json()) as BindingRow[];
    if (!Array.isArray(rows)) return { mail, sms };
    for (const row of rows) {
      const mailId = typeof row.mailTemplateId === 'string' ? row.mailTemplateId.trim() : '';
      const smsId = typeof row.smsTemplateId === 'string' ? row.smsTemplateId.trim() : '';
      if (mailId) mail.add(mailId);
      if (smsId) sms.add(smsId);
    }
  } catch {
    // liste yine marketing olarak gösterilir
  }
  return { mail, sms };
}

export type TemplateListTab = 'marketing' | 'otomatik';
