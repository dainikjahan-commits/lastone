import React, { useMemo, useState } from 'react';
import { ArrowRight, Camera, CheckCircle2, Mail, PlayCircle, ShieldCheck, X } from 'lucide-react';
import type { BootstrapPayload, Language, NewsArticle, RouteView } from '../types/news';
import { formatNewsDate, toBengaliDigits } from '../utils/newsNormalizer';
import { ArticleCard } from './ArticleCard';
import { NewsImage } from './NewsImage';
import { AggregatedNewsBand } from './AggregatedNewsBand';

interface HomePageProps {
  data: BootstrapPayload;
  lang: Language;
  onNavigate: (route: RouteView) => void;
}

const SectionHeader: React.FC<{
  titleBn: string;
  titleEn: string;
  lang: Language;
  categoryId?: number;
  onViewMore?: () => void;
  dark?: boolean;
}> = ({ titleBn, titleEn, lang, onViewMore, dark = false }) => (
  <div
    className={`flex items-baseline justify-between gap-4 pb-3 mb-5 border-b-2 ${
      dark ? 'border-[#991B1B] text-white' : 'border-[#991B1B] dark:border-rose-500 text-neutral-900 dark:text-neutral-100'
    }`}
  >
    <h2 className="font-editorial text-xl sm:text-2xl font-bold tracking-tight">
      {lang === 'en' ? titleEn : titleBn}
    </h2>
    {onViewMore && (
      <button
        type="button"
        onClick={onViewMore}
        className={`inline-flex items-center gap-1 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
          dark
            ? 'text-rose-400 hover:text-white'
            : 'text-[#991B1B] dark:text-rose-400 hover:text-black dark:hover:text-white'
        }`}
      >
        <span>{lang === 'en' ? 'View all' : 'সবগুলো দেখুন'}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

export const HomePage: React.FC<HomePageProps> = ({ data, lang, onNavigate }) => {
  const [sidebarTab, setSidebarTab] = useState<'latest' | 'popular'>('latest');
  const [lightboxArticle, setLightboxArticle] = useState<NewsArticle | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [newsletterMsg, setNewsletterMsg] = useState('');

  const openArticle = (id: number) => onNavigate({ type: 'article', articleId: id });
  const openCategory = (categoryId: number) => onNavigate({ type: 'category', categoryId });

  const photoGalleryItems = useMemo(() => {
    const seen = new Set<string>();
    const items: NewsArticle[] = [];
    const pool = [
      ...(data.heroLead ? [data.heroLead] : []),
      ...data.secondaryLeads,
      ...data.latestArticles,
      ...(data.sections['108'] || []),
      ...(data.sections['17'] || []),
      ...(data.sections['18'] || []),
    ];
    for (const a of pool) {
      if (a.imageUrl && !seen.has(a.imageUrl) && !a.isRecruitmentNotice) {
        seen.add(a.imageUrl);
        items.push(a);
      }
      if (items.length >= 6) break;
    }
    return items;
  }, [data]);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = newsletterEmail.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNewsletterStatus('error');
      setNewsletterMsg(
        lang === 'en' ? 'Please enter a valid email address.' : 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা দিন।'
      );
      return;
    }
    setNewsletterStatus('loading');
    try {
      const res = await fetch('/api/wp/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) throw new Error('Failed');
      setNewsletterStatus('success');
      setNewsletterEmail('');
      setNewsletterMsg(
        lang === 'en'
          ? 'Subscribed. You will receive Dainik Jahan daily editorial briefings.'
          : 'ধন্যবাদ। দৈনিক জাহানের দৈনিক সংবাদ সংক্ষিপ্তসার পেতে আপনার ইমেইল নিবন্ধিত হয়েছে।'
      );
    } catch {
      setNewsletterStatus('error');
      setNewsletterMsg(
        lang === 'en' ? 'Unable to subscribe right now. Please try again.' : 'এই মুহূর্তে নিবন্ধন করা যাচ্ছে না। আবার চেষ্টা করুন।'
      );
    }
  };

  const hero = data.heroLead;
  const politics = data.sections['14'] || [];
  const economy = data.sections['15'] || [];
  const national = [...(data.sections['13'] || []), ...(data.sections['26'] || [])].filter(
    (a, idx, arr) => arr.findIndex((x) => x.id === a.id) === idx && !a.isRecruitmentNotice
  );
  const international = data.sections['16'] || [];
  const mymensingh = data.sections['108'] || [];
  const tech = data.sections['19'] || [];
  const education = data.sections['20'] || [];
  const sports = data.sections['18'] || [];
  const entertainment = data.sections['17'] || [];
  const health = data.sections['21'] || [];
  const opinion = [...(data.sections['130'] || []), ...(data.sections['121'] || [])].filter(
    (a, idx, arr) => arr.findIndex((x) => x.id === a.id) === idx
  );
  const specialReports = data.sections['187'] || [];
  const lifestyle = [...(data.sections['202'] || []), ...(data.sections['125'] || [])];
  const recruitment = data.sections['recruitment'] || [];

  return (
    <div className="space-y-12 sm:space-y-14 pb-16">
      {/* TIER 1: MAIN HERO BROADSHEET GRID */}
      <section aria-label={lang === 'en' ? 'Top Stories' : 'প্রধান সংবাদ'} className="max-w-[1320px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Primary Lead Story (6 cols on lg) */}
          <div className="lg:col-span-6">
            {hero && (
              <article className="group">
                <button
                  type="button"
                  onClick={() => openArticle(hero.id)}
                  className="block w-full text-left mb-4 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B]"
                  aria-label={hero.title}
                >
                  <NewsImage
                    src={hero.imageUrl}
                    alt={hero.title}
                    aspectClass="aspect-[16/10]"
                    className="rounded-2xl"
                    priority
                    categoryLabel={lang === 'en' ? hero.primaryCategoryNameEn : hero.primaryCategoryName}
                  />
                </button>
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2">
                  <button
                    type="button"
                    onClick={() => openCategory(hero.primaryCategoryId)}
                    className="font-bold text-[#991B1B] dark:text-rose-400 hover:underline"
                  >
                    {lang === 'en' ? hero.primaryCategoryNameEn : hero.primaryCategoryName}
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'reporter', authorId: hero.authorId })}
                    className="hover:underline"
                  >
                    {hero.authorName}
                  </button>
                  <span aria-hidden="true">·</span>
                  <time dateTime={hero.date} className="tabular-nums">
                    {formatNewsDate(hero.date, lang)}
                  </time>
                </div>
                <h1 className="font-editorial text-2xl sm:text-3xl lg:text-[2.15rem] font-bold leading-[1.24] text-neutral-950 dark:text-white">
                  <button
                    type="button"
                    onClick={() => openArticle(hero.id)}
                    className="text-left hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors"
                  >
                    {hero.title}
                  </button>
                </h1>
                <p className="mt-3 text-base text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                  {hero.excerpt}
                </p>
              </article>
            )}

            {/* Secondary Lead Pair */}
            {data.secondaryLeads.length > 0 && (
              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-6">
                {data.secondaryLeads.slice(0, 2).map((item) => (
                  <ArticleCard
                    key={item.id}
                    article={item}
                    lang={lang}
                    onOpenArticle={openArticle}
                    onOpenCategory={openCategory}
                    showExcerpt={false}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Middle Column: Secondary Headlines & Editor's Picks (3 cols on lg) */}
          <div className="lg:col-span-3 lg:border-l lg:border-neutral-200 dark:lg:border-neutral-800 lg:pl-6">
            <h2 className="font-editorial text-lg font-bold pb-2.5 mb-2 border-b-2 border-[#991B1B] dark:border-rose-500 text-neutral-900 dark:text-white">
              {lang === 'en' ? "Editor's Picks" : 'সম্পাদকের পছন্দ'}
            </h2>
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {data.secondaryLeads.slice(2, 4).map((item) => (
                <ArticleCard
                  key={item.id}
                  article={item}
                  lang={lang}
                  variant="compact"
                  onOpenArticle={openArticle}
                  onOpenCategory={openCategory}
                />
              ))}
              {data.editorsPicks.slice(0, 4).map((item) => (
                <ArticleCard
                  key={item.id}
                  article={item}
                  lang={lang}
                  variant="compact"
                  onOpenArticle={openArticle}
                  onOpenCategory={openCategory}
                />
              ))}
            </div>
          </div>

          {/* Right Rail: Latest & Most Read Tabbed Desk (3 cols on lg) */}
          <aside
            aria-label={lang === 'en' ? 'Latest and Most Read' : 'সর্বশেষ ও সর্বাধিক পঠিত'}
            className="lg:col-span-3 lg:border-l lg:border-neutral-200 dark:lg:border-neutral-800 lg:pl-6"
          >
            <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-xl mb-3" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={sidebarTab === 'latest'}
                onClick={() => setSidebarTab('latest')}
                className={`flex-1 py-1.5 px-3 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
                  sidebarTab === 'latest'
                    ? 'bg-[#991B1B] text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {lang === 'en' ? 'Latest' : 'সর্বশেষ'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sidebarTab === 'popular'}
                onClick={() => setSidebarTab('popular')}
                className={`flex-1 py-1.5 px-3 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
                  sidebarTab === 'popular'
                    ? 'bg-[#991B1B] text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {lang === 'en' ? 'Most Read' : 'সর্বাধিক পঠিত'}
              </button>
            </div>

            <ol className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {(sidebarTab === 'latest' ? data.latestArticles : data.popularArticles)
                .slice(0, 7)
                .map((item, idx) => (
                  <li key={item.id} className="py-3 flex items-start gap-3">
                    <span className="font-editorial text-lg font-bold text-[#991B1B]/45 dark:text-rose-400/50 tabular-nums w-5 shrink-0 leading-snug">
                      {lang === 'en' ? idx + 1 : toBengaliDigits(idx + 1)}
                    </span>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => openArticle(item.id)}
                        className="text-left font-editorial text-sm sm:text-[15px] font-semibold leading-snug text-neutral-900 dark:text-neutral-100 hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors"
                      >
                        {item.title}
                      </button>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                        <span>{lang === 'en' ? item.primaryCategoryNameEn : item.primaryCategoryName}</span>
                        <span aria-hidden="true">·</span>
                        <time dateTime={item.date} className="tabular-nums">
                          {formatNewsDate(item.date, lang)}
                        </time>
                      </div>
                    </div>
                  </li>
                ))}
            </ol>
          </aside>
        </div>
      </section>

      <AggregatedNewsBand lang={lang} onOpenDesk={() => onNavigate({ type: 'editorial-desk' })} />

      {/* TIER 2: SPECIAL INVESTIGATIVE REPORTS & EDITORIAL BAND (Deep Red + Black Surface) */}
      {(specialReports.length > 0 || opinion.length > 0) && (
        <section
          aria-label={lang === 'en' ? 'Special Reports and Editorial' : 'বিশেষ প্রতিবেদন ও মতামত'}
          className="bg-gradient-to-br from-[#141414] via-[#1C0B0B] to-[#0D0D0D] text-white py-10 sm:py-12 border-y-2 border-[#991B1B]"
        >
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6">
            <SectionHeader
              titleBn="বিশেষ প্রতিবেদন ও অনুসন্ধান"
              titleEn="Special & Investigative Reports"
              lang={lang}
              onViewMore={() => openCategory(187)}
              dark
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              {specialReports.slice(0, 3).map((item) => (
                <ArticleCard
                  key={item.id}
                  article={item}
                  lang={lang}
                  variant="dark-feature"
                  onOpenArticle={openArticle}
                />
              ))}
            </div>

            {opinion.length > 0 && (
              <div className="mt-10 pt-8 border-t border-white/15">
                <div className="flex items-baseline justify-between mb-5">
                  <h3 className="font-editorial text-lg sm:text-xl font-bold text-rose-300">
                    {lang === 'en' ? 'Opinion, Analysis & Editorial' : 'মতামত, বিশ্লেষণ ও উপ-সম্পাদকীয়'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => openCategory(130)}
                    className="text-xs sm:text-sm font-semibold text-rose-400 hover:text-white inline-flex items-center gap-1"
                  >
                    <span>{lang === 'en' ? 'All Opinions' : 'সব মতামত'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {opinion.slice(0, 4).map((item) => (
                    <article key={item.id} className="pt-3 border-t border-rose-500/30">
                      <div className="text-xs text-rose-300 font-semibold mb-1.5">
                        {lang === 'en' ? item.primaryCategoryNameEn : item.primaryCategoryName}
                      </div>
                      <h4 className="font-editorial text-base font-semibold leading-snug text-white">
                        <button
                          type="button"
                          onClick={() => openArticle(item.id)}
                          className="text-left hover:text-rose-200 transition-colors"
                        >
                          {item.title}
                        </button>
                      </h4>
                      <div className="mt-2 text-xs text-neutral-300">
                        {item.authorName} · {formatNewsDate(item.date, lang)}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TIER 3: NATIONAL, POLITICS, ECONOMY & INTERNATIONAL */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* National & Bangladesh (6 cols) */}
          <div className="lg:col-span-6">
            <SectionHeader
              titleBn="জাতীয় ও বাংলাদেশ"
              titleEn="National & Bangladesh"
              lang={lang}
              onViewMore={() => openCategory(26)}
            />
            {national[0] && (
              <div className="mb-4">
                <ArticleCard
                  article={national[0]}
                  lang={lang}
                  onOpenArticle={openArticle}
                  onOpenCategory={openCategory}
                />
              </div>
            )}
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {national.slice(1, 4).map((item) => (
                <ArticleCard
                  key={item.id}
                  article={item}
                  lang={lang}
                  variant="horizontal"
                  showExcerpt={false}
                  onOpenArticle={openArticle}
                  onOpenCategory={openCategory}
                />
              ))}
            </div>
          </div>

          {/* Politics & Economy (6 cols split) */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-8">
            <div>
              <SectionHeader
                titleBn="রাজনীতি"
                titleEn="Politics"
                lang={lang}
                onViewMore={() => openCategory(14)}
              />
              {politics[0] && (
                <div className="mb-4">
                  <ArticleCard
                    article={politics[0]}
                    lang={lang}
                    onOpenArticle={openArticle}
                    onOpenCategory={openCategory}
                    showExcerpt={false}
                  />
                </div>
              )}
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {politics.slice(1, 5).map((item) => (
                  <ArticleCard
                    key={item.id}
                    article={item}
                    lang={lang}
                    variant="compact"
                    onOpenArticle={openArticle}
                  />
                ))}
              </div>
            </div>

            <div>
              <SectionHeader
                titleBn="অর্থনীতি ও বাণিজ্য"
                titleEn="Economy & Business"
                lang={lang}
                onViewMore={() => openCategory(15)}
              />
              {economy[0] && (
                <div className="mb-4">
                  <ArticleCard
                    article={economy[0]}
                    lang={lang}
                    onOpenArticle={openArticle}
                    onOpenCategory={openCategory}
                    showExcerpt={false}
                  />
                </div>
              )}
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {economy.slice(1, 5).map((item) => (
                  <ArticleCard
                    key={item.id}
                    article={item}
                    lang={lang}
                    variant="compact"
                    onOpenArticle={openArticle}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TIER 4: INTERNATIONAL & MYMENSINGH REGIONAL DESK */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* International (6 cols) */}
          <div className="lg:col-span-6">
            <SectionHeader
              titleBn="আন্তর্জাতিক"
              titleEn="International"
              lang={lang}
              onViewMore={() => openCategory(16)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {international.slice(0, 4).map((item) => (
                <ArticleCard
                  key={item.id}
                  article={item}
                  lang={lang}
                  onOpenArticle={openArticle}
                  onOpenCategory={openCategory}
                  showExcerpt={false}
                />
              ))}
            </div>
          </div>

          {/* Mymensingh & Regional (6 cols) */}
          <div className="lg:col-span-6">
            <SectionHeader
              titleBn="ময়মনসিংহ ও জেলা সংবাদ"
              titleEn="Mymensingh & Regional News"
              lang={lang}
              onViewMore={() => openCategory(108)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {mymensingh.slice(0, 4).map((item) => (
                <ArticleCard
                  key={item.id}
                  article={item}
                  lang={lang}
                  onOpenArticle={openArticle}
                  onOpenCategory={openCategory}
                  showExcerpt={false}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TIER 5: TECHNOLOGY, EDUCATION, SPORTS, ENTERTAINMENT, HEALTH, LIFESTYLE */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
          <div>
            <SectionHeader
              titleBn="প্রযুক্তি"
              titleEn="Technology"
              lang={lang}
              onViewMore={() => openCategory(19)}
            />
            {tech[0] && (
              <ArticleCard article={tech[0]} lang={lang} onOpenArticle={openArticle} showExcerpt={false} />
            )}
            <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
              {tech.slice(1, 4).map((item) => (
                <ArticleCard key={item.id} article={item} lang={lang} variant="compact" onOpenArticle={openArticle} />
              ))}
            </div>
          </div>

          <div>
            <SectionHeader
              titleBn="খেলাধুলা"
              titleEn="Sports"
              lang={lang}
              onViewMore={() => openCategory(18)}
            />
            {sports[0] && (
              <ArticleCard article={sports[0]} lang={lang} onOpenArticle={openArticle} showExcerpt={false} />
            )}
            <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
              {sports.slice(1, 4).map((item) => (
                <ArticleCard key={item.id} article={item} lang={lang} variant="compact" onOpenArticle={openArticle} />
              ))}
            </div>
          </div>

          <div>
            <SectionHeader
              titleBn="শিক্ষা"
              titleEn="Education"
              lang={lang}
              onViewMore={() => openCategory(20)}
            />
            {education[0] && (
              <ArticleCard article={education[0]} lang={lang} onOpenArticle={openArticle} showExcerpt={false} />
            )}
            <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
              {education.slice(1, 4).map((item) => (
                <ArticleCard key={item.id} article={item} lang={lang} variant="compact" onOpenArticle={openArticle} />
              ))}
            </div>
          </div>

          <div>
            <SectionHeader
              titleBn="বিনোদন"
              titleEn="Entertainment"
              lang={lang}
              onViewMore={() => openCategory(17)}
            />
            {entertainment[0] && (
              <ArticleCard article={entertainment[0]} lang={lang} onOpenArticle={openArticle} showExcerpt={false} />
            )}
            <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
              {entertainment.slice(1, 4).map((item) => (
                <ArticleCard key={item.id} article={item} lang={lang} variant="compact" onOpenArticle={openArticle} />
              ))}
            </div>
          </div>

          <div>
            <SectionHeader
              titleBn="স্বাস্থ্য"
              titleEn="Health"
              lang={lang}
              onViewMore={() => openCategory(21)}
            />
            {health[0] && (
              <ArticleCard article={health[0]} lang={lang} onOpenArticle={openArticle} showExcerpt={false} />
            )}
            <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
              {health.slice(1, 4).map((item) => (
                <ArticleCard key={item.id} article={item} lang={lang} variant="compact" onOpenArticle={openArticle} />
              ))}
            </div>
          </div>

          <div>
            <SectionHeader
              titleBn="জীবনযাপন, কৃষি ও চাকরি"
              titleEn="Lifestyle, Agri & Jobs"
              lang={lang}
              onViewMore={() => openCategory(202)}
            />
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {[...lifestyle.slice(0, 2), ...recruitment.slice(0, 3)].slice(0, 5).map((item) => (
                <ArticleCard
                  key={item.id}
                  article={item}
                  lang={lang}
                  variant="compact"
                  onOpenArticle={openArticle}
                  onOpenCategory={openCategory}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TIER 6: PHOTO GALLERY & VISUAL MULTIMEDIA DESK */}
      {photoGalleryItems.length > 0 && (
        <section className="bg-neutral-50 dark:bg-[#121212] border-y border-neutral-200 dark:border-neutral-800 py-10 sm:py-12">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6">
            <div className="flex items-baseline justify-between gap-4 pb-3 mb-6 border-b-2 border-[#991B1B] dark:border-rose-500">
              <h2 className="font-editorial text-xl sm:text-2xl font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <Camera className="w-5 h-5 text-[#991B1B] dark:text-rose-400" />
                <span>{lang === 'en' ? 'Photo Gallery & Visual Desk' : 'ছবি গ্যালারি ও ভিজ্যুয়াল ডেস্ক'}</span>
              </h2>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                {lang === 'en' ? 'Click any photo to inspect full view' : 'পূর্ণ আকারে দেখতে ছবিতে ক্লিক করুন'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {photoGalleryItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxArticle(item)}
                  className="group text-left rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B]"
                >
                  <NewsImage
                    src={item.imageUrl}
                    alt={item.title}
                    aspectClass="aspect-[4/3]"
                    className="rounded-xl mb-2"
                    categoryLabel={lang === 'en' ? item.primaryCategoryNameEn : item.primaryCategoryName}
                  />
                  <div className="font-editorial text-xs sm:text-sm font-semibold text-neutral-800 dark:text-neutral-200 line-clamp-2 group-hover:text-[#991B1B] dark:group-hover:text-rose-400">
                    {item.title}
                  </div>
                </button>
              ))}
            </div>

            {/* Multimedia Video Reports Spotlight */}
            <div className="mt-8 pt-6 border-t border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <PlayCircle className="w-6 h-6 text-[#991B1B] dark:text-rose-400 shrink-0" />
                <div>
                  <div className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                    {lang === 'en' ? 'Video & Multimedia Reports' : 'ভিডিও ও মাল্টিমিডিয়া সংবাদ'}
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
                    {lang === 'en'
                      ? 'Explore Dainik Jahan special investigative briefings and regional dispatches.'
                      : 'দৈনিক জাহানের বিশেষ অনুসন্ধানী প্রতিবেদন ও আঞ্চলিক ডিসপ্যাচ দেখুন।'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openCategory(187)}
                className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] rounded-xl transition-colors whitespace-nowrap self-start sm:self-auto"
              >
                {lang === 'en' ? 'Explore Special Reports' : 'বিশেষ প্রতিবেদন দেখুন'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TIER 7: NEWSLETTER & EDITORIAL CREDIBILITY STRIP */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start py-8 border-t border-b border-neutral-200 dark:border-neutral-800">
          <div className="lg:col-span-6">
            <div className="flex items-center gap-2 text-xs font-bold text-[#991B1B] dark:text-rose-400 mb-2">
              <Mail className="w-4 h-4" />
              <span>{lang === 'en' ? 'DAILY BRIEFING' : 'দৈনিক নিউজলেটার'}</span>
            </div>
            <h2 className="font-editorial text-xl sm:text-2xl font-bold text-neutral-900 dark:text-white">
              {lang === 'en'
                ? 'Receive Dainik Jahan Morning Briefing'
                : 'প্রতিদিন সকালে পান দৈনিক জাহানের নির্বাচিত সংবাদ'}
            </h2>
            <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400">
              {lang === 'en'
                ? 'Verified national, economic, and Mymensingh regional headlines delivered directly to your inbox.'
                : 'যাচাইকৃত জাতীয়, অর্থনীতি ও ময়মনসিংহ অঞ্চলের গুরুত্বপূর্ণ সংবাদ সরাসরি আপনার ইমেইলে।'}
            </p>
            <form onSubmit={handleNewsletterSubmit} className="mt-4 flex flex-col sm:flex-row gap-2.5 max-w-lg">
              <label htmlFor="home-newsletter-email" className="sr-only">
                {lang === 'en' ? 'Email address' : 'ইমেইল ঠিকানা'}
              </label>
              <input
                id="home-newsletter-email"
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={lang === 'en' ? 'name@example.com' : 'আপনার ইমেইল ঠিকানা লিখুন'}
                className="flex-1 px-4 py-2.5 text-sm bg-white dark:bg-[#141414] border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100"
              />
              <button
                type="submit"
                disabled={newsletterStatus === 'loading'}
                className="px-5 py-2.5 text-sm font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] rounded-xl transition-colors whitespace-nowrap disabled:opacity-60"
              >
                {newsletterStatus === 'loading'
                  ? lang === 'en'
                    ? 'Subscribing...'
                    : 'অপেক্ষা করুন...'
                  : lang === 'en'
                    ? 'Subscribe'
                    : 'সাবস্ক্রাইব করুন'}
              </button>
            </form>
            {newsletterMsg && (
              <p
                className={`mt-2 text-xs font-medium flex items-center gap-1.5 ${
                  newsletterStatus === 'success'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-[#991B1B] dark:text-rose-400'
                }`}
              >
                {newsletterStatus === 'success' && <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>{newsletterMsg}</span>
              </p>
            )}
          </div>

          <div className="lg:col-span-6 lg:border-l lg:border-neutral-200 dark:lg:border-neutral-800 lg:pl-8">
            <div className="flex items-center gap-2 text-xs font-bold text-[#991B1B] dark:text-rose-400 mb-2">
              <ShieldCheck className="w-4 h-4" />
              <span>{lang === 'en' ? 'JOURNALISTIC ACCOUNTABILITY' : 'সাংবাদিকতার মানদণ্ড ও স্বচ্ছতা'}</span>
            </div>
            <h3 className="font-editorial text-lg sm:text-xl font-bold text-neutral-900 dark:text-white">
              {lang === 'en'
                ? 'Independent Reporting & Transparent Verification'
                : 'স্বাধীন সম্পাদনা, তথ্য যাচাই ও স্বচ্ছ সংশোধন নীতি'}
            </h3>
            <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {lang === 'en'
                ? 'Dainik Jahan strictly separates verified news from opinion and editorial commentary, publishing full ownership, fact-checking, and corrections records.'
                : 'দৈনিক জাহান সংবাদ, মতামত ও বিজ্ঞাপনকে স্পষ্টভাবে পৃথক রাখে এবং প্রকাশক, সম্পাদকীয় টিম, ফ্যাক্ট-চেকিং ও সংশোধন নীতি সবার জন্য উন্মুক্ত রাখে।'}
            </p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs sm:text-sm font-semibold text-[#991B1B] dark:text-rose-400">
              <button type="button" onClick={() => onNavigate({ type: 'trust', pageKey: 'about' })} className="hover:underline">
                {lang === 'en' ? 'About Us' : 'আমাদের সম্পর্কে'}
              </button>
              <button type="button" onClick={() => onNavigate({ type: 'trust', pageKey: 'privacy' })} className="hover:underline">
                {lang === 'en' ? 'Privacy Policy' : 'গোপনীয়তা নীতি'}
              </button>
              <button type="button" onClick={() => onNavigate({ type: 'trust', pageKey: 'editorial-policy' })} className="hover:underline">
                {lang === 'en' ? 'Editorial Policy' : 'সম্পাদকীয় নীতি'}
              </button>
              <button type="button" onClick={() => onNavigate({ type: 'trust', pageKey: 'fact-checking' })} className="hover:underline">
                {lang === 'en' ? 'Fact-Checking' : 'ফ্যাক্ট-চেকিং নীতি'}
              </button>
              <button type="button" onClick={() => onNavigate({ type: 'sitemap' })} className="hover:underline">
                {lang === 'en' ? 'Sitemap' : 'সাইটম্যাপ'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Photo Lightbox Modal */}
      {lightboxArticle && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxArticle.title}
        >
          <div className="relative max-w-3xl w-full bg-white dark:bg-[#141414] rounded-2xl overflow-hidden shadow-2xl">
            <button
              type="button"
              onClick={() => setLightboxArticle(null)}
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/80 text-white flex items-center justify-center hover:bg-[#991B1B] transition-colors"
              aria-label={lang === 'en' ? 'Close' : 'বন্ধ করুন'}
            >
              <X className="w-5 h-5" />
            </button>
            <NewsImage
              src={lightboxArticle.imageUrl}
              alt={lightboxArticle.title}
              aspectClass="aspect-[16/10]"
              className="rounded-none"
              priority
            />
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-1">
                  {lang === 'en' ? lightboxArticle.primaryCategoryNameEn : lightboxArticle.primaryCategoryName} ·{' '}
                  {formatNewsDate(lightboxArticle.date, lang)}
                </div>
                <h3 className="font-editorial text-lg font-bold text-neutral-900 dark:text-white">
                  {lightboxArticle.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  const id = lightboxArticle.id;
                  setLightboxArticle(null);
                  openArticle(id);
                }}
                className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#991B1B] hover:bg-[#7F1D1D] text-white rounded-xl whitespace-nowrap shrink-0 transition-colors"
              >
                {lang === 'en' ? 'Read Full Story' : 'পূর্ণ প্রতিবেদন পড়ুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
