import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  Globe,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import {
  CATEGORY_TRANSLATIONS,
  INSTITUTIONAL_INFO,
  MORE_NAV_CATEGORY_IDS,
  PRIMARY_NAV_CATEGORY_IDS,
  TRUST_NAV_ITEMS,
} from '../data/editorialMeta';
import type { Language, NewsArticle, NewsCategory, RouteView, TrustPageKey } from '../types/news';
import { getHeaderDateStrings, toBengaliDigits } from '../utils/newsNormalizer';

interface HeaderProps {
  lang: Language;
  onToggleLang: (lang: Language) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  categories: NewsCategory[];
  breakingArticles: NewsArticle[];
  savedCount: number;
  activeRoute: RouteView;
  isLiveConnected: boolean;
  onNavigate: (route: RouteView) => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  onToggleLang,
  darkMode,
  onToggleDarkMode,
  categories,
  breakingArticles,
  savedCount,
  activeRoute,
  isLiveConnected,
  onNavigate,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCat, setSearchCat] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const dates = useMemo(() => getHeaderDateStrings(), []);

  const categoryLookup = useMemo(() => {
    const map = new Map<number, NewsCategory>();
    for (const c of categories) {
      map.set(c.id, c);
    }
    return map;
  }, [categories]);

  const primaryNavCats = useMemo(() => {
    return PRIMARY_NAV_CATEGORY_IDS.map((id) => {
      const cat = categoryLookup.get(id);
      const trans = CATEGORY_TRANSLATIONS[id];
      return {
        id,
        name: cat?.name || trans?.bn || '',
        nameEn: trans?.en || cat?.nameEn || '',
      };
    }).filter((c) => c.name);
  }, [categoryLookup]);

  const moreNavCats = useMemo(() => {
    return MORE_NAV_CATEGORY_IDS.map((id) => {
      const cat = categoryLookup.get(id);
      const trans = CATEGORY_TRANSLATIONS[id];
      return {
        id,
        name: cat?.name || trans?.bn || '',
        nameEn: trans?.en || cat?.nameEn || '',
      };
    }).filter((c) => c.name);
  }, [categoryLookup]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed && !searchCat) return;
    onNavigate({
      type: 'search',
      query: trimmed,
      categoryId: searchCat ? Number(searchCat) : undefined,
    });
    setSearchOpen(false);
    setMobileMenuOpen(false);
  };

  const activeCategoryId = activeRoute.type === 'category' ? activeRoute.categoryId : null;

  return (
    <header className="no-print bg-white dark:bg-[#0D0D0D] border-b border-neutral-200 dark:border-neutral-800">
      {/* Top Utility Strip (Desktop & Tablet) */}
      <div className="border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50 dark:bg-[#141414]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-4 text-xs text-neutral-600 dark:text-neutral-300">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span className="font-medium text-neutral-800 dark:text-neutral-200 tabular-nums">
              {lang === 'bn' ? `${dates.bnGregorian} · ${dates.bnBangabda}` : dates.enFull}
            </span>
            <span className="hidden lg:inline text-neutral-400" aria-hidden="true">
              |
            </span>
            <span className="hidden lg:inline text-neutral-500 dark:text-neutral-400 truncate">
              {lang === 'bn' ? INSTITUTIONAL_INFO.taglineBn : INSTITUTIONAL_INFO.taglineEn}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Direct About, Privacy & Sitemap Quick Links */}
            <div className="hidden xl:flex items-center gap-3 pr-2 border-r border-neutral-300 dark:border-neutral-700">
              <button
                type="button"
                onClick={() => onNavigate({ type: 'trust', pageKey: 'about' })}
                className="hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors whitespace-nowrap"
              >
                {lang === 'en' ? 'About' : 'সম্পর্কে'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'trust', pageKey: 'privacy' })}
                className="hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors whitespace-nowrap"
              >
                {lang === 'en' ? 'Privacy' : 'গোপনীয়তা'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'sitemap' })}
                className="hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors whitespace-nowrap"
              >
                {lang === 'en' ? 'Sitemap' : 'সাইটম্যাপ'}
              </button>
            </div>

            {/* Live Desk Status */}
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#991B1B] dark:text-rose-400 whitespace-nowrap">
              {isLiveConnected
                ? lang === 'bn'
                  ? 'সরাসরি ডেস্ক'
                  : 'LIVE DESK'
                : lang === 'bn'
                  ? 'সংস্করণ'
                  : 'EDITION'}
            </span>

            {/* Bilingual Toggle */}
            <div
              className="inline-flex items-center border border-neutral-300 dark:border-neutral-700 rounded-xl overflow-hidden"
              role="group"
              aria-label={lang === 'bn' ? 'ভাষা নির্বাচন' : 'Select language'}
            >
              <button
                type="button"
                onClick={() => onToggleLang('bn')}
                className={`px-2.5 py-0.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  lang === 'bn'
                    ? 'bg-[#991B1B] text-white'
                    : 'bg-transparent text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onToggleLang('en')}
                className={`px-2.5 py-0.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-[#991B1B] text-white'
                    : 'bg-transparent text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
                }`}
              >
                EN
              </button>
            </div>

            {/* Bookmarks */}
            <button
              type="button"
              onClick={() => onNavigate({ type: 'bookmarks' })}
              className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:text-[#991B1B] dark:hover:text-rose-400 whitespace-nowrap"
              aria-label={lang === 'bn' ? 'সংরক্ষিত সংবাদ' : 'Saved articles'}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'সংরক্ষিত' : 'Saved'}</span>
              {savedCount > 0 && (
                <span className="tabular-nums font-semibold text-[#991B1B] dark:text-rose-400">
                  ({lang === 'bn' ? toBengaliDigits(savedCount) : savedCount})
                </span>
              )}
            </button>

            {/* Dark/Light Mode */}
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center justify-center w-7 h-7 rounded-xl text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors"
              aria-label={
                darkMode
                  ? lang === 'bn'
                    ? 'লাইট মোড চালু করুন'
                    : 'Switch to light mode'
                  : lang === 'bn'
                    ? 'ডার্ক মোড চালু করুন'
                    : 'Switch to dark mode'
              }
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Masthead with Original Dainik Jahan Logo (+30% larger) */}
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-3.5 sm:py-5 flex items-center justify-between gap-4">
        <div className="hidden md:flex flex-col text-xs text-neutral-500 dark:text-neutral-400 w-56 shrink-0">
          <span className="font-semibold text-neutral-900 dark:text-neutral-100">
            {lang === 'bn' ? 'সম্পাদক: সৈয়দা তাহরিবা হোসাইন' : 'Editor: Syeda Tahriba Hossain'}
          </span>
          <span>
            {lang === 'bn'
              ? 'প্রকাশক: শেখ মেহেদী হাসান নাদিম'
              : 'Publisher: Sheikh Mehedi Hasan Nadim'}
          </span>
        </div>

        <div className="flex items-center gap-3 md:justify-center flex-1">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'home' })}
            className="inline-flex items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#991B1B]"
            aria-label="দৈনিক জাহান — হোমপেজ (Dainik Jahan Home)"
          >
            <img
              src="/images/dainik-jahan-logo.jpg"
              alt="দৈনিক জাহান — প্রথম শ্রেণীর জাতীয় সংবাদপত্র (Dainik Jahan)"
              className="h-16 sm:h-[84px] md:h-[104px] w-auto object-contain mix-blend-multiply dark:invert dark:mix-blend-screen"
            />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 sm:gap-3 md:w-56 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'trust', pageKey: 'editorial-policy' })}
            className="hidden lg:inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-[#991B1B] dark:hover:text-rose-400 whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'সম্পাদকীয় নীতি' : 'Editorial Standards'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            aria-expanded={searchOpen}
            aria-label={lang === 'bn' ? 'অনুসন্ধান' : 'Search'}
          >
            <Search className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'অনুসন্ধান' : 'Search'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            aria-label={lang === 'bn' ? 'মেনু খুলুন' : 'Open menu'}
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Sticky Navigation Bar (Deep Red + Black) */}
      <nav
        aria-label={lang === 'bn' ? 'প্রধান সংবাদ বিভাগ' : 'Primary News Sections'}
        className="sticky top-0 z-40 bg-[#111111] text-white border-t-2 border-[#991B1B] border-b border-neutral-800 shadow-xs"
      >
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 h-12">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'home' })}
              className={`px-3 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 rounded-lg transition-colors ${
                activeRoute.type === 'home'
                  ? 'bg-[#991B1B] text-white'
                  : 'text-neutral-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              {lang === 'bn' ? 'প্রচ্ছদ' : 'Home'}
            </button>

            {primaryNavCats.map((cat) => {
              const isActive = activeCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onNavigate({ type: 'category', categoryId: cat.id, slug: cat.nameEn })}
                  className={`px-3 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-[#991B1B] text-white'
                      : 'text-neutral-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {lang === 'en' ? cat.nameEn : cat.name}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onNavigate({ type: 'archive' })}
              className={`px-3 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 rounded-lg transition-colors ${
                activeRoute.type === 'archive'
                  ? 'bg-[#991B1B] text-white'
                  : 'text-rose-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {lang === 'en' ? 'Archive' : 'আর্কাইভ'}
            </button>

            {/* More Dropdown */}
            <div className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => setMoreOpen((p) => !p)}
                aria-expanded={moreOpen}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-neutral-200 hover:bg-white/10 hover:text-white rounded-lg whitespace-nowrap shrink-0"
              >
                <span>{lang === 'bn' ? 'আরও' : 'More'}</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {moreOpen && (
                <div
                  onMouseLeave={() => setMoreOpen(false)}
                  className="absolute right-0 top-full mt-1.5 w-56 bg-white dark:bg-[#171717] text-neutral-800 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700 shadow-xl rounded-2xl py-2 z-50"
                >
                  {moreNavCats.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onNavigate({ type: 'category', categoryId: cat.id, slug: cat.nameEn });
                        setMoreOpen(false);
                      }}
                      className="w-full text-left px-4 py-2 text-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                    >
                      {lang === 'en' ? cat.nameEn : cat.name}
                    </button>
                  ))}
                  <div className="my-1.5 border-t border-neutral-200 dark:border-neutral-700" />
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'trust', pageKey: 'about' });
                      setMoreOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-sm font-medium text-[#991B1B] dark:text-rose-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About Us'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'trust', pageKey: 'privacy' });
                      setMoreOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-sm font-medium text-[#991B1B] dark:text-rose-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    {lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'sitemap' });
                      setMoreOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-sm font-medium text-[#991B1B] dark:text-rose-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    {lang === 'bn' ? 'সাইটম্যাপ' : 'Sitemap'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Expandable Search Interface */}
      {searchOpen && (
        <div className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#141414]">
          <form
            onSubmit={handleSearchSubmit}
            className="max-w-[1320px] mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <label htmlFor="header-search-input" className="sr-only">
              {lang === 'bn' ? 'সংবাদ খুঁজুন' : 'Search news'}
            </label>
            <input
              id="header-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'শিরোনাম, বিষয় বা প্রতিবেদনের শব্দ লিখুন...'
                  : 'Search headlines, topics, or reports...'
              }
              className="flex-1 px-4 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100 focus:outline-2 focus:outline-[#991B1B]"
              autoFocus
            />
            <label htmlFor="header-search-category" className="sr-only">
              {lang === 'bn' ? 'বিভাগ বাছুন' : 'Filter by category'}
            </label>
            <select
              id="header-search-category"
              value={searchCat}
              onChange={(e) => setSearchCat(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-800 dark:text-neutral-100"
            >
              <option value="">{lang === 'bn' ? 'সব বিভাগ' : 'All Categories'}</option>
              {primaryNavCats.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {lang === 'en' ? cat.nameEn : cat.name}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] rounded-xl transition-colors whitespace-nowrap"
              >
                {lang === 'bn' ? 'খুঁজুন' : 'Search'}
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-2 rounded-xl text-neutral-500 hover:text-neutral-800 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800"
                aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close search'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Breaking News Ticker */}
      {breakingArticles.length > 0 && (
        <div className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-100/80 dark:bg-[#141414]">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 flex items-stretch h-10 overflow-hidden">
            <div className="bg-[#991B1B] text-white px-3.5 my-1 rounded-lg flex items-center text-xs font-bold tracking-wide whitespace-nowrap shrink-0">
              {lang === 'bn' ? 'সদ্যপ্রাপ্ত' : 'BREAKING'}
            </div>
            <div className="ticker-wrapper flex-1 overflow-hidden flex items-center pl-4">
              <div className="animate-ticker flex items-center gap-8 text-xs sm:text-sm font-medium text-neutral-800 dark:text-neutral-200">
                {[...breakingArticles, ...breakingArticles].map((item, idx) => (
                  <button
                    key={`${item.id}-${idx}`}
                    type="button"
                    onClick={() => onNavigate({ type: 'article', articleId: item.id })}
                    className="whitespace-nowrap hover:text-[#991B1B] dark:hover:text-rose-400 transition-colors flex items-center gap-3"
                  >
                    <span>{item.title}</span>
                    <span className="text-neutral-400" aria-hidden="true">
                      /
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-80 max-w-[85vw] h-full bg-white dark:bg-[#111111] text-neutral-900 dark:text-neutral-100 shadow-2xl rounded-r-2xl flex flex-col overflow-y-auto">
            <div className="px-4 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <img
                src="/images/dainik-jahan-logo.jpg"
                alt="দৈনিক জাহান"
                className="h-12 w-auto object-contain mix-blend-multiply dark:invert dark:mix-blend-screen"
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-5">
              <form onSubmit={handleSearchSubmit} className="flex gap-2">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'bn' ? 'সংবাদ খুঁজুন...' : 'Search news...'}
                  className="flex-1 px-3 py-2 text-sm bg-neutral-50 dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-700 rounded-xl"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 text-sm font-semibold bg-[#991B1B] text-white rounded-xl"
                >
                  {lang === 'bn' ? 'খুঁজুন' : 'Go'}
                </button>
              </form>

              <div>
                <div className="text-xs font-bold text-neutral-400 mb-2">
                  {lang === 'bn' ? 'সংবাদ বিভাগ' : 'Sections'}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {[...primaryNavCats, ...moreNavCats].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onNavigate({ type: 'category', categoryId: cat.id, slug: cat.nameEn });
                        setMobileMenuOpen(false);
                      }}
                      className="text-left px-3 py-2 text-sm font-medium rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      {lang === 'en' ? cat.nameEn : cat.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'archive' });
                      setMobileMenuOpen(false);
                    }}
                    className="text-left px-3 py-2 text-sm font-semibold text-[#991B1B] dark:text-rose-400 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    {lang === 'en' ? 'Archive (Archive.org)' : 'আর্কাইভ (Archive.org)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ type: 'sitemap' });
                      setMobileMenuOpen(false);
                    }}
                    className="text-left px-3 py-2 text-sm font-semibold text-[#991B1B] dark:text-rose-400 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    {lang === 'en' ? 'Sitemap' : 'সাইটম্যাপ'}
                  </button>
                </div>
              </div>

              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-4">
                <div className="text-xs font-bold text-neutral-400 mb-2">
                  {lang === 'bn' ? 'বিশ্বাসযোগ্যতা ও নীতি' : 'Trust & Governance'}
                </div>
                <div className="space-y-1">
                  {TRUST_NAV_ITEMS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        onNavigate({ type: 'trust', pageKey: item.key as TrustPageKey });
                        setMobileMenuOpen(false);
                      }}
                      className="block w-full text-left px-3 py-1.5 text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl"
                    >
                      {lang === 'en' ? item.labelEn : item.labelBn}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
