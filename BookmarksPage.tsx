import React from 'react';
import { Trash2 } from 'lucide-react';
import type { Language, NewsArticle, RouteView } from '../types/news';
import { ArticleCard } from './ArticleCard';

interface BookmarksPageProps {
  bookmarks: NewsArticle[];
  lang: Language;
  onRemoveBookmark: (id: number) => void;
  onNavigate: (route: RouteView) => void;
}

export const BookmarksPage: React.FC<BookmarksPageProps> = ({
  bookmarks,
  lang,
  onRemoveBookmark,
  onNavigate,
}) => {
  return (
    <section className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[60vh]">
      <div className="pb-4 mb-6 border-b-2 border-[#991B1B] dark:border-rose-500">
        <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
          {lang === 'en' ? 'Saved Stories' : 'সংরক্ষিত সংবাদ'}
        </h1>
      </div>

      {bookmarks.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-neutral-600 dark:text-neutral-400 mb-5">
            {lang === 'en'
              ? 'You have not saved any stories yet. Open any article and click Save to read it later.'
              : 'আপনি এখনো কোনো সংবাদ সংরক্ষণ করেননি। যেকোনো প্রতিবেদন খুলে “সংরক্ষণ” বোতামে ক্লিক করে রাখুন।'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'home' })}
            className="px-5 py-2.5 text-sm font-semibold bg-[#991B1B] hover:bg-[#7F1D1D] text-white rounded-xl transition-colors"
          >
            {lang === 'en' ? 'Browse Front Page' : 'প্রচ্ছদ দেখুন'}
          </button>
        </div>
      ) : (
        <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
          {bookmarks.map((article) => (
            <div key={article.id} className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <ArticleCard
                  article={article}
                  lang={lang}
                  variant="horizontal"
                  onOpenArticle={(id) => onNavigate({ type: 'article', articleId: id })}
                  onOpenCategory={(cid) => onNavigate({ type: 'category', categoryId: cid })}
                />
              </div>
              <button
                type="button"
                onClick={() => onRemoveBookmark(article.id)}
                className="mt-4 p-2 rounded-lg text-neutral-400 hover:text-[#991B1B] dark:hover:text-rose-400"
                aria-label={lang === 'en' ? `Remove ${article.title}` : `${article.title} সরান`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
