import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  MessageSquare,
  Printer,
  Share2,
} from 'lucide-react';
import type { Language, NewsArticle, NewsComment, RouteView } from '../types/news';
import { buildNewsArticleJsonLd, formatNewsDateTime, toBengaliDigits } from '../utils/newsNormalizer';
import { buildJobPostingJsonLd, updateSeoMetadata } from '../utils/seo';
import { isFutureDeadline } from '../utils/editorialWorkflow';
import { ArticleCard } from './ArticleCard';
import { NewsImage } from './NewsImage';

interface ArticlePageProps {
  articleId: number;
  lang: Language;
  popularArticles: NewsArticle[];
  isBookmarked: boolean;
  onToggleBookmark: (article: NewsArticle) => void;
  onNavigate: (route: RouteView) => void;
}

interface ArticleDetailResponse {
  article: NewsArticle;
  comments: NewsComment[];
  related: NewsArticle[];
  prevArticle: NewsArticle | null;
  nextArticle: NewsArticle | null;
}

export const ArticlePage: React.FC<ArticlePageProps> = ({
  articleId,
  lang,
  popularArticles,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
}) => {
  const [detail, setDetail] = useState<ArticleDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [copied, setCopied] = useState(false);
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    window.scrollTo({ top: 0, behavior: 'auto' });

    fetch(`/api/wp/post/${articleId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Not found');
        return res.json();
      })
      .then((data: ArticleDetailResponse) => {
        if (!active) return;
        setDetail(data);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError(true);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [articleId]);

  useEffect(() => {
    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setReadProgress(0);
        return;
      }
      setReadProgress(Math.min(100, Math.max(0, Math.round((window.scrollY / docHeight) * 100))));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!detail?.article) return;
    const { article } = detail;
    let articleSchema: Record<string, unknown> | undefined;
    if (article.isRecruitmentNotice && article.jobDeadline && article.jobApplyUrl && article.hiringOrganization && Number.isFinite(Date.parse(article.date)) && isFutureDeadline(article.jobDeadline)) {
      articleSchema = buildJobPostingJsonLd({
        title: article.title,
        organization: article.hiringOrganization,
        datePosted: article.date,
        validThrough: article.jobDeadline,
        applyUrl: article.jobApplyUrl,
        description: article.plainText,
        location: 'Bangladesh',
      });
    } else {
      try {
        articleSchema = JSON.parse(buildNewsArticleJsonLd(article, article.link || window.location.href)) as Record<string, unknown>;
      } catch {
        articleSchema = undefined;
      }
    }
    updateSeoMetadata({
      title: `${article.title} | দৈনিক জাহান — Dainik Jahan`,
      description: article.excerpt,
      url: article.link || window.location.href,
      image: article.imageUrl,
      type: 'article',
      jsonLd: articleSchema,
    });
  }, [detail]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-12 animate-pulse space-y-5">
        <div className="h-4 w-40 bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
        <div className="h-10 w-5/6 bg-neutral-200 dark:bg-neutral-800 rounded-xl" />
        <div className="h-64 w-full bg-neutral-200 dark:bg-neutral-800 rounded-xl" />
        <div className="space-y-3 pt-4">
          <div className="h-4 w-full bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
          <div className="h-4 w-11/12 bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
          <div className="h-4 w-4/5 bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
        </div>
      </div>
    );
  }

  if (error || !detail?.article) {
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-16 text-center">
        <h1 className="font-editorial text-2xl font-bold text-neutral-900 dark:text-white mb-3">
          {lang === 'en' ? 'Article Not Found' : 'সংবাদটি পাওয়া যায়নি'}
        </h1>
        <p className="text-neutral-600 dark:text-neutral-400 mb-6">
          {lang === 'en'
            ? 'The requested article could not be loaded or may have been moved.'
            : 'অনুরোধকৃত প্রতিবেদনটি এই মুহূর্তে লোড করা যায়নি।'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ type: 'home' })}
          className="px-5 py-2.5 text-sm font-semibold bg-[#991B1B] hover:bg-[#7F1D1D] text-white rounded-xl transition-colors"
        >
          {lang === 'en' ? 'Return to Front Page' : 'প্রচ্ছদে ফিরে যান'}
        </button>
      </div>
    );
  }

  const { article, comments, related, prevArticle, nextArticle } = detail;
  const isActiveJobCircular = Boolean(
    article.isRecruitmentNotice
      && article.jobDeadline
      && article.jobApplyUrl
      && article.hiringOrganization
      && Number.isFinite(Date.parse(article.date))
      && isFutureDeadline(article.jobDeadline)
  );
  const shareUrl = encodeURIComponent(article.link || window.location.href);
  const shareTitle = encodeURIComponent(article.title);
  const proseSizeClass =
    fontSize === 'sm' ? 'text-[15px]' : fontSize === 'lg' ? 'text-[19px]' : 'text-[17px]';

  return (
    <>
      {/* Reading Progress Bar */}
      <div
        className="no-print fixed top-0 left-0 right-0 h-1 z-50 bg-transparent pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="h-full bg-[#991B1B] dark:bg-rose-500 transition-[width] duration-100"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      <article className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Print-only masthead */}
        <div className="hidden print-only-header mb-6 pb-4 border-b border-neutral-400">
          <img src="/images/dainik-jahan-logo.jpg" alt="দৈনিক জাহান" className="h-12 w-auto" />
        </div>

        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="no-print flex items-center gap-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mb-5">
          <button type="button" onClick={() => onNavigate({ type: 'home' })} className="hover:underline">
            {lang === 'en' ? 'Home' : 'প্রচ্ছদ'}
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'category', categoryId: article.primaryCategoryId })}
            className="font-semibold text-[#991B1B] dark:text-rose-400 hover:underline"
          >
            {lang === 'en' ? article.primaryCategoryNameEn : article.primaryCategoryName}
          </button>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Main Reading Column (8 cols) */}
          <div className="lg:col-span-8">
            <header className="mb-6">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-[#991B1B] dark:text-rose-400 mb-2.5">
                <span>{lang === 'en' ? article.primaryCategoryNameEn : article.primaryCategoryName}</span>
                {article.isOpinionOrAnalysis && (
                  <>
                    <span aria-hidden="true" className="text-neutral-400">
                      ·
                    </span>
                    <span className="text-amber-800 dark:text-amber-300">
                      {lang === 'en' ? 'Opinion & Analysis (Editorial Desk)' : 'মতামত ও বিশ্লেষণ'}
                    </span>
                  </>
                )}
                {!article.isOpinionOrAnalysis && (
                  <>
                    <span aria-hidden="true" className="text-neutral-400">
                      ·
                    </span>
                    <span className="text-neutral-500 dark:text-neutral-400 font-normal">
                      {lang === 'en' ? 'Verified News Report' : 'সংবাদ প্রতিবেদন'}
                    </span>
                  </>
                )}
              </div>

              <h1 className="font-editorial text-2xl sm:text-4xl font-bold leading-[1.24] text-neutral-900 dark:text-white">
                {article.title}
              </h1>

              {article.excerpt && (
                <p className="mt-3 text-base sm:text-lg text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {article.excerpt}
                </p>
              )}

              {article.isRecruitmentNotice && (
                <aside className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30" aria-label={lang === 'en' ? 'Job circular details' : 'চাকরির বিজ্ঞপ্তির তথ্য'}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-emerald-950 dark:text-emerald-100">{article.hiringOrganization || (lang === 'en' ? 'Recruiting organization' : 'নিয়োগকারী প্রতিষ্ঠান')}</p>
                      {article.hiringCount && <p className="mt-1 text-sm text-emerald-900 dark:text-emerald-200">{lang === 'en' ? 'Positions:' : 'পদসংখ্যা:'} {article.hiringCount}</p>}
                      {article.jobDeadline && <p className="mt-1 text-xs text-emerald-900 dark:text-emerald-200">{lang === 'en' ? 'Deadline:' : 'শেষ তারিখ:'} <time dateTime={article.jobDeadline}>{article.jobDeadline}</time></p>}
                    </div>
                    {isActiveJobCircular ? (
                      <a href={article.jobApplyUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center rounded-lg bg-emerald-800 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2">
                        {lang === 'en' ? 'Official apply page' : 'অফিশিয়াল আবেদন'}
                      </a>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-950 dark:text-emerald-200">{article.jobDeadline && !isFutureDeadline(article.jobDeadline) ? (lang === 'en' ? 'Deadline passed' : 'আবেদনের সময় শেষ') : (lang === 'en' ? 'Verify details with the official source' : 'অফিশিয়াল সূত্রে তথ্য যাচাই করুন')}</span>
                    )}
                  </div>
                </aside>
              )}

              {/* Author & Timestamps + Reading Toolbar */}
              <div className="mt-6 pt-4 pb-4 border-y border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src={article.authorAvatar}
                    alt={article.authorName}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border border-neutral-200 dark:border-neutral-700"
                  />
                  <div>
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'reporter', authorId: article.authorId })}
                      className="text-sm font-bold text-neutral-900 dark:text-white hover:underline block text-left"
                    >
                      {article.authorName}
                    </button>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 flex flex-wrap items-center gap-x-2">
                      <span>
                        {lang === 'en' ? 'Published:' : 'প্রকাশ:'}{' '}
                        <time dateTime={article.date}>{formatNewsDateTime(article.date, lang)}</time>
                      </span>
                      {article.modified !== article.date && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {lang === 'en' ? 'Updated:' : 'আপডেট:'}{' '}
                            <time dateTime={article.modified}>{formatNewsDateTime(article.modified, lang)}</time>
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {lang === 'en'
                          ? `${article.readingTimeMinutes} min read`
                          : `${toBengaliDigits(article.readingTimeMinutes)} মিনিটের পাঠ`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Reading & Share Toolbar */}
                <div className="no-print flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center border border-neutral-300 dark:border-neutral-700 rounded-xl overflow-hidden" role="group" aria-label={lang === 'en' ? 'Font size' : 'ফন্টের আকার'}>
                    {(['sm', 'md', 'lg'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setFontSize(sz)}
                        className={`px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                          fontSize === sz
                            ? 'bg-[#991B1B] text-white'
                            : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                      >
                        {sz === 'sm' ? 'অ-' : sz === 'md' ? 'অ' : 'অ+'}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleBookmark(article)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border rounded-xl transition-colors ${
                      isBookmarked
                        ? 'border-[#991B1B] bg-[#991B1B] text-white'
                        : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                    aria-label={lang === 'en' ? 'Bookmark article' : 'সংরক্ষণ করুন'}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>{isBookmarked ? (lang === 'en' ? 'Saved' : 'সংরক্ষিত') : lang === 'en' ? 'Save' : 'সংরক্ষণ'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    aria-label={lang === 'en' ? 'Copy link' : 'লিংক কপি করুন'}
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? (lang === 'en' ? 'Copied' : 'কপি হয়েছে') : lang === 'en' ? 'Copy' : 'কপি'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    aria-label={lang === 'en' ? 'Print article' : 'প্রিন্ট করুন'}
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </header>

            {/* Featured Image */}
            {article.imageUrl && (
              <figure className="mb-7">
                <NewsImage
                  src={article.imageUrl}
                  alt={article.title}
                  aspectClass="aspect-[16/10]"
                  className="rounded-2xl"
                  priority
                  categoryLabel={article.primaryCategoryName}
                />
                <figcaption className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                  {article.imageCaption} · {lang === 'en' ? 'Photo: Dainik Jahan Archive' : 'ছবি: দৈনিক জাহান'}
                </figcaption>
              </figure>
            )}

            {/* Article Prose */}
            <div
              className={`article-prose max-w-[70ch] text-neutral-800 dark:text-neutral-200 ${proseSizeClass}`}
              dangerouslySetInnerHTML={{ __html: article.contentHtml }}
            />

            {/* Social Sharing Strip */}
            <div className="no-print mt-8 pt-6 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 dark:text-neutral-400">
                  <Share2 className="w-4 h-4" />
                  <span>{lang === 'en' ? 'Share:' : 'শেয়ার করুন:'}</span>
                </span>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 text-xs font-semibold bg-[#1877F2] text-white rounded-xl hover:opacity-90"
                >
                  Facebook
                </a>
                <a
                  href={`https://api.whatsapp.com/send?text=${shareTitle}%20${shareUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 text-xs font-semibold bg-[#128C7E] text-white rounded-xl hover:opacity-90"
                >
                  WhatsApp
                </a>
                <a
                  href={`https://twitter.com/intent/tweet?text=${shareTitle}&url=${shareUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 text-xs font-semibold bg-[#111111] dark:bg-neutral-800 text-white rounded-xl hover:opacity-90"
                >
                  X (Twitter)
                </a>
              </div>

              <a
                href={article.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#991B1B] dark:text-rose-400 hover:underline"
              >
                <span>{lang === 'en' ? 'Original Publication Link' : 'মূল ওয়েবসাইটে দেখুন'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Previous / Next Navigation */}
            {(prevArticle || nextArticle) && (
              <nav
                aria-label={lang === 'en' ? 'Article navigation' : 'পরবর্তী ও পূর্ববর্তী সংবাদ'}
                className="no-print mt-8 pt-6 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-2 gap-6"
              >
                <div>
                  {prevArticle && (
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'article', articleId: prevArticle.id })}
                      className="text-left group"
                    >
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-1">
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{lang === 'en' ? 'Previous Story' : 'পূর্ববর্তী সংবাদ'}</span>
                      </span>
                      <div className="font-editorial text-sm sm:text-base font-semibold text-neutral-900 dark:text-white group-hover:text-[#991B1B] dark:group-hover:text-rose-400">
                        {prevArticle.title}
                      </div>
                    </button>
                  )}
                </div>
                <div className="sm:text-right">
                  {nextArticle && (
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'article', articleId: nextArticle.id })}
                      className="text-left sm:text-right group ml-auto block"
                    >
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-1">
                        <span>{lang === 'en' ? 'Next Story' : 'পরবর্তী সংবাদ'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                      <div className="font-editorial text-sm sm:text-base font-semibold text-neutral-900 dark:text-white group-hover:text-[#991B1B] dark:group-hover:text-rose-400">
                        {nextArticle.title}
                      </div>
                    </button>
                  )}
                </div>
              </nav>
            )}

            {/* Reader Comments (from live WordPress API when present) */}
            <section className="no-print mt-10 pt-8 border-t border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-editorial text-lg font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  <span>
                    {lang === 'en'
                      ? `Reader Comments (${comments.length})`
                      : `পাঠকের মন্তব্য (${toBengaliDigits(comments.length)})`}
                  </span>
                </h2>
                <a
                  href={`${article.link}#respond`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#991B1B] dark:text-rose-400 hover:underline"
                >
                  {lang === 'en' ? 'Post Comment on Dainik Jahan' : 'মূল পোর্টালে মন্তব্য করুন'}
                </a>
              </div>
              {comments.length === 0 ? (
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  {lang === 'en'
                    ? 'No published comments on this article yet.'
                    : 'এই প্রতিবেদনে এখনো কোনো মন্তব্য প্রকাশিত হয়নি।'}
                </p>
              ) : (
                <div className="space-y-4">
                  {comments.map((c) => (
                    <div key={c.id} className="pb-4 border-b border-neutral-200 dark:border-neutral-800">
                      <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-1">
                        {c.authorName} · <time dateTime={c.date}>{formatNewsDateTime(c.date, lang)}</time>
                      </div>
                      <div
                        className="text-sm text-neutral-600 dark:text-neutral-300"
                        dangerouslySetInnerHTML={{ __html: c.contentHtml }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Related News */}
            {related.length > 0 && (
              <section className="no-print mt-10 pt-8 border-t border-neutral-200 dark:border-neutral-800">
                <h2 className="font-editorial text-xl font-bold text-neutral-900 dark:text-white pb-2 mb-5 border-b-2 border-[#991B1B] dark:border-rose-500">
                  {lang === 'en' ? 'Related News' : 'সংশ্লিষ্ট আরও সংবাদ'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {related.map((item) => (
                    <ArticleCard
                      key={item.id}
                      article={item}
                      lang={lang}
                      showExcerpt={false}
                      onOpenArticle={(id) => onNavigate({ type: 'article', articleId: id })}
                      onOpenCategory={(cid) => onNavigate({ type: 'category', categoryId: cid })}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Sidebar: Most Popular & Editorial Notice (4 cols) */}
          <aside className="no-print lg:col-span-4 lg:border-l lg:border-neutral-200 dark:lg:border-neutral-800 lg:pl-8 space-y-8">
            <div>
              <h2 className="font-editorial text-lg font-bold text-neutral-900 dark:text-white pb-2 mb-3 border-b-2 border-[#991B1B] dark:border-rose-500">
                {lang === 'en' ? 'Most Popular' : 'সর্বাধিক পঠিত'}
              </h2>
              <ol className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {popularArticles.slice(0, 6).map((item, idx) => (
                  <li key={item.id} className="py-3 flex items-start gap-3">
                    <span className="font-editorial text-lg font-bold text-neutral-300 dark:text-neutral-600 tabular-nums w-5 shrink-0">
                      {lang === 'en' ? idx + 1 : toBengaliDigits(idx + 1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'article', articleId: item.id })}
                      className="text-left font-editorial text-sm sm:text-[15px] font-semibold leading-snug text-neutral-900 dark:text-neutral-100 hover:text-[#991B1B] dark:hover:text-rose-400"
                    >
                      {item.title}
                    </button>
                  </li>
                ))}
              </ol>
            </div>

            <div className="p-5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl">
              <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white mb-2">
                {lang === 'en' ? 'Editorial Verification & Corrections' : 'তথ্য যাচাই ও সংশোধন'}
              </h3>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed mb-3">
                {lang === 'en'
                  ? 'Spot a factual error or wish to exercise a right of reply? Contact our editorial verification desk.'
                  : 'এই প্রতিবেদনে কোনো তথ্যগত ভুল বা বক্তব্যের প্রয়োজন হলে আমাদের সম্পাদকীয় ডেস্কে সরাসরি জানান।'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'trust', pageKey: 'contact' })}
                className="text-xs sm:text-sm font-semibold text-[#991B1B] dark:text-rose-400 hover:underline"
              >
                {lang === 'en' ? 'Submit a Correction Request →' : 'সংশোধনের আবেদন করুন →'}
              </button>
            </div>
          </aside>
        </div>
      </article>
    </>
  );
};
