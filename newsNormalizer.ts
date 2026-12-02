import { CATEGORY_TRANSLATIONS } from '../data/editorialMeta';
import type { Language, NewsArticle, NewsCategory } from '../types/news';
import { isHttpsUrl, isValidDeadlineDate } from './editorialWorkflow';

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#039;': "'",
  '&#038;': '&',
  '&#8216;': '‘',
  '&#8217;': '’',
  '&#8220;': '“',
  '&#8221;': '”',
  '&#8211;': '–',
  '&#8212;': '—',
  '&#8230;': '…',
  '&nbsp;': ' ',
};

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = parseInt(dec, 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
    })
    .replace(/&[a-z0-9#]+;/gi, (entity) => HTML_ENTITIES[entity] ?? entity);
}

export function stripHtmlTags(html: string): string {
  if (!html) return '';
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function toMediaProxyUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const decoded = decodeHtmlEntities(rawUrl).trim();
  if (!decoded.startsWith('http://') && !decoded.startsWith('https://')) {
    return decoded.startsWith('/') ? decoded : null;
  }
  try {
    const parsed = new URL(decoded);
    const allowedHosts = new Set([
      'dainikjahan.com',
      'www.dainikjahan.com',
      'i0.wp.com',
      'i1.wp.com',
      'i2.wp.com',
      'secure.gravatar.com',
    ]);
    if (!allowedHosts.has(parsed.hostname)) {
      return decoded;
    }
    return `/api/media?url=${encodeURIComponent(decoded)}`;
  } catch {
    return null;
  }
}

export function extractLeadImageInfo(rawPost: any): {
  imageUrl: string | null;
  rawImageFilename: string | null;
  imageWidth: number;
  isLandscapeImage: boolean;
  imageCaption: string;
} {
  let rawUrl: string | null = null;
  let imageWidth = 0;
  let isLandscapeImage = true;
  let imageCaption = '';

  const embeddedMedia = rawPost?._embedded?.['wp:featuredmedia']?.[0];
  if (embeddedMedia?.source_url) {
    rawUrl = embeddedMedia.source_url;
    const w = Number(embeddedMedia.media_details?.width || 0);
    const h = Number(embeddedMedia.media_details?.height || 0);
    if (w > 0 && h > 0) {
      imageWidth = w;
      isLandscapeImage = w >= h;
    }
    if (embeddedMedia.caption?.rendered) {
      imageCaption = stripHtmlTags(embeddedMedia.caption.rendered);
    }
  }

  if (!rawUrl && rawPost?.jetpack_featured_media_url) {
    rawUrl = rawPost.jetpack_featured_media_url;
  }

  const contentHtml = String(rawPost?.content?.rendered || '');
  const imgTagMatch = contentHtml.match(/<img[^>]+>/i);
  if (imgTagMatch) {
    const tag = imgTagMatch[0];
    const largeMatch = tag.match(/data-large-file=["']([^"']+)["']/i);
    const origMatch = tag.match(/data-orig-file=["']([^"']+)["']/i);
    const srcMatch = tag.match(/src=["']([^"']+)["']/i);
    const wMatch = tag.match(/width=["'](\d+)["']/i);
    const hMatch = tag.match(/height=["'](\d+)["']/i);
    const wNum = wMatch?.[1] ? Number(wMatch[1]) : 0;
    const hNum = hMatch?.[1] ? Number(hMatch[1]) : 0;

    if (!rawUrl) {
      rawUrl =
        (wNum > 0 && wNum < 500 && (largeMatch?.[1] || origMatch?.[1])) ||
        srcMatch?.[1] ||
        null;
    }
    if (wNum > 0 && hNum > 0) {
      imageWidth = Math.max(imageWidth, wNum);
      isLandscapeImage = wNum >= hNum;
    }
  }

  if (!rawUrl && Array.isArray(rawPost?.og_image) && rawPost.og_image[0]?.url) {
    rawUrl = rawPost.og_image[0].url;
  }
  if (!rawUrl && Array.isArray(rawPost?.yoast_head_json?.og_image) && rawPost.yoast_head_json.og_image[0]?.url) {
    rawUrl = rawPost.yoast_head_json.og_image[0].url;
  }

  const captionMatch = contentHtml.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i);
  if (!imageCaption && captionMatch?.[1]) {
    imageCaption = stripHtmlTags(captionMatch[1]);
  }

  let rawImageFilename: string | null = null;
  if (rawUrl) {
    try {
      const u = new URL(decodeHtmlEntities(rawUrl));
      rawImageFilename = u.pathname.split('/').pop() || null;
    } catch {
      rawImageFilename = null;
    }
  }

  return {
    imageUrl: toMediaProxyUrl(rawUrl),
    rawImageFilename,
    imageWidth,
    isLandscapeImage,
    imageCaption,
  };
}

export function stripLeadingDuplicateImage(html: string, leadFilename: string | null): string {
  if (!html || !leadFilename) return html;
  const escaped = leadFilename.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/-\d+x\d+(?=\.)/, '');
  const wpBlockDivRegex = new RegExp(
    `<div[^>]*wp-block-image[^>]*>\\s*<figure[^>]*>[\\s\\S]*?${escaped}[\\s\\S]*?<\\/figure>\\s*<\\/div>`,
    'i'
  );
  if (wpBlockDivRegex.test(html)) {
    return html.replace(wpBlockDivRegex, '');
  }
  const figureRegex = new RegExp(
    `<figure[^>]*>[\\s\\S]*?${escaped}[\\s\\S]*?<\\/figure>`,
    'i'
  );
  if (figureRegex.test(html)) {
    return html.replace(figureRegex, '');
  }
  const pImgRegex = new RegExp(
    `<p[^>]*>\\s*<img[^>]*${escaped}[^>]*>\\s*<\\/p>`,
    'i'
  );
  return html.replace(pImgRegex, '');
}

export function sanitizeArticleHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/\son\w+=(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/<img([^>]+)src=(["'])([^"']+)\2([^>]*)>/gi, (_, before, q, src, after) => {
      const proxied = toMediaProxyUrl(src) || src;
      const cleanedBefore = before.replace(/srcset=(["'])[^"']*\1/gi, '');
      const cleanedAfter = after.replace(/srcset=(["'])[^"']*\1/gi, '');
      return `<img${cleanedBefore}src=${q}${proxied}${q} loading="lazy" referrerpolicy="no-referrer"${cleanedAfter}>`;
    })
    .replace(/<p[^>]*>\s*<\/p>/gi, '');
}

export function calculateReadingTimeMinutes(plainText: string): number {
  const words = plainText.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export function isRecruitmentTitle(title: string): boolean {
  return /নিয়োগ|নিয়োগ|চাকরি|ইন্টার্ন|পদে/.test(title);
}

export function cleanExcerptText(raw: string): string {
  return raw
    .replace(/(?:\s*\.\.\.\s*|\s*…\s*|\s*\[…\]\s*)?Read\s*more\s*$/i, '…')
    .replace(/\s*\[\.\.\.\]\s*$/, '…')
    .trim();
}

export function normalizeWpPost(rawPost: any, categoryMap: Map<number, NewsCategory>): NewsArticle {
  const rawTitle = stripHtmlTags(rawPost?.title?.rendered || '');
  const { imageUrl, rawImageFilename, imageWidth, isLandscapeImage, imageCaption } =
    extractLeadImageInfo(rawPost);
  const sanitized = sanitizeArticleHtml(String(rawPost?.content?.rendered || ''));
  const contentHtml = stripLeadingDuplicateImage(sanitized, rawImageFilename);
  const plainText = stripHtmlTags(contentHtml);
  const rawExcerpt = cleanExcerptText(stripHtmlTags(rawPost?.excerpt?.rendered || ''));
  const excerpt =
    rawExcerpt && rawExcerpt.length > 20
      ? rawExcerpt
      : plainText.slice(0, 180) + (plainText.length > 180 ? '…' : '');

  const categoryIds: number[] = Array.isArray(rawPost?.categories)
    ? rawPost.categories.map((id: any) => Number(id)).filter((n: number) => Number.isFinite(n))
    : [];

  // Prefer specific topical category over generic Latest (12) / Uncategorized (1) when picking primary label
  const preferredCatId =
    categoryIds.find((id) => id !== 12 && id !== 1) ?? categoryIds[0] ?? 26;
  const catObj = categoryMap.get(preferredCatId);
  const catNames = CATEGORY_TRANSLATIONS[preferredCatId];

  const embeddedAuthor = rawPost?._embedded?.author?.[0];
  const authorId = Number(rawPost?.author || embeddedAuthor?.id || 1);
  const authorName = stripHtmlTags(embeddedAuthor?.name || 'দৈনিক জাহান ডেস্ক') || 'দৈনিক জাহান ডেস্ক';
  const authorAvatar =
    toMediaProxyUrl(embeddedAuthor?.avatar_urls?.['96'] || embeddedAuthor?.avatar_urls?.['48']) ||
    '/images/dainik-jahan-logo.jpg';

  const isOpinionOrAnalysis = categoryIds.includes(130) || categoryIds.includes(121);
  const isInvestigativeOrSpecial = categoryIds.includes(187);
  const customFields = rawPost?.acf || rawPost?.meta || {};
  const fieldValue = (...keys: string[]) => keys.map((key) => customFields?.[key]).find((value) => value !== undefined && value !== null && value !== '');
  const deadlineValue = fieldValue('job_deadline', 'application_deadline', 'deadline', 'last_date');
  const jobDeadline = typeof deadlineValue === 'string' && isValidDeadlineDate(deadlineValue) ? deadlineValue : undefined;
  const applyValue = fieldValue('job_apply_url', 'apply_url', 'application_url');
  const jobApplyUrl = typeof applyValue === 'string' && isHttpsUrl(applyValue) ? applyValue : undefined;
  const hiringOrganizationValue = fieldValue('hiring_organization', 'organization', 'employer');
  const hiringOrganization = typeof hiringOrganizationValue === 'string' ? stripHtmlTags(hiringOrganizationValue).slice(0, 200) : undefined;
  const hiringCountValue = fieldValue('hiring_count', 'vacancy_count', 'positions');
  const hiringCount = typeof hiringCountValue === 'string' || typeof hiringCountValue === 'number' ? String(hiringCountValue).slice(0, 100) : undefined;

  return {
    id: Number(rawPost.id),
    slug: String(rawPost.slug || rawPost.id),
    link: String(rawPost.link || `https://www.dainikjahan.com/?p=${rawPost.id}`),
    title: rawTitle,
    excerpt,
    contentHtml,
    plainText,
    date: String(rawPost.date || new Date().toISOString()),
    modified: String(rawPost.modified || rawPost.date || new Date().toISOString()),
    imageUrl,
    imageCaption: imageCaption || rawTitle,
    isLandscapeImage: isLandscapeImage && (imageWidth === 0 || imageWidth >= 500),
    categoryIds,
    primaryCategoryId: preferredCatId,
    primaryCategoryName: catObj?.name || catNames?.bn || 'বাংলাদেশ',
    primaryCategoryNameEn: catNames?.en || catObj?.nameEn || 'Bangladesh',
    authorId,
    authorName,
    authorAvatar,
    readingTimeMinutes: calculateReadingTimeMinutes(plainText),
    isOpinionOrAnalysis,
    isInvestigativeOrSpecial,
    isRecruitmentNotice: isRecruitmentTitle(rawTitle),
    jobDeadline,
    jobApplyUrl,
    hiringOrganization,
    hiringCount,
  };
}

export function selectHeroAndSecondary(articles: NewsArticle[]): {
  heroLead: NewsArticle | null;
  secondaryLeads: NewsArticle[];
} {
  if (articles.length === 0) {
    return { heroLead: null, secondaryLeads: [] };
  }
  // Prefer high-resolution editorial hard-news with landscape image as the hero lead
  const nonRecruitment = articles.filter((a) => !a.isRecruitmentNotice);
  const pool = nonRecruitment.length > 0 ? nonRecruitment : articles;

  const heroLead =
    pool.find((a) => a.imageUrl && a.isLandscapeImage) ||
    pool.find((a) => Boolean(a.imageUrl)) ||
    pool[0];

  const remaining = pool.filter((a) => a.id !== heroLead.id);
  const secondaryLeads = remaining.slice(0, 4);

  return { heroLead, secondaryLeads };
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const BN_WEEKDAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
];

const BANGABDA_MONTHS = [
  'বৈশাখ',
  'জ্যৈষ্ঠ',
  'আষাঢ়',
  'শ্রাবণ',
  'ভাদ্র',
  'আশ্বিন',
  'কার্তিক',
  'অগ্রহায়ণ',
  'পৌষ',
  'মাঘ',
  'ফাল্গুন',
  'চৈত্র',
];

export function formatNewsDate(isoDate: string, lang: Language): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;

  if (lang === 'en') {
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  const day = toBengaliDigits(date.getDate());
  const month = BN_MONTHS[date.getMonth()];
  const year = toBengaliDigits(date.getFullYear());
  return `${day} ${month} ${year}`;
}

export function formatNewsDateTime(isoDate: string, lang: Language): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;

  if (lang === 'en') {
    return date.toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  const hours = date.getHours();
  const mins = String(date.getMinutes()).padStart(2, '0');
  const h12 = hours % 12 || 12;
  const period = hours < 12 ? 'সকাল' : hours < 17 ? 'দুপুর' : hours < 20 ? 'সন্ধ্যা' : 'রাত';
  return `${formatNewsDate(isoDate, 'bn')}, ${period} ${toBengaliDigits(h12)}:${toBengaliDigits(mins)}`;
}

// Compute approximate revised Bangabda (Bangladesh Bengali calendar) date
export function getBangabdaDateString(date: Date): string {
  const gYear = date.getFullYear();
  const gMonth = date.getMonth(); // 0-11
  const gDay = date.getDate();

  const isLeap = (gYear % 4 === 0 && gYear % 100 !== 0) || gYear % 400 === 0;
  // Pohela Boishakh is April 14
  const startOfYear = new Date(gYear, 3, 14);
  const current = new Date(gYear, gMonth, gDay);

  let bnYear = gYear - 593;
  let diffDays = Math.floor((current.getTime() - startOfYear.getTime()) / 86400000);
  if (diffDays < 0) {
    bnYear -= 1;
    const prevStart = new Date(gYear - 1, 3, 14);
    diffDays = Math.floor((current.getTime() - prevStart.getTime()) / 86400000);
  }

  // Revised Bangladeshi calendar month lengths: first 6 months = 31 days, next 5 = 30 days (Falgun 29 or 30 in leap year), Chaitra = 30
  const monthLengths = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, isLeap ? 30 : 29, 30];
  let mIndex = 0;
  let remaining = diffDays;
  while (mIndex < 11 && remaining >= monthLengths[mIndex]) {
    remaining -= monthLengths[mIndex];
    mIndex += 1;
  }

  const bnDay = remaining + 1;
  return `${toBengaliDigits(bnDay)} ${BANGABDA_MONTHS[mIndex]} ${toBengaliDigits(bnYear)}`;
}

export function getHeaderDateStrings(now: Date = new Date()): {
  bnGregorian: string;
  bnBangabda: string;
  enFull: string;
} {
  const weekdayBn = BN_WEEKDAYS[now.getDay()];
  const bnGregorian = `${weekdayBn}, ${toBengaliDigits(now.getDate())} ${BN_MONTHS[now.getMonth()]} ${toBengaliDigits(now.getFullYear())}`;
  const bnBangabda = getBangabdaDateString(now);
  const enFull = now.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return { bnGregorian, bnBangabda, enFull };
}

export function buildNewsArticleJsonLd(article: NewsArticle, canonicalUrl: string): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: article.title,
    description: article.excerpt,
    datePublished: article.date,
    dateModified: article.modified,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    author: {
      '@type': 'Person',
      name: article.authorName,
    },
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: 'দৈনিক জাহান (Dainik Jahan)',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.dainikjahan.com/images/dainik-jahan-logo.jpg',
      },
    },
    articleSection: article.primaryCategoryName,
    ...(article.imageUrl ? { image: [article.imageUrl] } : {}),
  });
}
