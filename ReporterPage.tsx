import React, { useEffect, useState } from 'react';
import type { Language, NewsArticle, ReporterProfile, RouteView } from '../types/news';
import { ArticleCard } from './ArticleCard';

interface ReporterPageProps {
  authorId: number;
  users: ReporterProfile[];
  lang: Language;
  onNavigate: (route: RouteView) => void;
}

export const ReporterPage: React.FC<ReporterPageProps> = ({
  authorId,
  users,
  lang,
  onNavigate,
}) => {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);

  const profile =
    users.find((u) => u.id === authorId) || {
      id: authorId,
      name: 'দৈনিক জাহান ডেস্ক',
      nameEn: 'Dainik Jahan News Desk',
      slug: 'desk',
      roleBn: 'সংবাদ ও সম্পাদকীয় ডেস্ক',
      roleEn: 'News & Editorial Desk',
      bioBn: 'দৈনিক জাহানের কেন্দ্রীয় বার্তা ও যাচাই ডেস্কের প্রকাশিত প্রতিবেদনসমূহ।',
      bioEn: 'Published journalism by the Dainik Jahan reporting and verification desk.',
      avatarUrl: '/images/dainik-jahan-logo.jpg',
    };

  useEffect(() => {
    let active = true;
    setLoading(true);
    window.scrollTo({ top: 0, behavior: 'auto' });

    fetch(`/api/wp/posts?author=${authorId}&perPage=18`)
      .then((r) => r.json())
      .then((res) => {
        if (!active) return;
        setArticles(res.items || []);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authorId]);

  return (
    <section className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[60vh]">
      <div className="pb-8 mb-8 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row items-start sm:items-center gap-5">
        <img
          src={profile.avatarUrl}
          alt={profile.name}
          referrerPolicy="no-referrer"
          className="w-20 h-20 rounded-full object-cover border border-neutral-200 dark:border-neutral-700"
        />
        <div>
          <div className="text-xs font-semibold text-[#991B1B] dark:text-rose-400 mb-1">
            {lang === 'en' ? profile.roleEn : profile.roleBn}
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
            {lang === 'en' ? profile.nameEn : profile.name}
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300 max-w-2xl leading-relaxed">
            {lang === 'en' ? profile.bioEn : profile.bioBn}
          </p>
        </div>
      </div>

      <h2 className="font-editorial text-xl font-bold text-neutral-900 dark:text-white mb-4">
        {lang === 'en' ? 'Published Reports' : 'প্রকাশিত প্রতিবেদনসমূহ'}
      </h2>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 bg-neutral-200 dark:bg-neutral-800 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
          {articles.map((item) => (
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
