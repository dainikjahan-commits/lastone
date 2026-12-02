import React from 'react';
import type { Language, NewsArticle } from '../types/news';
import { formatNewsDate, toBengaliDigits } from '../utils/newsNormalizer';
import { NewsImage } from './NewsImage';

interface ArticleCardProps {
  article: NewsArticle;
  lang: Language;
  variant?: 'standard' | 'horizontal' | 'compact' | 'dark-feature';
  onOpenArticle: (id: number) => void;
  onOpenCategory?: (categoryId: number) => void;
  showExcerpt?: boolean;
}

export const ArticleCard: React.FC<ArticleCardProps> = ({
  article,
  lang,
  variant = 'standard',
  onOpenArticle,
  onOpenCategory,
  showExcerpt = true,
}) => {
  const catLabel = lang === 'en' ? article.primaryCategoryNameEn : article.primaryCategoryName;
  const dateLabel = formatNewsDate(article.date, lang);
  const readMinLabel =
    lang === 'en'
      ? `${article.readingTimeMinutes} min read`
      : `${toBengaliDigits(article.readingTimeMinutes)} মি. পাঠ`;

  const editorialTypeLabel = article.isOpinionOrAnalysis
    ? lang === 'en'
      ? 'Opinion & Analysis'
      : 'মতামত ও বিশ্লেষণ'
    : article.isInvestigativeOrSpecial
      ? lang === 'en'
        ? 'Special Report'
        : 'বিশেষ প্রতিবেদন'
      : null;

  if (variant === 'compact') {
    return (
      <article className="group py-3 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
        <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1">
          {onOpenCategory ? (
            <button
              type="button"
              onClick={() => onOpenCategory(article.primaryCategoryId)}
              className="font-semibold text-[#991B1B] dark:text-rose-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B]"
            >
              {catLabel}
            </button>
          ) : (
            <span className="font-semibold text-[#991B1B] dark:text-rose-400">{catLabel}</span>
          )}
          <span aria-hidden="true">·</span>
          <time dateTime={article.date} className="tabular-nums">
            {dateLabel}
          </time>
        </div>
        <h3 className="font-editorial text-[15px] sm:text-base font-semibold leading-snug text-neutral-900 dark:text-neutral-100">
          <button
            type="button"
            onClick={() => onOpenArticle(article.id)}
            className="text-left hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B]"
          >
            {article.title}
          </button>
        </h3>
      </article>
    );
  }

  if (variant === 'horizontal') {
    return (
      <article className="group grid grid-cols-12 gap-4 py-4 border-b border-slate-200 dark:border-slate-800 last:border-b-0 items-start">
        <div className="col-span-4 sm:col-span-4">
          <button
            type="button"
            onClick={() => onOpenArticle(article.id)}
            className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B]"
            aria-label={article.title}
          >
            <NewsImage
              src={article.imageUrl}
              alt={article.title}
              aspectClass="aspect-[4/3]"
              className="rounded-xl"
              categoryLabel={catLabel}
            />
          </button>
        </div>
        <div className="col-span-8 sm:col-span-8 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500 dark:text-neutral-400 mb-1">
            <span className="font-semibold text-[#991B1B] dark:text-rose-400">{catLabel}</span>
            {editorialTypeLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-amber-800 dark:text-amber-300">
                  {editorialTypeLabel}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <time dateTime={article.date} className="tabular-nums">
              {dateLabel}
            </time>
          </div>
          <h3 className="font-editorial text-base sm:text-lg font-bold leading-snug text-neutral-900 dark:text-neutral-100">
            <button
              type="button"
              onClick={() => onOpenArticle(article.id)}
              className="text-left hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B]"
            >
              {article.title}
            </button>
          </h3>
          {showExcerpt && (
            <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
              {article.excerpt}
            </p>
          )}
        </div>
      </article>
    );
  }

  if (variant === 'dark-feature') {
    return (
      <article className="group flex flex-col">
        <button
          type="button"
          onClick={() => onOpenArticle(article.id)}
          className="block w-full text-left mb-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
          aria-label={article.title}
        >
          <NewsImage
            src={article.imageUrl}
            alt={article.title}
            aspectClass="aspect-[16/10]"
            className="rounded-xl"
            categoryLabel={catLabel}
          />
        </button>
        <div className="flex items-center gap-2 text-xs text-neutral-300 mb-1.5">
          <span className="font-semibold text-rose-400">{editorialTypeLabel || catLabel}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={article.date} className="tabular-nums">
            {dateLabel}
          </time>
        </div>
        <h3 className="font-editorial text-lg font-bold leading-snug text-white">
          <button
            type="button"
            onClick={() => onOpenArticle(article.id)}
            className="text-left hover:text-rose-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
          >
            {article.title}
          </button>
        </h3>
        {showExcerpt && (
          <p className="mt-2 text-sm text-neutral-300 line-clamp-2 leading-relaxed">
            {article.excerpt}
          </p>
        )}
      </article>
    );
  }

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => onOpenArticle(article.id)}
        className="block w-full text-left mb-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B]"
        aria-label={article.title}
      >
        <NewsImage
          src={article.imageUrl}
          alt={article.title}
          aspectClass="aspect-[16/10]"
          className="rounded-xl"
          categoryLabel={catLabel}
        />
      </button>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
        {onOpenCategory ? (
          <button
            type="button"
            onClick={() => onOpenCategory(article.primaryCategoryId)}
            className="font-semibold text-[#991B1B] dark:text-rose-400 hover:underline"
          >
            {catLabel}
          </button>
        ) : (
          <span className="font-semibold text-[#991B1B] dark:text-rose-400">{catLabel}</span>
        )}
        {editorialTypeLabel && (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-amber-800 dark:text-amber-300">
              {editorialTypeLabel}
            </span>
          </>
        )}
        <span aria-hidden="true">·</span>
        <time dateTime={article.date} className="tabular-nums">
          {dateLabel}
        </time>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{readMinLabel}</span>
      </div>
      <h3 className="font-editorial text-lg font-bold leading-snug text-neutral-900 dark:text-neutral-100">
        <button
          type="button"
          onClick={() => onOpenArticle(article.id)}
          className="text-left hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B]"
        >
          {article.title}
        </button>
      </h3>
      {showExcerpt && (
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
          {article.excerpt}
        </p>
      )}
    </article>
  );
};
