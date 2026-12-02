export type Language = 'bn' | 'en';

export type RouteView =
  | { type: 'home' }
  | { type: 'category'; categoryId: number; slug?: string }
  | { type: 'article'; articleId: number }
  | { type: 'search'; query: string; categoryId?: number }
  | { type: 'reporter'; authorId: number }
  | { type: 'trust'; pageKey: TrustPageKey }
  | { type: 'bookmarks' }
  | { type: 'archive' }
  | { type: 'sitemap' }
  | { type: 'editorial-desk' };

export type TrustPageKey =
  | 'about'
  | 'editorial-team'
  | 'editorial-policy'
  | 'fact-checking'
  | 'corrections'
  | 'ai-policy'
  | 'right-of-reply'
  | 'privacy'
  | 'terms'
  | 'contact';

export interface NewsCategory {
  id: number;
  name: string;
  nameEn: string;
  slug: string;
  count: number;
  description?: string;
}

export interface ReporterProfile {
  id: number;
  name: string;
  nameEn: string;
  slug: string;
  roleBn: string;
  roleEn: string;
  bioBn: string;
  bioEn: string;
  avatarUrl: string;
}

export interface NewsArticle {
  id: number;
  slug: string;
  link: string;
  title: string;
  excerpt: string;
  contentHtml: string;
  plainText: string;
  date: string;
  modified: string;
  imageUrl: string | null;
  imageCaption: string;
  isLandscapeImage: boolean;
  categoryIds: number[];
  primaryCategoryId: number;
  primaryCategoryName: string;
  primaryCategoryNameEn: string;
  authorId: number;
  authorName: string;
  authorAvatar: string;
  readingTimeMinutes: number;
  isOpinionOrAnalysis: boolean;
  isInvestigativeOrSpecial: boolean;
  isRecruitmentNotice: boolean;
  jobDeadline?: string;
  jobApplyUrl?: string;
  hiringOrganization?: string;
  hiringCount?: string;
}

export interface NewsComment {
  id: number;
  postId: number;
  authorName: string;
  date: string;
  contentHtml: string;
}

export interface InstitutionalPage {
  id: number;
  slug: string;
  link: string;
  title: string;
  contentHtml: string;
  modified: string;
}

export interface BootstrapPayload {
  source: 'live-wp' | 'cached-snapshot';
  fetchedAt: string;
  categories: NewsCategory[];
  users: ReporterProfile[];
  heroLead: NewsArticle | null;
  secondaryLeads: NewsArticle[];
  breakingTicker: NewsArticle[];
  latestArticles: NewsArticle[];
  popularArticles: NewsArticle[];
  editorsPicks: NewsArticle[];
  sections: Record<string, NewsArticle[]>;
  pages: InstitutionalPage[];
}
