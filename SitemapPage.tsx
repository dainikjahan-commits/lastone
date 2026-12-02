import React, { useEffect } from 'react';
import { Archive, ExternalLink, FileText, FolderTree, Globe, ShieldCheck } from 'lucide-react';
import { CATEGORY_TRANSLATIONS, TRUST_NAV_ITEMS } from '../data/editorialMeta';
import type { BootstrapPayload, Language, RouteView } from '../types/news';
import { formatNewsDate, toBengaliDigits } from '../utils/newsNormalizer';

interface SitemapPageProps {
  data: BootstrapPayload;
  lang: Language;
  onNavigate: (route: RouteView) => void;
}

export const SitemapPage: React.FC<SitemapPageProps> = ({ data, lang, onNavigate }) => {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const activeCategories = data.categories.filter((c) => c.count > 0);
  const recentStories = data.latestArticles.slice(0, 12);

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 min-h-[65vh] space-y-10">
      <div className="pb-5 border-b-2 border-[#991B1B] dark:border-rose-500 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-1">
            <button type="button" onClick={() => onNavigate({ type: 'home' })} className="hover:underline">
              {lang === 'en' ? 'Home' : 'প্রচ্ছদ'}
            </button>{' '}
            / {lang === 'en' ? 'Sitemap' : 'সাইটম্যাপ'}
          </div>
          <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-neutral-950 dark:text-white flex items-center gap-3">
            <FolderTree className="w-7 h-7 text-[#991B1B] dark:text-rose-400 shrink-0" />
            <span>{lang === 'en' ? 'Dainik Jahan Sitemap' : 'দৈনিক জাহান — সম্পূর্ণ সাইটম্যাপ'}</span>
          </h1>
          <p className="mt-2 text-sm sm:text-base text-neutral-600 dark:text-neutral-300 max-w-2xl">
            {lang === 'en'
              ? 'Navigate every news section, editorial policy, archive collection, and recent report on Dainik Jahan.'
              : 'দৈনিক জাহানের সব সংবাদ বিভাগ, সম্পর্কে, গোপনীয়তা নীতি, আর্কাইভ এবং সাম্প্রতিক প্রতিবেদনের তালিকা।'}
          </p>
        </div>

        <a
          href="/sitemap.xml"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold bg-[#991B1B] hover:bg-[#7F1D1D] text-white rounded-xl transition-colors self-start sm:self-auto"
        >
          <Globe className="w-4 h-4" />
          <span>{lang === 'en' ? 'Open XML Sitemap' : 'XML সাইটম্যাপ দেখুন'}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* News Sections */}
        <div className="lg:col-span-5 p-6 bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-800 rounded-2xl">
          <h2 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white pb-3 mb-4 border-b border-neutral-200 dark:border-neutral-800">
            {lang === 'en' ? 'News Sections' : 'সংবাদ বিভাগসমূহ'}
          </h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activeCategories.map((cat) => {
              const trans = CATEGORY_TRANSLATIONS[cat.id];
              return (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'category', categoryId: cat.id, slug: cat.nameEn })}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium bg-white dark:bg-[#18181B] border border-neutral-200 dark:border-neutral-800 rounded-xl hover:border-[#991B1B] hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors"
                  >
                    <span>{lang === 'en' ? trans?.en || cat.nameEn : cat.name || trans?.bn}</span>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                      {lang === 'en' ? cat.count : toBengaliDigits(cat.count)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* About, Privacy, Trust & Archive */}
        <div className="lg:col-span-7 space-y-8">
          <div className="p-6 bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-800 rounded-2xl">
            <h2 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white pb-3 mb-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#991B1B] dark:text-rose-400" />
              <span>{lang === 'en' ? 'About, Privacy & Editorial Standards' : 'সম্পর্কে, গোপনীয়তা ও নীতিমালা'}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TRUST_NAV_ITEMS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate({ type: 'trust', pageKey: item.key })}
                  className="text-left px-3.5 py-2.5 text-sm font-medium bg-white dark:bg-[#18181B] border border-neutral-200 dark:border-neutral-800 rounded-xl hover:border-[#991B1B] hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors"
                >
                  {lang === 'en' ? item.labelEn : item.labelBn}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onNavigate({ type: 'archive' })}
                className="text-left px-3.5 py-2.5 text-sm font-semibold bg-[#111111] text-white hover:bg-[#991B1B] rounded-xl transition-colors flex items-center gap-2"
              >
                <Archive className="w-4 h-4 shrink-0" />
                <span>{lang === 'en' ? 'Permanent Archive (Archive.org)' : 'স্থায়ী আর্কাইভ (Archive.org)'}</span>
              </button>
            </div>
          </div>

          <div className="p-6 bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-800 rounded-2xl">
            <h2 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white pb-3 mb-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#991B1B] dark:text-rose-400" />
              <span>{lang === 'en' ? 'Recent Headlines' : 'সাম্প্রতিক প্রকাশিত প্রতিবেদন'}</span>
            </h2>
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {recentStories.map((story) => (
                <li key={story.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'article', articleId: story.id })}
                    className="text-left text-sm font-semibold text-neutral-900 dark:text-neutral-100 hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors"
                  >
                    {story.title}
                  </button>
                  <span className="text-xs text-neutral-500 dark:text-neutral-400 shrink-0 tabular-nums">
                    {formatNewsDate(story.date, lang)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
