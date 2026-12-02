import { useCallback, useEffect, useState } from 'react';
import { ArchivePage } from './components/ArchivePage';
import { ArticlePage } from './components/ArticlePage';
import { BookmarksPage } from './components/BookmarksPage';
import { CategoryPage } from './components/CategoryPage';
import { Footer } from './components/Footer';
import { EditorialDeskPage } from './components/EditorialDeskPage';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { ReporterPage } from './components/ReporterPage';
import { SearchPage } from './components/SearchPage';
import { SitemapPage } from './components/SitemapPage';
import { TrustPages } from './components/TrustPages';
import { buildBreadcrumbJsonLd, updateSeoMetadata } from './utils/seo';
import type {
  BootstrapPayload,
  Language,
  NewsArticle,
  RouteView,
  TrustPageKey,
} from './types/news';

const TRUST_KEYS = new Set<string>([
  'about',
  'editorial-team',
  'editorial-policy',
  'fact-checking',
  'corrections',
  'ai-policy',
  'right-of-reply',
  'privacy',
  'terms',
  'contact',
]);

function parseRouteFromLocation(): RouteView {
  const params = new URLSearchParams(window.location.search);
  const articleParam = params.get('article');
  if (articleParam && Number.isFinite(Number(articleParam))) {
    return { type: 'article', articleId: Number(articleParam) };
  }
  const categoryParam = params.get('category');
  if (categoryParam && Number.isFinite(Number(categoryParam))) {
    return { type: 'category', categoryId: Number(categoryParam) };
  }
  const authorParam = params.get('author');
  if (authorParam && Number.isFinite(Number(authorParam))) {
    return { type: 'reporter', authorId: Number(authorParam) };
  }
  const searchParam = params.get('search');
  if (searchParam !== null) {
    const cat = params.get('cat');
    return {
      type: 'search',
      query: searchParam,
      categoryId: cat && Number.isFinite(Number(cat)) ? Number(cat) : undefined,
    };
  }
  const pageParam = params.get('page');
  if (pageParam && TRUST_KEYS.has(pageParam)) {
    return { type: 'trust', pageKey: pageParam as TrustPageKey };
  }
  if (params.get('bookmarks') === '1') {
    return { type: 'bookmarks' };
  }
  if (params.get('archive') === '1') {
    return { type: 'archive' };
  }
  if (params.get('sitemap') === '1') {
    return { type: 'sitemap' };
  }
  if (params.get('desk') === '1') {
    return { type: 'editorial-desk' };
  }
  return { type: 'home' };
}

function buildUrlForRoute(route: RouteView): string {
  const params = new URLSearchParams();
  switch (route.type) {
    case 'article':
      params.set('article', String(route.articleId));
      break;
    case 'category':
      params.set('category', String(route.categoryId));
      break;
    case 'reporter':
      params.set('author', String(route.authorId));
      break;
    case 'search':
      params.set('search', route.query);
      if (route.categoryId) params.set('cat', String(route.categoryId));
      break;
    case 'trust':
      params.set('page', route.pageKey);
      break;
    case 'bookmarks':
      params.set('bookmarks', '1');
      break;
    case 'archive':
      params.set('archive', '1');
      break;
    case 'sitemap':
      params.set('sitemap', '1');
      break;
    case 'editorial-desk':
      params.set('desk', '1');
      break;
    case 'home':
    default:
      return window.location.pathname;
  }
  return `${window.location.pathname}?${params.toString()}`;
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('dj_lang');
      return saved === 'en' ? 'en' : 'bn';
    } catch {
      return 'bn';
    }
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('dj_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [bookmarks, setBookmarks] = useState<NewsArticle[]>(() => {
    try {
      const raw = localStorage.getItem('dj_bookmarks');
      return raw ? (JSON.parse(raw) as NewsArticle[]) : [];
    } catch {
      return [];
    }
  });

  const [route, setRoute] = useState<RouteView>(() => parseRouteFromLocation());
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadBootstrap = useCallback(() => {
    setLoading(true);
    setError(false);
    fetch('/api/wp/bootstrap')
      .then((res) => {
        if (!res.ok) throw new Error('Bootstrap error');
        return res.json();
      })
      .then((payload: BootstrapPayload) => {
        setBootstrap(payload);
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('dj_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('dj_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem('dj_bookmarks', JSON.stringify(bookmarks));
    } catch {
      // ignore
    }
  }, [bookmarks]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const article = route.type === 'article'
      ? [...(bootstrap?.latestArticles || []), ...(bootstrap?.popularArticles || [])].find((item) => item.id === route.articleId)
      : undefined;
    const pageName = route.type === 'home'
      ? (lang === 'bn' ? 'প্রচ্ছদ' : 'Home')
      : route.type === 'editorial-desk'
        ? (lang === 'bn' ? 'সম্পাদকীয় যাচাই ডেস্ক' : 'Editorial workflow')
        : route.type === 'article'
          ? (article?.title || (lang === 'bn' ? 'সংবাদ' : 'Article'))
          : route.type === 'category'
            ? (lang === 'bn' ? 'বিভাগীয় সংবাদ' : 'Category news')
            : route.type === 'search'
              ? (lang === 'bn' ? 'সংবাদ অনুসন্ধান' : 'Search')
              : route.type === 'reporter'
                ? (lang === 'bn' ? 'প্রতিবেদক' : 'Reporter')
                : route.type === 'trust'
                  ? route.pageKey
                  : route.type === 'bookmarks'
                    ? (lang === 'bn' ? 'সংরক্ষিত সংবাদ' : 'Bookmarks')
                    : route.type === 'archive'
                      ? (lang === 'bn' ? 'সংবাদ আর্কাইভ' : 'News archive')
                      : (lang === 'bn' ? 'সাইটম্যাপ' : 'Sitemap');
    const title = `${pageName} | দৈনিক জাহান — Dainik Jahan`;
    const description = article?.excerpt || (lang === 'bn'
      ? 'দৈনিক জাহানের নির্ভরযোগ্য সংবাদ, জনস্বার্থ প্রতিবেদন এবং সম্পাদকীয় নীতিমালা।'
      : 'Trusted reporting, public-interest journalism and transparent editorial standards from Dainik Jahan.');
    const routeUrl = `${window.location.origin}${window.location.pathname}${window.location.search}`;
    updateSeoMetadata({
      title,
      description,
      url: routeUrl,
      image: article?.imageUrl || '/images/dainik-jahan-logo.jpg',
      type: article ? 'article' : 'website',
      jsonLd: buildBreadcrumbJsonLd([
        { name: 'Dainik Jahan', url: window.location.origin },
        { name: pageName, url: routeUrl },
      ]),
    });
    document.head.querySelector('meta[name="robots"]')?.setAttribute(
      'content',
      route.type === 'editorial-desk' ? 'noindex, nofollow' : 'index, follow'
    );
  }, [route, lang, bootstrap]);

  const navigate = useCallback((nextRoute: RouteView) => {
    setRoute(nextRoute);
    const nextUrl = buildUrlForRoute(nextRoute);
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.pushState(null, '', nextUrl);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const toggleBookmark = useCallback((article: NewsArticle) => {
    setBookmarks((prev) => {
      const exists = prev.some((a) => a.id === article.id);
      if (exists) {
        return prev.filter((a) => a.id !== article.id);
      }
      return [article, ...prev];
    });
  }, []);

  const removeBookmark = useCallback((id: number) => {
    setBookmarks((prev) => prev.filter((a) => a.id !== id));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-900 dark:bg-[#0A0A0A] dark:text-neutral-100 transition-colors duration-200">
      <Header
        lang={lang}
        onToggleLang={setLang}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        categories={bootstrap?.categories || []}
        breakingArticles={bootstrap?.breakingTicker || []}
        savedCount={bookmarks.length}
        activeRoute={route}
        isLiveConnected={bootstrap?.source === 'live-wp'}
        onNavigate={navigate}
      />

      <main className="flex-1">
        {loading && !bootstrap ? (
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-10 animate-pulse space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-6 space-y-4">
                <div className="aspect-[16/10] bg-neutral-200 dark:bg-neutral-800 rounded-xl" />
                <div className="h-8 w-5/6 bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
                <div className="h-4 w-full bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
              </div>
              <div className="lg:col-span-3 space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-16 bg-neutral-200 dark:bg-neutral-800 rounded-xl" />
                ))}
              </div>
              <div className="lg:col-span-3 space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-14 bg-neutral-200 dark:bg-neutral-800 rounded-xl" />
                ))}
              </div>
            </div>
          </div>
        ) : error && !bootstrap ? (
          <div className="max-w-[640px] mx-auto px-4 py-20 text-center">
            <h1 className="font-editorial text-2xl font-bold mb-3">
              {lang === 'en' ? 'Unable to load newsroom feed' : 'সংবাদ লোড করা যায়নি'}
            </h1>
            <p className="text-neutral-600 dark:text-neutral-400 mb-6">
              {lang === 'en'
                ? 'Please check your connection and try refreshing the edition.'
                : 'অনুগ্রহ করে সংযোগ পরীক্ষা করে পুনরায় চেষ্টা করুন।'}
            </p>
            <button
              type="button"
              onClick={loadBootstrap}
              className="px-5 py-2.5 text-sm font-semibold bg-[#991B1B] hover:bg-[#7F1D1D] text-white rounded-xl transition-colors"
            >
              {lang === 'en' ? 'Retry' : 'পুনরায় চেষ্টা করুন'}
            </button>
          </div>
        ) : bootstrap ? (
          <>
            {route.type === 'home' && (
              <HomePage data={bootstrap} lang={lang} onNavigate={navigate} />
            )}

            {route.type === 'category' && (
              <CategoryPage
                categoryId={route.categoryId}
                categories={bootstrap.categories}
                lang={lang}
                onNavigate={navigate}
              />
            )}

            {route.type === 'article' && (
              <ArticlePage
                articleId={route.articleId}
                lang={lang}
                popularArticles={bootstrap.popularArticles}
                isBookmarked={bookmarks.some((b) => b.id === route.articleId)}
                onToggleBookmark={toggleBookmark}
                onNavigate={navigate}
              />
            )}

            {route.type === 'search' && (
              <SearchPage
                initialQuery={route.query}
                initialCategoryId={route.categoryId}
                categories={bootstrap.categories}
                lang={lang}
                onNavigate={navigate}
              />
            )}

            {route.type === 'reporter' && (
              <ReporterPage
                authorId={route.authorId}
                users={bootstrap.users}
                lang={lang}
                onNavigate={navigate}
              />
            )}

            {route.type === 'trust' && (
              <TrustPages
                pageKey={route.pageKey}
                wpPages={bootstrap.pages}
                lang={lang}
                onNavigate={navigate}
              />
            )}

            {route.type === 'bookmarks' && (
              <BookmarksPage
                bookmarks={bookmarks}
                lang={lang}
                onRemoveBookmark={removeBookmark}
                onNavigate={navigate}
              />
            )}

            {route.type === 'archive' && (
              <ArchivePage lang={lang} onNavigate={navigate} />
            )}

            {route.type === 'sitemap' && (
              <SitemapPage data={bootstrap} lang={lang} onNavigate={navigate} />
            )}

            {route.type === 'editorial-desk' && <EditorialDeskPage lang={lang} />}
          </>
        ) : null}
      </main>

      <Footer lang={lang} onNavigate={navigate} />
    </div>
  );
}
