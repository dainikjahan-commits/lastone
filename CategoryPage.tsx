import React, { useEffect, useState } from 'react';
import { CATEGORY_TRANSLATIONS } from '../data/editorialMeta';
import type { Language, NewsArticle, NewsCategory, RouteView } from '../types/news';
import { toBengaliDigits } from '../utils/newsNormalizer';
import { ArticleCard } from './ArticleCard';

interface CategoryPageProps {
  categoryId: number;
  categories: NewsCategory[];
  lang: Language;
  onNavigate: (route: RouteView) => void;
}

export const CategoryPage: React.FC<CategoryPageProps> = ({
  categoryId,
  categories,
  lang,
  onNavigate,
}) => {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const catObj = categories.find((c) => c.id === categoryId);
  const trans = CATEGORY_TRANSLATIONS[categoryId];
  const catTitle = lang === 'en' ? trans?.en || catObj?.nameEn || 'News' : catObj?.name || trans?.bn || 'সংবাদ';

  useEffect(() => {
    let active = true;
    setLoading(true);
    setPage(1);
    window.scrollTo({ top: 0, behavior: 'auto' });

    fetch(`/api/wp/posts?category=${categoryId}&page=1&perPage=12`)
      .then((r) => r.json())
      .then((res) => {
        if (!active) return;
        setArticles(res.items || []);
        setTotalPages(res.totalPages || 1);
        setTotal(res.total || (res.items || []).length);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [categoryId]);

  const handleLoadMore = async () => {
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/wp/posts?category=${categoryId}&page=${nextPage}&perPage=12`).then(
        (r) => r.json()
      );
      setArticles((prev) => {
        const seen = new Set(prev.map((a) => a.id));
        const incoming = (res.items || []).filter((a: NewsArticle) => !seen.has(a.id));
        return [...prev, ...incoming];
      });
      setPage(nextPage);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[60vh]">
      <div className="pb-4 mb-8 border-b-2 border-[#991B1B] dark:border-rose-500 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-1">
            <button type="button" onClick={() => onNavigate({ type: 'home' })} className="hover:underline">
              {lang === 'en' ? 'Home' : 'প্রচ্ছদ'}
            </button>{' '}
            / {catTitle}
          </div>
          <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-neutral-900 dark:text-white">
            {catTitle}
          </h1>
          {catObj?.description && (
            <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl">
              {catObj.description}
            </p>
          )}
        </div>
        {total > 0 && (
          <div className="text-xs sm:text-sm font-medium text-neutral-500 dark:text-neutral-400 tabular-nums">
            {lang === 'en'
              ? `${total} published reports`
              : `মোট ${toBengaliDigits(total)}টি প্রতিবেদন`}
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 animate-pulse">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-[16/10] bg-neutral-200 dark:bg-neutral-800 rounded-xl" />
              <div className="h-5 w-4/5 bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
              <div className="h-4 w-full bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
            </div>
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-base text-neutral-600 dark:text-neutral-400 mb-4">
            {lang === 'en'
              ? 'No published articles found in this section yet.'
              : 'এই বিভাগে এখনো কোনো প্রতিবেদন প্রকাশিত হয়নি।'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'home' })}
            className="px-5 py-2.5 text-sm font-semibold bg-[#991B1B] hover:bg-[#7F1D1D] text-white rounded-xl transition-colors"
          >
            {lang === 'en' ? 'Back to Home' : 'প্রচ্ছদে ফিরে যান'}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {articles.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                lang={lang}
                onOpenArticle={(id) => onNavigate({ type: 'article', articleId: id })}
                onOpenCategory={(cid) => onNavigate({ type: 'category', categoryId: cid })}
              />
            ))}
          </div>

          {page < totalPages && (
            <div className="mt-12 text-center">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="px-6 py-2.5 text-sm font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] rounded-xl transition-colors disabled:opacity-60"
              >
                {loadingMore
                  ? lang === 'en'
                    ? 'Loading...'
                    : 'লোড হচ্ছে...'
                  : lang === 'en'
                    ? 'Load More Reports'
                    : 'আরও সংবাদ লোড করুন'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};
