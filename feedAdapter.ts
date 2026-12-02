import { isIP } from 'node:net';

export interface LicensedJsonFeedSource {
  id: string;
  name: string;
  feedUrl: string;
  region: string;
  rightsApproved: boolean;
  imageReuseApproved: boolean;
}

export interface AggregatedStoryCandidate {
  id: string;
  kind: 'job' | 'tender' | 'news';
  title: string;
  summary: string;
  organization: string | null;
  deadline: string | null;
  applyUrl: string | null;
  hiringCount: string | null;
  location: string | null;
  translatedTitleBn: string | null;
  translatedSummaryBn: string | null;
  sourceName: string;
  sourceUrl: string;
  sourceLanguage: string;
  sourceImageUrl: string | null;
  imageAttribution: string | null;
  focus: 'breaking' | 'good-news' | 'general';
  publishedAt: string | null;
  originalHostingPreserved: true;
  autoPublish: false;
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')) return null;
    if (isIP(hostname) === 4) {
      const [a, b] = hostname.split('.').map(Number);
      if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return null;
    }
    if (isIP(hostname) === 6 && (/^(?:0*:)*0*1$/.test(hostname) || /^(?:fc|fd|fe80)/i.test(hostname))) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function normalizeJsonFeedItem(
  item: Record<string, unknown>,
  source: LicensedJsonFeedSource,
  index: number,
  defaultKind: AggregatedStoryCandidate['kind'] = 'news'
): AggregatedStoryCandidate | null {
  const title = typeof item.title === 'string' ? item.title.trim().slice(0, 240) : '';
  const sourceUrl = httpsUrl(item.url || item.external_url);
  if (!title || !sourceUrl) return null;

  const summaryCandidate = typeof item.summary === 'string'
    ? item.summary
    : typeof item.content_text === 'string'
      ? item.content_text
      : '';
  const imageCandidate = httpsUrl(item.image);
  const imageAllowed = source.rightsApproved && source.imageReuseApproved && item.imageReuseApproved === true;
  const focus = item.focus === 'breaking' || item.focus === 'good-news' ? item.focus : 'general';

  const rawKind = item.kind === 'job' || item.kind === 'tender' ? item.kind : defaultKind;
  const cleanString = (value: unknown, maxLength: number) =>
    typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLength) : null;

  return {
    id: `${source.id}:${String(item.id || index).slice(0, 120)}`,
    kind: rawKind,
    title,
    summary: summaryCandidate.replace(/\s+/g, ' ').trim().slice(0, 3000),
    organization: cleanString(item.organization, 200),
    deadline: cleanString(item.deadline, 10),
    applyUrl: httpsUrl(item.applyUrl),
    hiringCount: cleanString(item.hiringCount, 100),
    location: cleanString(item.location, 200),
    translatedTitleBn: cleanString(item.translatedTitleBn, 240),
    translatedSummaryBn: cleanString(item.translatedSummaryBn, 3000),
    sourceName: source.name,
    sourceUrl,
    sourceLanguage: typeof item.language === 'string' ? item.language.slice(0, 30) : 'und',
    sourceImageUrl: imageAllowed ? imageCandidate : null,
    imageAttribution: imageAllowed && typeof item.imageAttribution === 'string'
      ? item.imageAttribution.slice(0, 300)
      : null,
    focus,
    publishedAt: typeof item.date_published === 'string' && Number.isFinite(Date.parse(item.date_published))
      ? new Date(item.date_published).toISOString()
      : null,
    originalHostingPreserved: true,
    autoPublish: false,
  };
}

export async function fetchLicensedJsonFeed(
  source: LicensedJsonFeedSource,
  fetcher: typeof fetch = fetch,
  defaultKind: AggregatedStoryCandidate['kind'] = 'news'
): Promise<AggregatedStoryCandidate[]> {
  if (!source.rightsApproved) return [];
  const feedUrl = httpsUrl(source.feedUrl);
  if (!feedUrl) throw new Error(`Feed ${source.id} must use HTTPS.`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetcher(feedUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/feed+json, application/json' },
    });
    if (!response.ok) throw new Error(`Feed ${source.id} returned HTTP ${response.status}.`);
    const raw = (await response.text()).slice(0, 1_000_001);
    if (raw.length > 1_000_000) throw new Error(`Feed ${source.id} exceeded the 1 MB response limit.`);
    const payload = JSON.parse(raw) as { items?: unknown };
    if (!Array.isArray(payload.items)) return [];
    return payload.items
      .slice(0, 40)
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
      .map((item, index) => normalizeJsonFeedItem(item, source, index, defaultKind))
      .filter((item): item is AggregatedStoryCandidate => item !== null);
  } finally {
    clearTimeout(timer);
  }
}
