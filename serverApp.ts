import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { CATEGORY_TRANSLATIONS } from './data/editorialMeta.js';
import {
  normalizeWpPost,
  sanitizeArticleHtml,
  selectHeroAndSecondary,
  stripHtmlTags,
  toMediaProxyUrl,
} from './utils/newsNormalizer.js';
import {
  buildArchiveDetailsUrl,
  buildDailyEditionBundle,
  isAllowedDainikJahanUrl,
  isAuthorizedCronRequest,
  parseCdxRows,
  type ArchiveOrgItem,
  type ArchiveStatusSummary,
  type WaybackCapture,
} from './utils/archiveClient.js';
import { EDITORIAL_SOURCE_SLOTS, type EditorialSourceGroup } from './data/editorialSources.js';
import { fetchLicensedJsonFeed, type AggregatedStoryCandidate, type LicensedJsonFeedSource } from './utils/feedAdapter.js';
import {
  auditEditorialDraft,
  filterUpcomingJobs,
  isFutureDeadline,
  isHttpsUrl,
  tenderRegionPriority,
  type EditorialDraft,
} from './utils/editorialWorkflow.js';
import type {
  BootstrapPayload,
  InstitutionalPage,
  NewsArticle,
  NewsCategory,
  NewsComment,
  ReporterProfile,
} from './types/news.js';

dotenv.config({ path: '.env.development.local', override: false });
dotenv.config({ override: false });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WP_BASE = (process.env.WP_BASE_URL || 'https://www.dainikjahan.com/wp-json/wp/v2').replace(/\/+$/, '');

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[character] as string);
}

function getWpAuthHeaders(): Record<string, string> {
  const user = process.env.WP_APP_USER || '';
  const pass = process.env.WP_APP_PASS || process.env.WP_APP_PASSWORD || '';
  const headers: Record<string, string> = {
    'User-Agent': 'DainikJahan-Editorial-Frontend/1.0',
    Accept: 'application/json',
  };
  if (user && pass) {
    headers.Authorization = `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`;
  }
  return headers;
}

interface SnapshotStore {
  fetchedAt: string;
  categories: any[];
  pages: any[];
  users: any[];
  posts: any[];
}

function loadLocalSnapshot(): SnapshotStore {
  const candidates = [
    path.resolve(__dirname, 'data/wpSnapshot.json'),
    path.resolve(process.cwd(), 'src/data/wpSnapshot.json'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const raw = fs.readFileSync(candidate, 'utf8');
      return JSON.parse(raw) as SnapshotStore;
    }
  }
  return {
    fetchedAt: new Date().toISOString(),
    categories: [],
    pages: [],
    users: [],
    posts: [],
  };
}

let lastArchiveSyncAt: string | null = null;
const archivedItemRegistry: ArchiveOrgItem[] = [];
let cachedSnapshot: SnapshotStore = loadLocalSnapshot();
let lastLiveRefreshMs = 0;
let liveSourceActive = false;
let refreshInFlight: Promise<void> | null = null;
const CACHE_TTL_MS = 120_000;
const EDITORIAL_FEED_CACHE_TTL_MS = 10 * 60 * 1000;
const editorialFeedCache = new Map<EditorialSourceGroup, {
  expiresAt: number;
  items: AggregatedStoryCandidate[];
  failedSourceIds: string[];
}>();

function readConfiguredFeedSources(group: EditorialSourceGroup): LicensedJsonFeedSource[] {
  const slot = EDITORIAL_SOURCE_SLOTS.find((item) => item.group === group);
  if (!slot) return [];
  const raw = process.env[slot.feedUrlEnv];
  if (!raw) return [];
  try {
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value)) return [];
    return value.slice(0, 8).filter((item): item is LicensedJsonFeedSource =>
      Boolean(item)
      && typeof item === 'object'
      && typeof (item as LicensedJsonFeedSource).id === 'string'
      && typeof (item as LicensedJsonFeedSource).name === 'string'
      && typeof (item as LicensedJsonFeedSource).feedUrl === 'string'
      && typeof (item as LicensedJsonFeedSource).region === 'string'
      && (item as LicensedJsonFeedSource).rightsApproved === true
      && typeof (item as LicensedJsonFeedSource).imageReuseApproved === 'boolean'
    );
  } catch {
    return [];
  }
}

async function loadConfiguredFeedGroup(group: EditorialSourceGroup) {
  const cached = editorialFeedCache.get(group);
  if (cached && cached.expiresAt > Date.now()) return cached;
  const defaultKind = group === 'jobs' ? 'job' : group === 'tenders' ? 'tender' : 'news';
  const feeds = await Promise.all(readConfiguredFeedSources(group).map(async (source) => {
    try {
      return { sourceId: source.id, items: await fetchLicensedJsonFeed(source, fetch, defaultKind), failed: false };
    } catch {
      return { sourceId: source.id, items: [] as AggregatedStoryCandidate[], failed: true };
    }
  }));
  let items = feeds.flatMap((feed) => feed.items);
  if (group === 'jobs') {
    items = filterUpcomingJobs(items).filter((item) => item.kind === 'job' && item.applyUrl && item.organization && item.summary.length >= 80);
  } else if (group === 'tenders') {
    items = items.filter((item) => item.kind === 'tender' && item.organization && item.location && item.summary.length >= 80 && item.deadline && isFutureDeadline(item.deadline));
    items.sort((a, b) => {
      const rank = (item: AggregatedStoryCandidate) => tenderRegionPriority(item.location || '') === 'priority' ? 0 : 1;
      return rank(a) - rank(b) || String(a.deadline).localeCompare(String(b.deadline));
    });
  } else {
    const priority: Record<AggregatedStoryCandidate['focus'], number> = { 'good-news': 0, breaking: 1, general: 2 };
    items.sort((a, b) => priority[a.focus] - priority[b.focus]);
  }
  const snapshot = {
    expiresAt: Date.now() + EDITORIAL_FEED_CACHE_TTL_MS,
    items: items.slice(0, 100),
    failedSourceIds: feeds.filter((feed) => feed.failed).map((feed) => feed.sourceId),
  };
  editorialFeedCache.set(group, snapshot);
  return snapshot;
}

const newsletterSubscribers = new Set<string>();
const editorialSubmissions: Array<{
  id: string;
  type: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}> = [];

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5000, useWpAuth = false): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: useWpAuth
        ? getWpAuthHeaders()
        : {
            'User-Agent': 'DainikJahan-Editorial-Frontend/1.0',
            Accept: 'application/json',
          },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function refreshFromLiveWp(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastLiveRefreshMs < CACHE_TTL_MS) {
    return;
  }
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const [latestPosts, categories] = await Promise.all([
        fetchJsonWithTimeout<any[]>(`${WP_BASE}/posts?_embed&per_page=25`, 5500, true),
        fetchJsonWithTimeout<any[]>(`${WP_BASE}/categories?per_page=100`, 5500, true),
      ]);

      if (Array.isArray(latestPosts) && latestPosts.length > 0) {
        const mergedById = new Map<number, any>();
        for (const p of latestPosts) {
          if (p?.id) mergedById.set(Number(p.id), p);
        }
        for (const existing of cachedSnapshot.posts) {
          if (existing?.id && !mergedById.has(Number(existing.id))) {
            mergedById.set(Number(existing.id), existing);
          }
        }
        cachedSnapshot = {
          ...cachedSnapshot,
          fetchedAt: new Date().toISOString(),
          categories:
            Array.isArray(categories) && categories.length > 0 ? categories : cachedSnapshot.categories,
          posts: [...mergedById.values()].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          ),
        };
        liveSourceActive = true;
        lastLiveRefreshMs = Date.now();
      }
    } catch {
      // Retain local real snapshot seamlessly if live WP times out
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

function buildCategoryStructures(rawCats: any[]): {
  categories: NewsCategory[];
  categoryMap: Map<number, NewsCategory>;
} {
  const categories: NewsCategory[] = rawCats.map((c) => {
    const id = Number(c.id);
    const trans = CATEGORY_TRANSLATIONS[id];
    return {
      id,
      name: stripHtmlTags(c.name || trans?.bn || ''),
      nameEn: trans?.en || stripHtmlTags(c.name || ''),
      slug: String(c.slug || id),
      count: Number(c.count || 0),
      description: stripHtmlTags(c.description || ''),
    };
  });
  const categoryMap = new Map<number, NewsCategory>();
  for (const cat of categories) {
    categoryMap.set(cat.id, cat);
  }
  return { categories, categoryMap };
}

function buildUsers(rawUsers: any[]): ReporterProfile[] {
  const roleDetails: Record<
    number,
    { roleBn: string; roleEn: string; bioBn: string; bioEn: string; nameEn: string }
  > = {
    1: {
      nameEn: 'Dainik Jahan News Desk',
      roleBn: 'কেন্দ্রীয় বার্তা ডেস্ক · ময়মনসিংহ ও ঢাকা',
      roleEn: 'Central News Desk · Mymensingh & Dhaka',
      bioBn:
        'দৈনিক জাহানের কেন্দ্রীয় বার্তা ও যাচাই ডেস্ক। জাতীয়, প্রশাসন, অর্থনীতি ও জনস্বার্থ বিষয়ক সংবাদ পরিবেশন করে।',
      bioEn:
        'Central reporting and verification desk of Dainik Jahan covering national affairs, governance, economy, and public interest.',
    },
    2: {
      nameEn: 'Dainik Jahan Editorial Desk',
      roleBn: 'সম্পাদকীয় ও বিশেষ প্রতিবেদন ডেস্ক',
      roleEn: 'Editorial & Special Reports Desk',
      bioBn:
        'দৈনিক জাহানের সম্পাদকীয় বিশ্লেষণ, নীতি পর্যালোচনা এবং অনুসন্ধানী বিশেষ প্রতিবেদন প্রস্তুত করে।',
      bioEn:
        'Prepares Dainik Jahan editorial analyses, policy reviews, and investigative special reports.',
    },
    5: {
      nameEn: 'Staff Reporter',
      roleBn: 'স্টাফ রিপোর্টার · জাতীয় ও আঞ্চলিক ডেস্ক',
      roleEn: 'Staff Reporter · National & Regional Desk',
      bioBn:
        'মাঠ পর্যায়ের প্রতিবেদন, স্থানীয় প্রশাসন, ময়মনসিংহ অঞ্চল এবং নাগরিক সমস্যার সরেজমিন সংবাদ পরিবেশন করে।',
      bioEn:
        'Covers field reporting, regional governance in Mymensingh, and on-the-ground civic developments.',
    },
  };

  return rawUsers.map((u) => {
    const id = Number(u.id);
    const details = roleDetails[id] || {
      nameEn: stripHtmlTags(u.name || 'Dainik Jahan Desk'),
      roleBn: 'সংবাদদাতা · দৈনিক জাহান',
      roleEn: 'Correspondent · Dainik Jahan',
      bioBn: 'দৈনিক জাহানের নিয়মিত সংবাদদাতা ও প্রতিবেদক।',
      bioEn: 'Staff correspondent and reporter at Dainik Jahan.',
    };
    return {
      id,
      name: stripHtmlTags(u.name || 'দৈনিক জাহান'),
      nameEn: details.nameEn,
      slug: String(u.slug || id),
      roleBn: details.roleBn,
      roleEn: details.roleEn,
      bioBn: stripHtmlTags(u.description || '') || details.bioBn,
      bioEn: details.bioEn,
      avatarUrl: toMediaProxyUrl(u.avatar_urls?.['96']) || '/images/dainik-jahan-logo.jpg',
    };
  });
}

function buildNormalizedPosts(): {
  articles: NewsArticle[];
  categories: NewsCategory[];
  categoryMap: Map<number, NewsCategory>;
  users: ReporterProfile[];
  pages: InstitutionalPage[];
} {
  const { categories, categoryMap } = buildCategoryStructures(cachedSnapshot.categories);
  const articles = cachedSnapshot.posts.map((p) => normalizeWpPost(p, categoryMap));
  const users = buildUsers(cachedSnapshot.users);
  const pages: InstitutionalPage[] = cachedSnapshot.pages.map((pg) => ({
    id: Number(pg.id),
    slug: decodeURIComponent(String(pg.slug || pg.id)),
    link: String(pg.link || ''),
    title: stripHtmlTags(pg.title?.rendered || ''),
    contentHtml: sanitizeArticleHtml(String(pg.content?.rendered || '')),
    modified: String(pg.modified || ''),
  }));
  return { articles, categories, categoryMap, users, pages };
}

function buildBootstrapPayload(): BootstrapPayload {
  const { articles, categories, users, pages } = buildNormalizedPosts();
  const { heroLead, secondaryLeads } = selectHeroAndSecondary(articles);

  const nonRecruitment = articles.filter((a) => !a.isRecruitmentNotice);
  const breakingTicker = (nonRecruitment.length >= 6 ? nonRecruitment : articles).slice(0, 10);
  const latestArticles = articles.slice(0, 12);

  const popularPool = nonRecruitment.filter((a) => a.id !== heroLead?.id);
  const popularArticles = popularPool.slice(0, 8);

  const editorsPicks = articles
    .filter(
      (a) =>
        a.isInvestigativeOrSpecial ||
        a.isOpinionOrAnalysis ||
        a.categoryIds.includes(14) ||
        a.categoryIds.includes(15)
    )
    .slice(0, 6);

  const targetSectionIds = [13, 14, 15, 16, 17, 18, 19, 20, 21, 26, 108, 121, 130, 187, 202];
  const sections: Record<string, NewsArticle[]> = {};
  for (const catId of targetSectionIds) {
    sections[String(catId)] = articles.filter((a) => a.categoryIds.includes(catId)).slice(0, 8);
  }
  sections['recruitment'] = articles.filter((a) => a.isRecruitmentNotice).slice(0, 8);

  return {
    source: liveSourceActive ? 'live-wp' : 'cached-snapshot',
    fetchedAt: cachedSnapshot.fetchedAt,
    categories,
    users,
    heroLead,
    secondaryLeads,
    breakingTicker,
    latestArticles,
    popularArticles,
    editorsPicks,
    sections,
    pages,
  };
}

async function saveUrlToWayback(targetUrl: string): Promise<{
  ok: boolean;
  archiveUrl?: string;
  jobId?: string;
  message?: string;
}> {
  const accessKey = process.env.ARCHIVE_ORG_ACCESS_KEY || '';
  const secretKey = process.env.ARCHIVE_ORG_SECRET_KEY || '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const headers: Record<string, string> = {
      'User-Agent': 'DainikJahan-Archiver/1.0',
      Accept: 'application/json',
    };
    if (accessKey && secretKey) {
      headers.Authorization = `LOW ${accessKey}:${secretKey}`;
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      const body = new URLSearchParams({ url: targetUrl, capture_all: '1' });
      const spnRes = await fetch('https://web.archive.org/save', {
        method: 'POST',
        headers,
        body,
        signal: controller.signal,
      });
      const data = (await spnRes.json().catch(() => ({}))) as any;
      if (!spnRes.ok) {
        return { ok: false, message: data.message || `SPN HTTP ${spnRes.status}` };
      }
      lastArchiveSyncAt = new Date().toISOString();
      return {
        ok: true,
        jobId: data.job_id,
        archiveUrl: `https://web.archive.org/web/*/${targetUrl}`,
      };
    }

    const publicRes = await fetch(`https://web.archive.org/save/${targetUrl}`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    if (!publicRes.ok) {
      return { ok: false, message: `Wayback HTTP ${publicRes.status}` };
    }
    const contentLoc = publicRes.headers.get('content-location');
    lastArchiveSyncAt = new Date().toISOString();
    return {
      ok: true,
      archiveUrl: contentLoc
        ? `https://web.archive.org${contentLoc}`
        : `https://web.archive.org/web/*/${targetUrl}`,
    };
  } catch (err: any) {
    return { ok: false, message: err?.message || 'Wayback request timed out' };
  } finally {
    clearTimeout(timer);
  }
}

async function publishDailyEditionToArchiveOrg(dateStr: string): Promise<{
  ok: boolean;
  requiresCredentials?: boolean;
  item?: ArchiveOrgItem;
  error?: string;
}> {
  const accessKey = process.env.ARCHIVE_ORG_ACCESS_KEY || '';
  const secretKey = process.env.ARCHIVE_ORG_SECRET_KEY || '';
  if (!accessKey || !secretKey) {
    return {
      ok: false,
      requiresCredentials: true,
      error:
        'ARCHIVE_ORG_ACCESS_KEY and ARCHIVE_ORG_SECRET_KEY are required on the server to upload permanent edition packages to Archive.org.',
    };
  }

  const { articles } = buildNormalizedPosts();
  const dayArticles = articles.filter((a) => a.date.startsWith(dateStr));
  const editionArticles = dayArticles.length > 0 ? dayArticles : articles.slice(0, 25);

  const bundle = buildDailyEditionBundle(editionArticles, dateStr);
  const collection = process.env.ARCHIVE_ORG_COLLECTION || 'opensource';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const uploadRes = await fetch(`https://s3.us.archive.org/${bundle.identifier}/${bundle.filename}`, {
      method: 'PUT',
      signal: controller.signal,
      headers: {
        Authorization: `LOW ${accessKey}:${secretKey}`,
        'Content-Type': 'application/json; charset=utf-8',
        'x-archive-meta-collection': collection,
        ...bundle.metadataHeaders,
      },
      body: bundle.jsonPayload,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => '');
      return {
        ok: false,
        error: `Archive.org IAS3 upload failed (${uploadRes.status}): ${errText.slice(0, 200)}`,
      };
    }

    const item: ArchiveOrgItem = {
      identifier: bundle.identifier,
      title: `Dainik Jahan Daily Edition - ${dateStr}`,
      date: dateStr,
      mediatype: 'texts',
      detailsUrl: buildArchiveDetailsUrl(bundle.identifier),
      downloadUrl: `https://archive.org/download/${bundle.identifier}/${bundle.filename}`,
    };
    archivedItemRegistry.unshift(item);
    lastArchiveSyncAt = new Date().toISOString();

    return { ok: true, item };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Archive.org IAS3 request failed.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Warm live WP cache asynchronously without blocking cold starts
  void refreshFromLiveWp(true);

  app.get('/api/editorial/config', (_req, res) => {
    const services = {
      translation: Boolean(process.env.TRANSLATION_API_ENDPOINT && process.env.TRANSLATION_API_KEY),
      aiReview: Boolean(process.env.AI_REVIEW_ENDPOINT && process.env.AI_REVIEW_API_KEY),
      photocard: process.env.PHOTOCARD_ENABLED === 'true' && Boolean(process.env.PHOTOCARD_API_ENDPOINT && process.env.PHOTOCARD_API_KEY),
      facebook: process.env.FACEBOOK_AUTO_SHARE_ENABLED === 'true' && Boolean(process.env.FACEBOOK_GRAPH_API_VERSION && process.env.FACEBOOK_PAGE_ID && process.env.FACEBOOK_PAGE_ACCESS_TOKEN),
    };
    const sources = Object.fromEntries(
      EDITORIAL_SOURCE_SLOTS.map((slot) => [slot.id, readConfiguredFeedSources(slot.group).length > 0])
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json({ services, sources, storage: 'session-only-review', autoPublish: false });
  });

  app.post('/api/editorial/translate', async (req, res) => {
    if (!isAuthorizedCronRequest(req.headers.authorization, process.env.CRON_SECRET || '')) {
      return res.status(401).json({ ok: false, error: 'Unauthorized editorial provider request.' });
    }
    const endpoint = process.env.TRANSLATION_API_ENDPOINT || '';
    const apiKey = process.env.TRANSLATION_API_KEY || '';
    if (!endpoint || !apiKey) {
      return res.status(503).json({ ok: false, configured: false, error: 'Translation provider is not configured.' });
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 12000) : '';
    if (!text) return res.status(400).json({ ok: false, error: 'Text is required.' });
    try {
      if (new URL(endpoint).protocol !== 'https:') throw new Error('Translation endpoint must use HTTPS.');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ task: 'translate-to-bengali', sourceLanguage: String(req.body?.sourceLanguage || 'und').slice(0, 30), text }),
        });
        if (!response.ok) return res.status(502).json({ ok: false, error: `Translation provider returned HTTP ${response.status}.` });
        const payload = JSON.parse((await response.text()).slice(0, 50000)) as { translation?: unknown };
        if (typeof payload.translation !== 'string' || payload.translation.length > 16000) {
          return res.status(502).json({ ok: false, error: 'Translation response did not match the expected format.' });
        }
        res.setHeader('Cache-Control', 'no-store');
        return res.json({ ok: true, translation: payload.translation });
      } finally {
        clearTimeout(timer);
      }
    } catch (error) {
      return res.status(502).json({ ok: false, error: error instanceof Error ? error.message : 'Translation unavailable.' });
    }
  });

  app.get('/api/editorial/feeds', async (_req, res) => {
    const groups: EditorialSourceGroup[] = ['jobs', 'tenders', 'news'];
    const results = await Promise.all(groups.map(async (group) => [group, await loadConfiguredFeedGroup(group)] as const));
    const byGroup = Object.fromEntries(results.map(([group, result]) => [group, result.items]));
    const failedSourceIds = results.flatMap(([, result]) => result.failedSourceIds);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({
      jobs: byGroup.jobs || [],
      tenders: byGroup.tenders || [],
      news: byGroup.news || [],
      configured: groups.some((group) => readConfiguredFeedSources(group).length > 0),
      failedSourceIds,
      autoPublish: false,
    });
  });

  app.post('/api/editorial/audit', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const kind = body.kind === 'job' || body.kind === 'tender' ? body.kind : 'news';
    const text = (key: string, limit: number) =>
      typeof body[key] === 'string' ? body[key].trim().slice(0, limit) : '';
    const draft: EditorialDraft = {
      kind,
      title: text('title', 180),
      body: text('body', 8000),
      sourceUrl: text('sourceUrl', 2048),
      sourceName: text('sourceName', 180),
      applyUrl: text('applyUrl', 2048),
      deadline: text('deadline', 10),
      organization: text('organization', 180),
      hiringCount: text('hiringCount', 80),
      location: text('location', 180),
      sourceImageUrl: text('sourceImageUrl', 2048),
      organizationLogoUrl: text('organizationLogoUrl', 2048),
      imageRightsConfirmed: body.imageRightsConfirmed === true,
      translatedFrom: text('translatedFrom', 80),
      translatedTitleBn: text('translatedTitleBn', 240),
      translatedBodyBn: text('translatedBodyBn', 8000),
      attribution: text('attribution', 500),
      newsFocus: body.newsFocus === 'breaking' || body.newsFocus === 'good-news' ? body.newsFocus : 'general',
      coverageRegion: text('coverageRegion', 180),
    };
    const audit = auditEditorialDraft(draft);
    res.setHeader('Cache-Control', 'no-store');
    res.json(audit);
  });

  app.post('/api/editorial/private/review', async (req, res) => {
    if (!isAuthorizedCronRequest(req.headers.authorization, process.env.CRON_SECRET || '')) {
      return res.status(401).json({ ok: false, error: 'Unauthorized editorial provider request.' });
    }
    const endpoint = process.env.AI_REVIEW_ENDPOINT || '';
    const apiKey = process.env.AI_REVIEW_API_KEY || '';
    if (!endpoint || !apiKey) return res.status(503).json({ ok: false, configured: false, error: 'AI review provider is not configured.' });
    const draft = req.body && typeof req.body === 'object' ? req.body : {};
    try {
      if (new URL(endpoint).protocol !== 'https:') throw new Error('AI review endpoint must use HTTPS.');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ task: 'editorial-review', draft }),
        });
        if (!response.ok) return res.status(502).json({ ok: false, error: `Review provider returned HTTP ${response.status}.` });
        const payload = JSON.parse((await response.text()).slice(0, 50000)) as { findings?: unknown };
        const findings = Array.isArray(payload.findings)
          ? payload.findings.filter((finding): finding is string => typeof finding === 'string').slice(0, 20).map((finding) => finding.slice(0, 500))
          : [];
        res.setHeader('Cache-Control', 'no-store');
        return res.json({ ok: true, findings, requiresHumanReview: true, autoPublish: false });
      } finally {
        clearTimeout(timer);
      }
    } catch (error) {
      return res.status(502).json({ ok: false, error: error instanceof Error ? error.message : 'External review unavailable.' });
    }
  });

  app.post('/api/editorial/private/photocard', async (req, res) => {
    if (!isAuthorizedCronRequest(req.headers.authorization, process.env.CRON_SECRET || '')) {
      return res.status(401).json({ ok: false, error: 'Unauthorized editorial provider request.' });
    }
    const kind = req.body?.kind;
    if (kind !== 'job' && kind !== 'tender') {
      return res.status(403).json({ ok: false, error: 'AI visuals are allowed only for job circulars and procurement/tender stories.' });
    }
    const endpoint = process.env.PHOTOCARD_API_ENDPOINT || '';
    const apiKey = process.env.PHOTOCARD_API_KEY || '';
    if (process.env.PHOTOCARD_ENABLED !== 'true' || !endpoint || !apiKey) {
      return res.status(503).json({ ok: false, configured: false, error: 'Photocard generation is not enabled.' });
    }
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 180) : '';
    const organization = typeof req.body?.organization === 'string' ? req.body.organization.trim().slice(0, 180) : '';
    const deadline = typeof req.body?.deadline === 'string' ? req.body.deadline : '';
    const location = typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 160) : '';
    const hiringCount = typeof req.body?.hiringCount === 'string' ? req.body.hiringCount.trim().slice(0, 80) : '';
    const applyUrl = typeof req.body?.applyUrl === 'string' ? req.body.applyUrl : '';
    const logoUrl = typeof req.body?.organizationLogoUrl === 'string' ? req.body.organizationLogoUrl : '';
    const rightsConfirmed = req.body?.imageRightsConfirmed === true;
    if (!title || !organization || !isFutureDeadline(deadline)) {
      return res.status(400).json({ ok: false, error: 'A headline, organization and future deadline are required.' });
    }
    if (kind === 'job' && (!isHttpsUrl(applyUrl) || !hiringCount || !isHttpsUrl(logoUrl) || !rightsConfirmed)) {
      return res.status(400).json({ ok: false, error: 'Jobs require an official HTTPS apply URL, hiring details, and rights-cleared organization logo.' });
    }
    if (kind === 'tender' && !location) {
      return res.status(400).json({ ok: false, error: 'Tender photocards require a district or region.' });
    }
    try {
      if (new URL(endpoint).protocol !== 'https:') throw new Error('Photocard endpoint must use HTTPS.');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            task: 'editorial-photocard',
            kind,
            brief: { title, organization, deadline, location, hiringCount, applyUrl, organizationLogoUrl: logoUrl || null },
            imagePolicy: 'Use only the supplied factual details and the rights-cleared logo. Do not add invented claims, photos, people, numbers, or unprovided facts.',
          }),
        });
        if (!response.ok) return res.status(502).json({ ok: false, error: `Photocard provider returned HTTP ${response.status}.` });
        const payload = JSON.parse((await response.text()).slice(0, 50000)) as { imageUrl?: unknown };
        if (typeof payload.imageUrl !== 'string' || !isHttpsUrl(payload.imageUrl)) {
          return res.status(502).json({ ok: false, error: 'Photocard provider must return an HTTPS imageUrl.' });
        }
        return res.json({ ok: true, kind, imageUrl: payload.imageUrl, humanApprovalRequired: true, autoPublish: false });
      } finally {
        clearTimeout(timer);
      }
    } catch (error) {
      return res.status(502).json({ ok: false, error: error instanceof Error ? error.message : 'Photocard provider unavailable.' });
    }
  });

  app.post('/api/social/facebook/share', async (req, res) => {
    if (!isAuthorizedCronRequest(req.headers.authorization, process.env.CRON_SECRET || '')) {
      return res.status(401).json({ ok: false, error: 'Unauthorized social publishing request.' });
    }
    const apiVersion = process.env.FACEBOOK_GRAPH_API_VERSION || '';
    const pageId = process.env.FACEBOOK_PAGE_ID || '';
    const pageToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN || '';
    if (process.env.FACEBOOK_AUTO_SHARE_ENABLED !== 'true' || !/^v\d+\.\d+$/.test(apiVersion) || !/^\d+$/.test(pageId) || !pageToken) {
      return res.status(503).json({ ok: false, configured: false, error: 'Facebook Page sharing is not enabled.' });
    }
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 5000) : '';
    const link = typeof req.body?.link === 'string' ? req.body.link : '';
    if (req.body?.editorApproved !== true || req.body?.publicationStatus !== 'published' || !message || !isHttpsUrl(link)) {
      return res.status(400).json({ ok: false, error: 'Only editor-approved, already-published stories with an HTTPS source link can be shared.' });
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(`https://graph.facebook.com/${apiVersion}/${pageId}/feed`, {
          method: 'POST',
          signal: controller.signal,
          headers: { Authorization: `Bearer ${pageToken}`, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ message, link }),
        });
        const payload = JSON.parse((await response.text()).slice(0, 20000)) as { id?: string; error?: { message?: string } };
        if (!response.ok || !payload.id) return res.status(502).json({ ok: false, error: payload.error?.message || 'Facebook did not confirm the Page post.' });
        return res.json({ ok: true, postId: payload.id, autoShareEnabled: true });
      } finally {
        clearTimeout(timer);
      }
    } catch (error) {
      return res.status(502).json({ ok: false, error: error instanceof Error ? error.message : 'Facebook Page API unavailable.' });
    }
  });

  app.get('/api/editorial/monitor', async (req, res) => {
    const cronSecret = process.env.CRON_SECRET || '';
    if (!isAuthorizedCronRequest(req.headers.authorization, cronSecret)) {
      return res.status(401).json({ ok: false, error: 'Unauthorized monitoring invocation' });
    }
    await refreshFromLiveWp(true);
    const { articles } = buildNormalizedPosts();
    const checks = articles.slice(0, 12).map((article) => {
      const isJob = article.isRecruitmentNotice;
      const isTender = /দরপত্র|টেন্ডার|ক্রয়|ক্রয়|procurement|tender/i.test(`${article.title} ${article.primaryCategoryName}`);
      const kind = isJob ? 'job' : isTender ? 'tender' : 'news';
      const draft: EditorialDraft = {
        kind,
        title: article.title,
        body: article.plainText,
        sourceUrl: article.link,
        sourceName: article.authorName || 'Dainik Jahan',
        applyUrl: '',
        deadline: '',
        organization: '',
        location: '',
        attribution: article.authorName,
      };
      return { id: article.id, title: article.title, kind, audit: auditEditorialDraft(draft) };
    });
    let aiReview: { configured: boolean; completed: boolean; findings?: unknown[]; error?: string } = {
      configured: Boolean(process.env.AI_REVIEW_ENDPOINT && process.env.AI_REVIEW_API_KEY),
      completed: false,
    };
    if (aiReview.configured && checks.length) {
      try {
        const endpoint = process.env.AI_REVIEW_ENDPOINT as string;
        if (new URL(endpoint).protocol !== 'https:') throw new Error('AI review endpoint must use HTTPS.');
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${process.env.AI_REVIEW_API_KEY}`,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              task: 'post-publication-monitor',
              items: checks.slice(0, 5).map(({ id }) => {
                const article = articles.find((item) => item.id === id);
                return article ? {
                  id: article.id,
                  title: article.title,
                  body: article.plainText.slice(0, 6000),
                  date: article.date,
                  author: article.authorName,
                  section: article.primaryCategoryName,
                  sourceUrl: article.link,
                } : { id };
              }),
            }),
          });
          if (!response.ok) throw new Error(`Review provider returned HTTP ${response.status}.`);
          const payload = JSON.parse((await response.text()).slice(0, 50000)) as { findings?: unknown };
          aiReview = { configured: true, completed: true, findings: Array.isArray(payload.findings) ? payload.findings.slice(0, 30) : [] };
        } finally {
          clearTimeout(timer);
        }
      } catch (error) {
        aiReview = { configured: true, completed: false, error: error instanceof Error ? error.message : 'External review unavailable.' };
      }
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, checkedAt: new Date().toISOString(), source: liveSourceActive ? 'live-wp' : 'cached-snapshot', checkedCount: checks.length, checks, aiReview, publishAction: 'disabled' });
  });

  app.get('/api/wp/bootstrap', (_req, res) => {
    void refreshFromLiveWp(false);
    res.json(buildBootstrapPayload());
  });

  app.get('/api/wp/posts', async (req, res) => {
    const category = req.query.category ? Number(req.query.category) : undefined;
    const author = req.query.author ? Number(req.query.author) : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const page = Math.max(1, Number(req.query.page || 1));
    const perPage = Math.min(30, Math.max(1, Number(req.query.perPage || 12)));

    const { categoryMap } = buildCategoryStructures(cachedSnapshot.categories);

    try {
      const params = new URLSearchParams({
        _embed: '1',
        page: String(page),
        per_page: String(perPage),
      });
      if (category && Number.isFinite(category)) params.set('categories', String(category));
      if (author && Number.isFinite(author)) params.set('author', String(author));
      if (search) params.set('search', search);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const wpRes = await fetch(`${WP_BASE}/posts?${params.toString()}`, {
        signal: controller.signal,
          headers: getWpAuthHeaders(),
      });
      clearTimeout(timer);

      if (wpRes.ok) {
        const totalHeader = Number(wpRes.headers.get('X-WP-Total') || 0);
        const totalPagesHeader = Number(wpRes.headers.get('X-WP-TotalPages') || 1);
        const rawPosts = (await wpRes.json()) as any[];
        if (Array.isArray(rawPosts) && (rawPosts.length > 0 || !search)) {
          const items = rawPosts.map((p) => normalizeWpPost(p, categoryMap));
          return res.json({
            source: 'live-wp',
            items,
            total: totalHeader || items.length,
            totalPages: totalPagesHeader || 1,
            page,
          });
        }
      }
    } catch {
      // Fallback seamlessly to local real snapshot below
    }

    const { articles } = buildNormalizedPosts();
    let filtered = articles;
    if (category && Number.isFinite(category)) {
      filtered = filtered.filter((a) => a.categoryIds.includes(category));
    }
    if (author && Number.isFinite(author)) {
      filtered = filtered.filter((a) => a.authorId === author);
    }
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.plainText.toLowerCase().includes(q) ||
          a.primaryCategoryName.toLowerCase().includes(q)
      );
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const offset = (page - 1) * perPage;
    const items = filtered.slice(offset, offset + perPage);

    res.json({
      source: 'cached-snapshot',
      items,
      total,
      totalPages,
      page,
    });
  });

  app.get('/api/wp/post/:id', async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) {
      return res.status(400).json({ error: 'Invalid post ID' });
    }

    const { articles, categoryMap } = buildNormalizedPosts();
    let article = articles.find((a) => a.id === postId) || null;
    let comments: NewsComment[] = [];

    try {
      const [livePost, liveComments] = await Promise.all([
        article
          ? Promise.resolve(null)
          : fetchJsonWithTimeout<any>(`${WP_BASE}/posts/${postId}?_embed`, 4500, true).catch(() => null),
        fetchJsonWithTimeout<any[]>(`${WP_BASE}/comments?post=${postId}&per_page=20`, 4000, true).catch(() => []),
      ]);

      if (!article && livePost?.id) {
        article = normalizeWpPost(livePost, categoryMap);
      }

      if (Array.isArray(liveComments)) {
        comments = liveComments.map((c) => ({
          id: Number(c.id),
          postId,
          authorName: stripHtmlTags(c.author_name || 'পাঠক'),
          date: String(c.date || ''),
          contentHtml: sanitizeArticleHtml(String(c.content?.rendered || '')),
        }));
      }
    } catch {
      // Ignore transient live errors if cached article exists
    }

    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }

    const idx = articles.findIndex((a) => a.id === postId);
    const prevArticle = idx >= 0 && idx + 1 < articles.length ? articles[idx + 1] : null;
    const nextArticle = idx > 0 ? articles[idx - 1] : null;

    const related = articles
      .filter((a) => a.id !== postId && a.categoryIds.some((cid) => article!.categoryIds.includes(cid)))
      .slice(0, 4);

    res.json({
      article,
      comments,
      related,
      prevArticle,
      nextArticle,
    });
  });

  app.post('/api/wp/newsletter', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ ok: false, error: 'Invalid email address' });
    }
    newsletterSubscribers.add(email);
    res.json({
      ok: true,
      email,
      subscriberCount: newsletterSubscribers.size,
    });
  });

  app.post('/api/wp/submissions', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const type = typeof req.body?.type === 'string' ? req.body.type.trim() : 'news-tip';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10) {
      return res.status(400).json({
        ok: false,
        error: 'Please provide your name, a valid email address, and a detailed message.',
      });
    }

    const entry = {
      id: `DJ-${Date.now()}`,
      type,
      name,
      email,
      subject,
      message,
      createdAt: new Date().toISOString(),
    };
    editorialSubmissions.push(entry);
    res.json({ ok: true, referenceId: entry.id });
  });

  app.post('/api/wp/sync', async (_req, res) => {
    await refreshFromLiveWp(true);
    res.json({
      ok: true,
      source: liveSourceActive ? 'live-wp' : 'cached-snapshot',
      fetchedAt: cachedSnapshot.fetchedAt,
      postCount: cachedSnapshot.posts.length,
    });
  });

  app.post('/api/wp/webhook', async (req, res) => {
    const configuredSecret = process.env.WP_WEBHOOK_SECRET || '';
    const incomingSecret = String(req.headers['x-dainikjahan-webhook-secret'] || '');
    if (!configuredSecret) {
      return res.status(503).json({ ok: false, error: 'Webhook integration is not configured.' });
    }
    if (!isAuthorizedCronRequest(`Bearer ${incomingSecret}`, configuredSecret)) {
      return res.status(401).json({ ok: false, error: 'Invalid webhook secret' });
    }

    await refreshFromLiveWp(true);
    const postUrl = typeof req.body?.post_url === 'string' ? req.body.post_url.trim() : '';
    let archiveTriggered = false;

    if (process.env.AUTO_ARCHIVE_ENABLED === 'true' && postUrl && isAllowedDainikJahanUrl(postUrl)) {
      archiveTriggered = true;
      void saveUrlToWayback(postUrl).catch(() => undefined);
    }

    res.json({
      ok: true,
      syncedAt: cachedSnapshot.fetchedAt,
      archiveTriggered,
    });
  });

  app.get('/api/archive/status', (_req, res) => {
    const status: ArchiveStatusSummary = {
      wpBaseUrl: WP_BASE,
      hasWpAuth: Boolean(process.env.WP_APP_USER && (process.env.WP_APP_PASS || process.env.WP_APP_PASSWORD)),
      hasWebhookSecret: Boolean(process.env.WP_WEBHOOK_SECRET),
      hasArchiveOrgKeys: Boolean(
        process.env.ARCHIVE_ORG_ACCESS_KEY && process.env.ARCHIVE_ORG_SECRET_KEY
      ),
      autoArchiveEnabled: process.env.AUTO_ARCHIVE_ENABLED === 'true',
      lastLiveSyncAt: cachedSnapshot.fetchedAt,
      lastArchiveSyncAt,
    };
    res.json(status);
  });

  app.get('/api/archive/records', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const dateFilter = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const cdxDateParam = dateFilter
      ? `&from=${dateFilter.replace(/-/g, '')}&to=${dateFilter.replace(/-/g, '')}`
      : '';

    const [cdxRaw, iaSearchRaw] = await Promise.all([
      fetchJsonWithTimeout<any>(
        `https://web.archive.org/cdx/search/cdx?url=dainikjahan.com/*&output=json&limit=25&filter=statuscode:200&collapse=timestamp:8${cdxDateParam}`,
        5500
      ).catch(() => []),
      fetchJsonWithTimeout<any>(
        'https://archive.org/advancedsearch.php?q=identifier:dainikjahan*+OR+subject:%22Dainik+Jahan%22&fl[]=identifier,title,date,mediatype&rows=20&output=json',
        5500
      ).catch(() => null),
    ]);

    let waybackCaptures: WaybackCapture[] = parseCdxRows(cdxRaw);
    if (query) {
      const q = query.toLowerCase();
      waybackCaptures = waybackCaptures.filter(
        (c) => c.originalUrl.toLowerCase().includes(q) || c.formattedDate.includes(q)
      );
    }

    const remoteItems: ArchiveOrgItem[] = (iaSearchRaw?.response?.docs || []).map((doc: any) => ({
      identifier: String(doc.identifier),
      title: String(doc.title || doc.identifier),
      date: String(doc.date || ''),
      mediatype: String(doc.mediatype || 'texts'),
      detailsUrl: buildArchiveDetailsUrl(String(doc.identifier)),
      downloadUrl: `https://archive.org/download/${encodeURIComponent(String(doc.identifier))}`,
    }));

    const mergedItemsMap = new Map<string, ArchiveOrgItem>();
    for (const item of [...archivedItemRegistry, ...remoteItems]) {
      if (!mergedItemsMap.has(item.identifier)) {
        mergedItemsMap.set(item.identifier, item);
      }
    }

    const { articles, pages } = buildNormalizedPosts();
    const epaperPage = pages.find((p) => p.slug === 'epaper') || null;
    const latestArticles = articles.slice(0, 12).map((a) => ({
      id: a.id,
      title: a.title,
      date: a.date,
      link: a.link,
      waybackLookupUrl: `https://web.archive.org/web/*/${a.link}`,
    }));

    res.json({
      waybackCaptures,
      archiveItems: [...mergedItemsMap.values()],
      epaperPage,
      latestArticles,
    });
  });

  app.post('/api/archive/save', async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl || !isAllowedDainikJahanUrl(rawUrl)) {
      return res.status(400).json({
        ok: false,
        error: 'Only valid dainikjahan.com URLs can be archived.',
      });
    }
    const result = await saveUrlToWayback(rawUrl);
    if (!result.ok) {
      return res.status(502).json(result);
    }
    res.json(result);
  });

  app.post('/api/archive/publish', async (req, res) => {
    const dateStr =
      typeof req.body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)
        ? req.body.date
        : new Date().toISOString().slice(0, 10);

    const result = await publishDailyEditionToArchiveOrg(dateStr);
    if (!result.ok && !result.requiresCredentials) {
      return res.status(502).json(result);
    }
    res.json(result);
  });

  // Scheduled Daily Automation Endpoint (Vercel Cron / GitHub Actions)
  const handleDailyCron = async (req: express.Request, res: express.Response) => {
    const cronSecret = process.env.CRON_SECRET || '';
    if (!isAuthorizedCronRequest(req.headers.authorization, cronSecret)) {
      return res.status(401).json({ ok: false, error: 'Unauthorized cron invocation' });
    }

    await refreshFromLiveWp(true);

    // Format today's edition date in Bangladesh Standard Time (Asia/Dhaka)
    const dhakaDateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    const autoEnabled = process.env.AUTO_ARCHIVE_ENABLED === 'true';
    const waybackFrontPage = autoEnabled
      ? await saveUrlToWayback('https://www.dainikjahan.com/')
      : { ok: false, message: 'AUTO_ARCHIVE_ENABLED is false' };
    const waybackEpaper = autoEnabled
      ? await saveUrlToWayback('https://www.dainikjahan.com/epaper/')
      : { ok: false, message: 'AUTO_ARCHIVE_ENABLED is false' };

    const ias3Edition = await publishDailyEditionToArchiveOrg(dhakaDateStr);

    res.json({
      ok: true,
      editionDate: dhakaDateStr,
      syncedPosts: cachedSnapshot.posts.length,
      waybackFrontPage,
      waybackEpaper,
      ias3Edition,
    });
  };
  app.get('/api/archive/cron', handleDailyCron);
  app.post('/api/archive/cron', handleDailyCron);

  // Safe allowlisted media proxy so WordPress CDN images never hit CORS/hotlink issues
  const ALLOWED_MEDIA_HOSTS = new Set([
    'dainikjahan.com',
    'www.dainikjahan.com',
    'i0.wp.com',
    'i1.wp.com',
    'i2.wp.com',
    'secure.gravatar.com',
  ]);

  app.get('/api/media', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl) {
      return res.status(400).send('Missing url');
    }
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).send('Invalid url');
    }
    if (!ALLOWED_MEDIA_HOSTS.has(parsed.hostname)) {
      return res.status(403).send('Host not allowlisted');
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const upstream = await fetch(parsed.toString(), {
        signal: controller.signal,
        headers: { 'User-Agent': 'DainikJahan-Media-Proxy/1.0' },
      });
      clearTimeout(timer);

      if (!upstream.ok) {
        return res.status(upstream.status).send('Upstream error');
      }

      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        return res.status(415).send('Unsupported media type');
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buffer);
    } catch {
      res.status(502).send('Failed to fetch media');
    }
  });

  app.get('/news-sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    const recentArticles = buildNormalizedPosts().articles
      .filter((article) => {
        const publishedAt = new Date(article.date).getTime();
        return Number.isFinite(publishedAt) && publishedAt >= cutoff;
      })
      .slice(0, 1000);
    const entries = recentArticles.map((article) => {
      const publishedAt = new Date(article.date).toISOString();
      const loc = escapeXml(`${baseUrl}/?article=${article.id}`);
      const headline = escapeXml(article.title);
      return `<url><loc>${loc}</loc><news:news><news:publication><news:name>Dainik Jahan (দৈনিক জাহান)</news:name><news:language>bn</news:language></news:publication><news:publication_date>${publishedAt}</news:publication_date><news:title>${headline}</news:title></news:news></url>`;
    });
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${entries.join('')}</urlset>`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const { articles, categories } = buildNormalizedPosts();
    const urls = [
      `<url><loc>${escapeXml(`${baseUrl}/`)}</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
      `<url><loc>${escapeXml(`${baseUrl}/news-sitemap.xml`)}</loc><changefreq>hourly</changefreq><priority>0.9</priority></url>`,

      `<url><loc>${baseUrl}/?page=about</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`,
      `<url><loc>${baseUrl}/?page=privacy</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`,
      `<url><loc>${baseUrl}/?page=editorial-policy</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`,
      `<url><loc>${baseUrl}/?page=contact</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`,
      `<url><loc>${baseUrl}/?archive=1</loc><changefreq>daily</changefreq><priority>0.8</priority></url>`,
      `<url><loc>${baseUrl}/?sitemap=1</loc><changefreq>daily</changefreq><priority>0.7</priority></url>`,
      ...categories
        .filter((c) => c.count > 0)
        .map(
          (c) =>
            `<url><loc>${baseUrl}/?category=${c.id}</loc><changefreq>daily</changefreq><priority>0.8</priority></url>`
        ),
      ...articles.slice(0, 60).map((article) => {
        const modifiedAt = new Date(article.modified);
        const lastmod = Number.isNaN(modifiedAt.getTime()) ? '' : `<lastmod>${modifiedAt.toISOString()}</lastmod>`;
        return `<url><loc>${escapeXml(`${baseUrl}/?article=${article.id}`)}</loc>${lastmod}<changefreq>weekly</changefreq><priority>0.7</priority></url>`;
      }),
    ];
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
    );
  });

  return app;
}
