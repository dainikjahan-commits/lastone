import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { CATEGORY_TRANSLATIONS, PRIMARY_NAV_CATEGORY_IDS } from '../data/editorialMeta';
import type { Language, NewsArticle, NewsCategory, RouteView } from '../types/news';
import { toBengaliDigits } from '../utils/newsNormalizer';
import { ArticleCard } from './ArticleCard';

interface SearchPageProps {
  initialQuery: string;
  initialCategoryId?: number;
  categories: NewsCategory[];
  lang: Language;
  onNavigate: (route: RouteView) => void;
}

export const SearchPage: React.FC<SearchPageProps> = ({
  initialQuery,
  initialCategoryId,
  categories,
  lang,
  onNavigate,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [catId, setCatId] = useState<string>(initialCategoryId ? String(initialCategoryId) : '');
  const [results, setResults] = useState<NewsArticle[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const runSearch = async (q: string, c: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ perPage: '12' });
      if (q.trim()) params.set('search', q.trim());
      if (c) params.set('category', c);
      const res = await fetch(`/api/wp/posts?${params.toString()}`).then((r) => r.json());
      setResults(res.items || []);
      setTotal(res.total || (res.items || []).length);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQuery(initialQuery);
    setCatId(initialCategoryId ? String(initialCategoryId) : '');
    void runSearch(initialQuery, initialCategoryId ? String(initialCategoryId) : '');
  }, [initialQuery, initialCategoryId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query, catId);
  };

  return (
    <section className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[60vh]">
      <div className="pb-4 mb-6 border-b-2 border-[#991B1B] dark:border-rose-500">
        <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
          {lang === 'en' ? 'Search Archive' : 'সংবাদ অনুসন্ধান'}
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-8">
        <div className="sm:col-span-6">
          <label htmlFor="archive-search-input" className="sr-only">
            {lang === 'en' ? 'Keywords' : 'অনুসন্ধানের শব্দ'}
          </label>
          <input
            id="archive-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'en' ? 'Search headlines, people, or topics...' : 'শিরোনাম, বিষয় বা ব্যক্তির নাম লিখুন...'
            }
            className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141414] border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100"
          />
        </div>
        <div className="sm:col-span-4">
          <label htmlFor="archive-search-cat" className="sr-only">
            {lang === 'en' ? 'Category' : 'বিভাগ'}
          </label>
          <select
            id="archive-search-cat"
            value={catId}
            onChange={(e) => setCatId(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141414] border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100"
          >
            <option value="">{lang === 'en' ? 'All Sections' : 'সব বিভাগ'}</option>
            {PRIMARY_NAV_CATEGORY_IDS.map((id) => {
              const cat = categories.find((c) => c.id === id);
              const trans = CATEGORY_TRANSLATIONS[id];
              return (
                <option key={id} value={id}>
                  {lang === 'en' ? trans?.en || cat?.nameEn : cat?.name || trans?.bn}
                </option>
              );
            })}
          </select>
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full h-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] rounded-xl transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>{lang === 'en' ? 'Search' : 'খুঁজুন'}</span>
          </button>
        </div>
      </form>

      <div className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mb-4 tabular-nums">
        {loading
          ? lang === 'en'
            ? 'Searching archive...'
            : 'অনুসন্ধান চলছে...'
          : lang === 'en'
            ? `Found ${total} matching reports`
            : `মোট ${toBengaliDigits(total)}টি সংবাদ পাওয়া গেছে`}
      </div>

      {!loading && results.length === 0 ? (
        <div className="py-12 text-center border-t border-neutral-200 dark:border-neutral-800">
          <p className="text-neutral-600 dark:text-neutral-400">
            {lang === 'en'
              ? 'No matching articles found. Try a different keyword or clear the category filter.'
              : 'কোনো মিল পাওয়া যায়নি। অন্য কোনো শব্দ দিয়ে বা বিভাগ পরিবর্তন করে চেষ্টা করুন।'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
          {results.map((item) => (
            <ArticleCard
              key={item.id}
              article={item}
              lang={lang}
              variant="horizontal"
              onOpenArticle={(id) => onNavigate({ type: 'article', articleId: id })}
              onOpenCategory={(cid) => onNavigate({ type: 'category', categoryId: cid })}
            />
          ))}
        </div>
      )}
    </section>
  );
};
