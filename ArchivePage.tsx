import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Newspaper,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import type { InstitutionalPage, Language, RouteView } from '../types/news';
import type {
  ArchiveOrgItem,
  ArchiveStatusSummary,
  WaybackCapture,
} from '../utils/archiveClient';
import { formatNewsDate, toBengaliDigits } from '../utils/newsNormalizer';

interface ArchivePageProps {
  lang: Language;
  onNavigate: (route: RouteView) => void;
}

interface ArchiveRecordsResponse {
  waybackCaptures: WaybackCapture[];
  archiveItems: ArchiveOrgItem[];
  epaperPage: InstitutionalPage | null;
  latestArticles: Array<{
    id: number;
    title: string;
    date: string;
    link: string;
    waybackLookupUrl: string;
  }>;
}

export const ArchivePage: React.FC<ArchivePageProps> = ({ lang, onNavigate }) => {
  const [status, setStatus] = useState<ArchiveStatusSummary | null>(null);
  const [records, setRecords] = useState<ArchiveRecordsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [selectedDatePublish, setSelectedDatePublish] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [syncState, setSyncState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [syncMsg, setSyncMsg] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [saveMsg, setSaveMsg] = useState('');
  const [savedLink, setSavedLink] = useState('');
  const [publishState, setPublishState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [publishMsg, setPublishMsg] = useState('');

  const loadArchiveData = useCallback(async (q = '', date = '', showSkeleton = true) => {
    if (showSkeleton) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (date) params.set('date', date);

      const [statusData, recordsData] = await Promise.all([
        fetch('/api/archive/status').then((r) => r.json()),
        fetch(`/api/archive/records?${params.toString()}`).then((r) => r.json()),
      ]);
      setStatus(statusData);
      setRecords(recordsData);
    } catch {
      // Preserve previously fetched state if a background refresh fails
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    void loadArchiveData();
  }, [loadArchiveData]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadArchiveData(searchFilter, dateFilter);
  };

  const handleSyncWordPress = async () => {
    setSyncState('loading');
    setSyncMsg('');
    try {
      const res = await fetch('/api/wp/sync', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error('Sync failed');
      setSyncState('done');
      setSyncMsg(
        lang === 'en'
          ? `Synced ${data.postCount} articles (${data.source}).`
          : `লাইভ ওয়ার্ডপ্রেস থেকে ${toBengaliDigits(data.postCount)}টি সংবাদ সিঙ্ক হয়েছে।`
      );
      await loadArchiveData(searchFilter, dateFilter, false);
    } catch {
      setSyncState('error');
      setSyncMsg(lang === 'en' ? 'Sync request failed.' : 'সিঙ্ক সম্পন্ন করা যায়নি।');
    }
  };

  const handleSaveToWayback = async (targetUrl: string) => {
    setSaveState('loading');
    setSaveMsg('');
    setSavedLink('');
    try {
      const res = await fetch('/api/archive/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || data.error || 'Archive.org snapshot failed');
      }
      setSaveState('done');
      setSavedLink(data.archiveUrl || `https://web.archive.org/web/*/${targetUrl}`);
      setSaveMsg(
        lang === 'en'
          ? 'Snapshot submitted to Archive.org Wayback Machine.'
          : 'Archive.org ওয়েব্যাক মেশিনে সংরক্ষণ অনুরোধ পাঠানো হয়েছে।'
      );
    } catch (err: any) {
      setSaveState('error');
      setSaveMsg(
        err?.message ||
          (lang === 'en'
            ? 'Could not submit snapshot right now.'
            : 'এই মুহূর্তে Archive.org স্ন্যাপশট পাঠানো যায়নি।')
      );
    }
  };

  const handlePublishEdition = async () => {
    setPublishState('loading');
    setPublishMsg('');
    try {
      const res = await fetch('/api/archive/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: selectedDatePublish }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setPublishState('error');
        setPublishMsg(
          data.requiresCredentials
            ? lang === 'en'
              ? 'Server Archive.org S3 keys (ARCHIVE_ORG_ACCESS_KEY & ARCHIVE_ORG_SECRET_KEY) are not configured yet.'
              : 'সার্ভারে Archive.org S3 কী (ARCHIVE_ORG_ACCESS_KEY ও ARCHIVE_ORG_SECRET_KEY) এখনো যুক্ত করা হয়নি।'
            : data.error || 'Upload failed'
        );
        return;
      }
      setPublishState('done');
      setPublishMsg(
        lang === 'en'
          ? `Permanent edition uploaded: ${data.item?.detailsUrl}`
          : `স্থায়ী সংস্করণ Archive.org-এ আপলোড হয়েছে: ${data.item?.identifier}`
      );
      await loadArchiveData(searchFilter, dateFilter, false);
    } catch {
      setPublishState('error');
      setPublishMsg(lang === 'en' ? 'Edition upload failed.' : 'সংস্করণ আপলোড ব্যর্থ হয়েছে।');
    }
  };

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[65vh] space-y-10">
      {/* Header */}
      <div className="pb-5 border-b-2 border-[#991B1B] dark:border-rose-500 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-1">
            <button type="button" onClick={() => onNavigate({ type: 'home' })} className="hover:underline">
              {lang === 'en' ? 'Home' : 'প্রচ্ছদ'}
            </button>{' '}
            / {lang === 'en' ? 'Digital Archive & E-Paper' : 'ডিজিটাল আর্কাইভ ও ই-পেপার'}
          </div>
          <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-neutral-900 dark:text-white flex items-center gap-3">
            <Archive className="w-7 h-7 text-[#991B1B] dark:text-rose-400 shrink-0" />
            <span>
              {lang === 'en'
                ? 'Dainik Jahan Permanent Archive (Archive.org)'
                : 'দৈনিক জাহান স্থায়ী আর্কাইভ (Archive.org)'}
            </span>
          </h1>
          <p className="mt-2 text-sm sm:text-base text-neutral-600 dark:text-neutral-300 max-w-3xl">
            {lang === 'en'
              ? 'Read permanently preserved daily editions, inspect Wayback Machine snapshots, or browse the official e-paper directly via Archive.org and dainikjahan.com.'
              : 'তারিখ অনুযায়ী সংরক্ষিত দৈনিক সংস্করণ, Archive.org ওয়েব্যাক মেশিনের স্ন্যাপশট এবং ই-পেপার সরাসরি এখান থেকে দেখুন।'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSyncWordPress}
            disabled={syncState === 'loading'}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold border border-neutral-300 dark:border-neutral-700 rounded-xl text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${syncState === 'loading' ? 'animate-spin' : ''}`} />
            <span>{lang === 'en' ? 'Sync WordPress Now' : 'ওয়ার্ডপ্রেস সিঙ্ক করুন'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSaveToWayback('https://www.dainikjahan.com/')}
            disabled={saveState === 'loading'}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] rounded-xl transition-colors"
          >
            <UploadCloud className="w-4 h-4" />
            <span>
              {saveState === 'loading'
                ? lang === 'en'
                  ? 'Archiving...'
                  : 'সংরক্ষণ হচ্ছে...'
                : lang === 'en'
                  ? 'Snapshot Front Page'
                  : 'আজকের প্রচ্ছদ Archive.org-এ সেভ করুন'}
            </span>
          </button>
        </div>
      </div>

      {/* Action Feedback Banners */}
      {(syncMsg || saveMsg || publishMsg) && (
        <div className="space-y-2 text-sm">
          {syncMsg && (
            <div className="flex items-center gap-2 text-neutral-800 dark:text-neutral-200 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{syncMsg}</span>
            </div>
          )}
          {saveMsg && (
            <div
              className={`flex flex-wrap items-center gap-2 font-medium ${
                saveState === 'error'
                  ? 'text-[#991B1B] dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              <span>{saveMsg}</span>
              {savedLink && (
                <a
                  href={savedLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline font-semibold"
                >
                  <span>{lang === 'en' ? 'Open on Archive.org' : 'Archive.org-এ দেখুন'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
          {publishMsg && (
            <div
              className={`font-medium ${
                publishState === 'error'
                  ? 'text-amber-800 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {publishMsg}
            </div>
          )}
        </div>
      )}

      {/* Integration Readiness Strip */}
      {status && (
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 py-5 border-y border-neutral-200 dark:border-neutral-800 text-sm">
          <div>
            <dt className="text-xs text-neutral-500 dark:text-neutral-400">
              {lang === 'en' ? 'WordPress REST Endpoint' : 'ওয়ার্ডপ্রেস এপিআই সংযোগ'}
            </dt>
            <dd className="font-semibold text-neutral-900 dark:text-white mt-0.5 truncate">
              {status.wpBaseUrl.replace('https://', '')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-neutral-500 dark:text-neutral-400">
              {lang === 'en' ? 'WP Auth & Realtime Webhook' : 'রিয়েল-টাইম ওয়েবহুক ও অথ'}
            </dt>
            <dd className="font-semibold text-neutral-900 dark:text-white mt-0.5">
              {status.hasWpAuth || status.hasWebhookSecret
                ? lang === 'en'
                  ? 'Configured'
                  : 'সক্রিয় রয়েছে'
                : lang === 'en'
                  ? 'Public Read Active · Webhook Pending'
                  : 'পাবলিক সিঙ্ক চালু · ওয়েবহুক সেটআপ বাকি'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-neutral-500 dark:text-neutral-400">
              {lang === 'en' ? 'Archive.org S3 Automation' : 'Archive.org S3 অটোমেশন'}
            </dt>
            <dd className="font-semibold text-neutral-900 dark:text-white mt-0.5">
              {status.hasArchiveOrgKeys
                ? lang === 'en'
                  ? 'S3 Keys Configured'
                  : 'S3 কী যুক্ত আছে'
                : lang === 'en'
                  ? 'Needs S3 Access & Secret Keys'
                  : 'Archive.org S3 কী প্রয়োজন'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-neutral-500 dark:text-neutral-400">
              {lang === 'en' ? 'Last Live WordPress Sync' : 'সর্বশেষ লাইভ সিঙ্ক'}
            </dt>
            <dd className="font-semibold text-neutral-900 dark:text-white mt-0.5 tabular-nums">
              {formatNewsDate(status.lastLiveSyncAt, lang)}
            </dd>
          </div>
        </dl>
      )}

      {/* Search & Date Filter + Daily Edition Uploader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <form onSubmit={handleFilterSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label htmlFor="archive-q" className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                {lang === 'en' ? 'Filter URL or Topic' : 'সংবাদ বা লিংক খুঁজুন'}
              </label>
              <input
                id="archive-q"
                type="search"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. epaper, politics...' : 'যেমন: epaper বা তারিখ...'}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141414] border border-neutral-300 dark:border-neutral-700 rounded-xl"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="archive-date" className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                {lang === 'en' ? 'Archive Date' : 'আর্কাইভের তারিখ'}
              </label>
              <input
                id="archive-date"
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141414] border border-neutral-300 dark:border-neutral-700 rounded-xl"
              />
            </div>
            <div className="sm:col-span-3 flex items-end">
              <button
                type="submit"
                className="w-full px-4 py-2.5 text-sm font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] rounded-xl transition-colors"
              >
                {lang === 'en' ? 'Search Archive' : 'আর্কাইভ খুঁজুন'}
              </button>
            </div>
          </form>

          {/* Permanent Archive.org Items */}
          <div>
            <h2 className="font-editorial text-xl font-bold text-neutral-900 dark:text-white pb-2 mb-4 border-b border-neutral-200 dark:border-neutral-800">
              {lang === 'en'
                ? 'Permanent Editions Stored on Archive.org'
                : 'Archive.org-এ স্থায়ীভাবে সংরক্ষিত সংস্করণ'}
            </h2>
            {loading ? (
              <div className="h-24 bg-neutral-100 dark:bg-neutral-800 animate-pulse rounded-xl" />
            ) : !records?.archiveItems.length ? (
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                {lang === 'en'
                  ? 'No permanent daily edition bundles uploaded to Archive.org yet. Once Archive.org S3 keys are added to server settings, daily editions are archived permanently and appear here with direct links.'
                  : 'Archive.org-এ এখনো কোনো দৈনিক সংস্করণ প্যাকেজ আপলোড হয়নি। সার্ভারে Archive.org S3 কী যুক্ত হলে প্রতিদিনের পত্রিকা স্বয়ংক্রিয়ভাবে এখানে স্থায়ী লিংকসহ যুক্ত হবে।'}
              </p>
            ) : (
              <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {records.archiveItems.map((item) => (
                  <li key={item.identifier} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-editorial text-base font-bold text-neutral-900 dark:text-white">
                        {item.title}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                        ID: {item.identifier} {item.date ? `· ${item.date}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <a
                        href={item.detailsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold bg-[#991B1B] hover:bg-[#7F1D1D] text-white rounded-xl transition-colors"
                      >
                        <span>{lang === 'en' ? 'View on Archive.org' : 'পত্রিকা দেখুন (Archive.org)'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Wayback Machine Snapshots */}
          <div>
            <h2 className="font-editorial text-xl font-bold text-neutral-900 dark:text-white pb-2 mb-4 border-b border-neutral-200 dark:border-neutral-800">
              {lang === 'en'
                ? 'Wayback Machine Web Snapshots (dainikjahan.com)'
                : 'ওয়েব্যাক মেশিন স্ন্যাপশট (dainikjahan.com)'}
            </h2>
            {loading ? (
              <div className="h-24 bg-neutral-100 dark:bg-neutral-800 animate-pulse rounded-xl" />
            ) : !records?.waybackCaptures.length ? (
              <div className="text-sm text-neutral-600 dark:text-neutral-400 space-y-2">
                <p>
                  {lang === 'en'
                    ? 'No Wayback Machine captures matched this filter yet. Click "Snapshot Front Page" above or inspect the live archive index directly on web.archive.org.'
                    : 'এই ফিল্টারে এখনো ওয়েব্যাক মেশিনে কোনো স্ন্যাপশট পাওয়া যায়নি। উপরের “আজকের প্রচ্ছদ Archive.org-এ সেভ করুন” বোতামে ক্লিক করে স্ন্যাপশট তৈরি করতে পারেন।'}
                </p>
                <a
                  href="https://web.archive.org/web/*/https://www.dainikjahan.com/*"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#991B1B] dark:text-rose-400 hover:underline"
                >
                  <span>
                    {lang === 'en'
                      ? 'Browse full dainikjahan.com index on web.archive.org'
                      : 'web.archive.org-এ dainikjahan.com আর্কাইভ দেখুন'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {records.waybackCaptures.map((cap) => (
                  <li key={`${cap.timestamp}-${cap.originalUrl}`} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                        {cap.originalUrl}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {cap.formattedDate} · {cap.mimeType}
                      </div>
                    </div>
                    <a
                      href={cap.archiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#991B1B] dark:text-rose-400 hover:underline shrink-0"
                    >
                      <span>{lang === 'en' ? 'Open Snapshot' : 'স্ন্যাপশট দেখুন'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Latest Published Reports with Direct Archive.org Links */}
          {records?.latestArticles && records.latestArticles.length > 0 && (
            <div>
              <h2 className="font-editorial text-xl font-bold text-neutral-900 dark:text-white pb-2 mb-4 border-b border-neutral-200 dark:border-neutral-800">
                {lang === 'en'
                  ? 'Recent Reports — Archive & Read Directly'
                  : 'সাম্প্রতিক প্রতিবেদন — সরাসরি পাঠ ও আর্কাইভ লিংক'}
              </h2>
              <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {records.latestArticles.map((art) => (
                  <li key={art.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onNavigate({ type: 'article', articleId: art.id })}
                        className="text-left font-editorial text-sm sm:text-base font-semibold text-neutral-900 dark:text-white hover:text-[#991B1B] dark:hover:text-rose-400"
                      >
                        {art.title}
                      </button>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {formatNewsDate(art.date, lang)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-xs font-semibold">
                      <a
                        href={art.waybackLookupUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#991B1B] dark:text-rose-400 hover:underline"
                      >
                        <span>{lang === 'en' ? 'Archive.org' : 'Archive.org লিংক'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleSaveToWayback(art.link)}
                        className="text-neutral-600 dark:text-neutral-300 hover:text-[#991B1B] dark:hover:text-white"
                      >
                        {lang === 'en' ? 'Save Copy' : 'সেভ করুন'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right Sidebar: Daily Edition Uploader & E-Paper */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="p-5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#991B1B] dark:text-rose-400">
              <Calendar className="w-4 h-4" />
              <span>{lang === 'en' ? 'DAILY EDITION ARCHIVER' : 'দৈনিক সংস্করণ আর্কাইভার'}</span>
            </div>
            <h3 className="font-editorial text-lg font-bold text-neutral-900 dark:text-white">
              {lang === 'en'
                ? 'Publish Daily Edition Bundle to Archive.org'
                : 'Archive.org-এ দৈনিক সংস্করণ পাঠান'}
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {lang === 'en'
                ? 'Packages all published reports for the selected date into a permanent Internet Archive item (dainikjahan-edition-YYYY-MM-DD).'
                : 'নির্বাচিত তারিখের সব প্রকাশিত সংবাদ একত্র করে Archive.org-এ স্থায়ী ডিজিটাল সংস্করণ হিসেবে সংরক্ষণ করে।'}
            </p>
            <div>
              <label htmlFor="publish-date" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                {lang === 'en' ? 'Edition Date' : 'সংস্করণের তারিখ'}
              </label>
              <input
                id="publish-date"
                type="date"
                value={selectedDatePublish}
                onChange={(e) => setSelectedDatePublish(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-700 rounded-xl"
              />
            </div>
            <button
              type="button"
              onClick={handlePublishEdition}
              disabled={publishState === 'loading'}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] rounded-xl transition-colors disabled:opacity-60"
            >
              {publishState === 'loading'
                ? lang === 'en'
                  ? 'Uploading...'
                  : 'আপলোড হচ্ছে...'
                : lang === 'en'
                  ? 'Upload Daily Edition'
                  : 'দৈনিক সংস্করণ আপলোড করুন'}
            </button>
          </div>

          <div className="p-5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-2xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#991B1B] dark:text-rose-400">
              <Newspaper className="w-4 h-4" />
              <span>{lang === 'en' ? 'OFFICIAL E-PAPER' : 'দৈনিক জাহান ই-পেপার'}</span>
            </div>
            <h3 className="font-editorial text-lg font-bold text-neutral-900 dark:text-white">
              {lang === 'en' ? 'Print & E-Paper Edition' : 'ছাপা ও ই-পেপার সংস্করণ'}
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {lang === 'en'
                ? 'Open the official Dainik Jahan E-Paper edition or view its preserved copy on Archive.org.'
                : 'দৈনিক জাহানের মূল ই-পেপার সংস্করণ দেখুন অথবা Archive.org-এ সংরক্ষিত কপি পড়ুন।'}
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <a
                href="https://www.dainikjahan.com/epaper/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between px-3.5 py-2.5 text-xs sm:text-sm font-semibold bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-700 rounded-xl hover:border-[#991B1B] dark:hover:border-rose-500 transition-colors"
              >
                <span>{lang === 'en' ? 'Open Live E-Paper' : 'ই-পেপার দেখুন (dainikjahan.com)'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href="https://web.archive.org/web/*/https://www.dainikjahan.com/epaper/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between px-3.5 py-2.5 text-xs sm:text-sm font-semibold bg-white dark:bg-[#0A0A0A] border border-neutral-300 dark:border-neutral-700 rounded-xl hover:border-[#991B1B] dark:hover:border-rose-500 transition-colors"
              >
                <span>{lang === 'en' ? 'E-Paper on Archive.org' : 'ই-পেপার আর্কাইভ (Archive.org)'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
};
