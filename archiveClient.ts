import type { NewsArticle } from '../types/news';

export interface WaybackCapture {
  timestamp: string;
  originalUrl: string;
  archiveUrl: string;
  mimeType: string;
  statusCode: string;
  formattedDate: string;
}

export interface ArchiveOrgItem {
  identifier: string;
  title: string;
  date: string;
  mediatype: string;
  detailsUrl: string;
  downloadUrl: string;
}

export interface ArchiveStatusSummary {
  wpBaseUrl: string;
  hasWpAuth: boolean;
  hasWebhookSecret: boolean;
  hasArchiveOrgKeys: boolean;
  autoArchiveEnabled: boolean;
  lastLiveSyncAt: string;
  lastArchiveSyncAt: string | null;
}

export function buildArchiveItemIdentifier(dateStr: string): string {
  const cleanDate = dateStr.replace(/[^0-9-]/g, '').slice(0, 10) || new Date().toISOString().slice(0, 10);
  return `dainikjahan-edition-${cleanDate}`.toLowerCase();
}

export function buildWaybackSnapshotUrl(timestamp: string, originalUrl: string): string {
  const cleanTs = timestamp.replace(/[^0-9]/g, '');
  return `https://web.archive.org/web/${cleanTs}/${originalUrl}`;
}

export function buildArchiveDetailsUrl(identifier: string): string {
  return `https://archive.org/details/${encodeURIComponent(identifier)}`;
}

export function formatWaybackTimestamp(ts: string): string {
  if (!/^\d{14}$/.test(ts)) return ts;
  const y = ts.slice(0, 4);
  const m = ts.slice(4, 6);
  const d = ts.slice(6, 8);
  const hh = ts.slice(8, 10);
  const mm = ts.slice(10, 12);
  return `${y}-${m}-${d} ${hh}:${mm} UTC`;
}

export function parseCdxRows(rows: unknown): WaybackCapture[] {
  if (!Array.isArray(rows) || rows.length <= 1) return [];
  const header = rows[0];
  if (!Array.isArray(header)) return [];

  const tsIdx = header.indexOf('timestamp');
  const origIdx = header.indexOf('original');
  const mimeIdx = header.indexOf('mimetype');
  const statusIdx = header.indexOf('statuscode');

  const results: WaybackCapture[] = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const timestamp = String(row[tsIdx >= 0 ? tsIdx : 1] || '');
    const originalUrl = String(row[origIdx >= 0 ? origIdx : 2] || '');
    const mimeType = String(row[mimeIdx >= 0 ? mimeIdx : 3] || 'text/html');
    const statusCode = String(row[statusIdx >= 0 ? statusIdx : 4] || '200');
    if (!timestamp || !originalUrl) continue;

    results.push({
      timestamp,
      originalUrl,
      archiveUrl: buildWaybackSnapshotUrl(timestamp, originalUrl),
      mimeType,
      statusCode,
      formattedDate: formatWaybackTimestamp(timestamp),
    });
  }
  return results;
}

export function isAllowedDainikJahanUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      (parsed.hostname === 'dainikjahan.com' || parsed.hostname === 'www.dainikjahan.com')
    );
  } catch {
    return false;
  }
}

export function buildDailyEditionBundle(articles: NewsArticle[], dateStr: string): {
  identifier: string;
  filename: string;
  metadataHeaders: Record<string, string>;
  jsonPayload: string;
} {
  const cleanDate = dateStr.slice(0, 10);
  const identifier = buildArchiveItemIdentifier(cleanDate);
  const filename = `dainikjahan-${cleanDate}.json`;

  const bundle = {
    publication: 'Dainik Jahan (দৈনিক জাহান)',
    website: 'https://www.dainikjahan.com',
    editionDate: cleanDate,
    generatedAt: new Date().toISOString(),
    articleCount: articles.length,
    articles: articles.map((a) => ({
      id: a.id,
      title: a.title,
      link: a.link,
      date: a.date,
      modified: a.modified,
      category: a.primaryCategoryName,
      author: a.authorName,
      excerpt: a.excerpt,
      plainText: a.plainText,
    })),
  };

  return {
    identifier,
    filename,
    metadataHeaders: {
      'x-archive-auto-make-bucket': '1',
      'x-archive-meta-mediatype': 'texts',
      'x-archive-meta-title': `Dainik Jahan Daily Edition - ${cleanDate}`,
      'x-archive-meta-creator': 'Dainik Jahan',
      'x-archive-meta-subject': 'Dainik Jahan;Bangladesh;Bengali Newspaper;Mymensingh',
      'x-archive-meta-date': cleanDate,
      'x-archive-meta-language': 'ben',
    },
    jsonPayload: JSON.stringify(bundle, null, 2),
  };
}

export function isAuthorizedCronRequest(
  authHeader: string | undefined,
  cronSecret: string
): boolean {
  if (!cronSecret || !authHeader) return false;
  const expected = `Bearer ${cronSecret}`;
  if (authHeader.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= authHeader.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}

