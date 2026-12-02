import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { INSTITUTIONAL_INFO, TRUST_NAV_ITEMS } from '../data/editorialMeta';
import type { InstitutionalPage, Language, RouteView, TrustPageKey } from '../types/news';

interface TrustPagesProps {
  pageKey: TrustPageKey;
  wpPages: InstitutionalPage[];
  lang: Language;
  onNavigate: (route: RouteView) => void;
}

export const TrustPages: React.FC<TrustPagesProps> = ({
  pageKey,
  wpPages,
  lang,
  onNavigate,
}) => {
  const [formType, setFormType] = useState<'news-tip' | 'correction' | 'editorial'>('news-tip');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitState, setSubmitState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [submitRef, setSubmitRef] = useState('');
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pageKey]);

  const currentNavItem = TRUST_NAV_ITEMS.find((t) => t.key === pageKey) || TRUST_NAV_ITEMS[0];
  const matchedWpPage = currentNavItem.wpSlug
    ? wpPages.find(
        (p) =>
          p.slug === currentNavItem.wpSlug ||
          p.slug === decodeURIComponent(currentNavItem.wpSlug || '')
      )
    : undefined;

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitState('loading');
    try {
      const res = await fetch('/api/wp/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: formType, name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Submission failed');
      }
      setSubmitState('success');
      setSubmitRef(data.referenceId || '');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err: any) {
      setSubmitState('error');
      setSubmitError(
        err?.message ||
          (lang === 'en'
            ? 'Please fill in all required fields with a valid email.'
            : 'অনুগ্রহ করে নাম, সঠিক ইমেইল ও বিস্তারিত বার্তা দিন।')
      );
    }
  };

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 min-h-[65vh]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Navigation Sidebar (3 cols) */}
        <aside className="lg:col-span-3 lg:sticky lg:top-16 border-b lg:border-b-0 lg:border-r border-neutral-200 dark:border-neutral-800 pb-6 lg:pb-0 lg:pr-6">
          <div className="flex items-center gap-2 text-xs font-bold text-[#991B1B] dark:text-rose-400 mb-3">
            <ShieldCheck className="w-4 h-4" />
            <span>{lang === 'en' ? 'TRUST & GOVERNANCE' : 'বিশ্বাসযোগ্যতা ও নীতিমালা'}</span>
          </div>
          <nav className="flex flex-row lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {TRUST_NAV_ITEMS.map((item) => {
              const active = item.key === pageKey;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate({ type: 'trust', pageKey: item.key })}
                  className={`text-left px-3.5 py-2 text-sm rounded-xl whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#991B1B] text-white font-semibold'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  {lang === 'en' ? item.labelEn : item.labelBn}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Column (9 cols) */}
        <div className="lg:col-span-9 max-w-[78ch]">
          <div className="pb-4 mb-6 border-b-2 border-[#991B1B] dark:border-rose-500">
            <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-neutral-900 dark:text-white">
              {lang === 'en' ? currentNavItem.labelEn : matchedWpPage?.title || currentNavItem.labelBn}
            </h1>
          </div>

          {/* Authentic WordPress Page Body when available */}
          {matchedWpPage && pageKey !== 'privacy' && (
            <div
              className="article-prose text-neutral-800 dark:text-neutral-200 text-base sm:text-[17px] mb-10"
              dangerouslySetInnerHTML={{ __html: matchedWpPage.contentHtml }}
            />
          )}

          {/* Structured Ownership & Masthead Card on About / Editorial Team */}
          {(pageKey === 'about' || pageKey === 'editorial-team') && (
            <div className="mt-6 pt-6 border-t border-neutral-200 dark:border-neutral-800 space-y-6">
              <h2 className="font-editorial text-xl font-bold text-neutral-900 dark:text-white">
                {lang === 'en' ? 'Ownership & Legal Registration' : 'মালিকানা ও প্রাতিষ্ঠানিক নিবন্ধন'}
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800">
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400">
                    {lang === 'en' ? 'Founder' : 'প্রতিষ্ঠাতা'}
                  </dt>
                  <dd className="font-semibold text-neutral-900 dark:text-white mt-0.5">
                    {lang === 'en' ? INSTITUTIONAL_INFO.founderEn : INSTITUTIONAL_INFO.founderBn}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800">
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400">
                    {lang === 'en' ? 'Publisher' : 'প্রকাশক'}
                  </dt>
                  <dd className="font-semibold text-neutral-900 dark:text-white mt-0.5">
                    {lang === 'en' ? INSTITUTIONAL_INFO.publisherEn : INSTITUTIONAL_INFO.publisherBn}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800">
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400">
                    {lang === 'en' ? 'Editor' : 'সম্পাদক'}
                  </dt>
                  <dd className="font-semibold text-neutral-900 dark:text-white mt-0.5">
                    {lang === 'en' ? INSTITUTIONAL_INFO.editorEn : INSTITUTIONAL_INFO.editorBn}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800">
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400">
                    {lang === 'en' ? 'Operating Company' : 'পরিচালনাকারী প্রতিষ্ঠান'}
                  </dt>
                  <dd className="font-semibold text-neutral-900 dark:text-white mt-0.5">
                    {INSTITUTIONAL_INFO.operatorEn} (UK Reg: {INSTITUTIONAL_INFO.ukCompanyReg})
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="font-editorial text-base font-bold text-neutral-900 dark:text-white mb-2">
                  {lang === 'en' ? 'Companies House SIC Classifications' : 'কোম্পানি হাউজ SIC শ্রেণিবিভাগ'}
                </h3>
                <ul className="space-y-1.5 text-sm text-neutral-700 dark:text-neutral-300">
                  {INSTITUTIONAL_INFO.sicCodes.map((sic) => (
                    <li key={sic.code} className="tabular-nums">
                      <span className="font-semibold">{sic.code}</span> —{' '}
                      {lang === 'en' ? sic.labelEn : sic.labelBn}
                    </li>
                  ))}
                </ul>
                <a
                  href={INSTITUTIONAL_INFO.companiesHouseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#991B1B] dark:text-rose-400 hover:underline"
                >
                  <span>
                    {lang === 'en'
                      ? 'Verify Official UK Companies House Record'
                      : 'সরকারি Companies House রেকর্ড যাচাই করুন'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* Privacy Policy */}
          {pageKey === 'privacy' && (
            <div className="space-y-5 text-base text-neutral-800 dark:text-neutral-200 leading-relaxed">
              <p>
                {lang === 'en'
                  ? 'Dainik Jahan respects reader privacy and handles personal contact details, newsletter subscriptions, and editorial submissions in accordance with transparent data protection practices.'
                  : 'দৈনিক জাহান পাঠকের ব্যক্তিগত তথ্যের গোপনীয়তা রক্ষায় প্রতিশ্রুতিবদ্ধ। নিউজলেটার নিবন্ধন, সংবাদ প্রেরণ এবং সংশোধনের আবেদনে প্রদত্ত তথ্য কেবল সম্পাদকীয় যোগাযোগের উদ্দেশ্যে ব্যবহৃত হয়।'}
              </p>
              <h2 className="font-editorial text-xl font-bold text-neutral-900 dark:text-white">
                {lang === 'en' ? '1. Data Collection & Local Preferences' : '১. তথ্য সংগ্রহ ও স্থানীয় পছন্দ'}
              </h2>
              <p>
                {lang === 'en'
                  ? 'Reading preferences such as dark mode, language selection, and bookmarked stories are stored locally in your browser. Email addresses submitted for newsletters or corrections are used solely for delivering requested updates or responding to editorial inquiries.'
                  : 'ডার্ক মোড, ভাষা নির্বাচন ও সংরক্ষিত সংবাদের তালিকা আপনার ব্রাউজারে সংরক্ষিত থাকে। নিউজলেটার বা যোগাযোগ ফর্মের ইমেইল কেবল সংশ্লিষ্ট সেবা প্রদানে ব্যবহৃত হয় এবং তৃতীয় পক্ষের কাছে বিক্রি বা হস্তান্তর করা হয় না।'}
              </p>
              <h2 className="font-editorial text-xl font-bold text-neutral-900 dark:text-white">
                {lang === 'en' ? '2. Source Protection' : '২. সংবাদ সূত্রের সুরক্ষা'}
              </h2>
              <p>
                {lang === 'en'
                  ? 'Confidential tips submitted to Dainik Jahan are reviewed strictly by our senior editorial desk in accordance with our Editorial & Fact-Checking Policies.'
                  : 'দৈনিক জাহানের সম্পাদকীয় ডেস্কে প্রেরিত গোপন তথ্য ও নথিপত্র আমাদের সম্পাদকীয় ও ফ্যাক্ট-চেকিং নীতিমালা অনুযায়ী সুরক্ষিত রাখা হয়।'}
              </p>
            </div>
          )}

          {/* Contact & News Submission Guidelines */}
          {pageKey === 'contact' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 py-5 border-y border-neutral-200 dark:border-neutral-800 text-sm">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#991B1B] dark:text-rose-400 shrink-0 mt-1" />
                  <div>
                    <div className="font-bold text-neutral-900 dark:text-white">
                      {lang === 'en' ? 'Head Office' : 'প্রধান কার্যালয়'}
                    </div>
                    <div className="text-neutral-600 dark:text-neutral-300 mt-0.5">
                      {lang === 'en' ? INSTITUTIONAL_INFO.officeAddressEn : INSTITUTIONAL_INFO.officeAddressBn}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-[#991B1B] dark:text-rose-400 shrink-0 mt-1" />
                  <div>
                    <div className="font-bold text-neutral-900 dark:text-white">
                      {lang === 'en' ? 'Editorial Email' : 'সম্পাদকীয় ইমেইল'}
                    </div>
                    <a
                      href={`mailto:${INSTITUTIONAL_INFO.email}`}
                      className="text-[#991B1B] dark:text-rose-400 hover:underline mt-0.5 block"
                    >
                      {INSTITUTIONAL_INFO.email}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-[#991B1B] dark:text-rose-400 shrink-0 mt-1" />
                  <div>
                    <div className="font-bold text-neutral-900 dark:text-white">
                      {lang === 'en' ? 'News Desk Phone' : 'বার্তা কক্ষ'}
                    </div>
                    <div className="text-neutral-600 dark:text-neutral-300 mt-0.5 tabular-nums">
                      {lang === 'en' ? INSTITUTIONAL_INFO.phone : INSTITUTIONAL_INFO.phoneBn}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h2 className="font-editorial text-xl font-bold text-neutral-900 dark:text-white mb-2">
                  {lang === 'en'
                    ? 'News Submission, Correction & Right-of-Reply Desk'
                    : 'সংবাদ প্রেরণ, সংশোধন ও জবাবের আবেদন'}
                </h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-5 leading-relaxed">
                  {lang === 'en'
                    ? 'Submissions must include verifiable facts, primary documentation, or exact article links for correction requests. Anonymous unverified claims are not published without independent corroboration.'
                    : 'সংবাদ প্রেরণ বা সংশোধনের আবেদনের সাথে নির্দিষ্ট তারিখ, স্থান, প্রমাণ বা সংশ্লিষ্ট প্রতিবেদনের লিংক উল্লেখ করুন। স্বাধীন যাচাই ছাড়া কোনো যাচাইহীন দাবি প্রকাশ করা হয় না।'}
                </p>

                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sub-type" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                        {lang === 'en' ? 'Inquiry Type' : 'যোগাযোগের ধরন'}
                      </label>
                      <select
                        id="sub-type"
                        value={formType}
                        onChange={(e) => setFormType(e.target.value as any)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141414] border border-neutral-300 dark:border-neutral-700 rounded-xl"
                      >
                        <option value="news-tip">
                          {lang === 'en' ? 'News Submission / Press Release' : 'সংবাদ ও প্রেস বিজ্ঞপ্তি প্রেরণ'}
                        </option>
                        <option value="correction">
                          {lang === 'en' ? 'Factual Correction Request' : 'তথ্যগত সংশোধনের আবেদন'}
                        </option>
                        <option value="editorial">
                          {lang === 'en' ? 'Right of Reply / Editorial Desk' : 'জবাবের অধিকার / সম্পাদকীয় যোগাযোগ'}
                        </option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="sub-name" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                        {lang === 'en' ? 'Full Name' : 'আপনার নাম'}
                      </label>
                      <input
                        id="sub-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141414] border border-neutral-300 dark:border-neutral-700 rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sub-email" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                        {lang === 'en' ? 'Email Address' : 'ইমেইল ঠিকানা'}
                      </label>
                      <input
                        id="sub-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141414] border border-neutral-300 dark:border-neutral-700 rounded-xl"
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-subject" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                        {lang === 'en' ? 'Subject / Article Headline' : 'বিষয় / প্রতিবেদনের শিরোনাম'}
                      </label>
                      <input
                        id="sub-subject"
                        type="text"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141414] border border-neutral-300 dark:border-neutral-700 rounded-xl"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="sub-message" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      {lang === 'en' ? 'Details & Supporting Evidence' : 'বিস্তারিত বিবরণ ও প্রাসঙ্গিক প্রমাণ'}
                    </label>
                    <textarea
                      id="sub-message"
                      rows={5}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141414] border border-neutral-300 dark:border-neutral-700 rounded-xl"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitState === 'loading'}
                    className="px-6 py-2.5 text-sm font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] rounded-xl transition-colors disabled:opacity-60"
                  >
                    {submitState === 'loading'
                      ? lang === 'en'
                        ? 'Submitting...'
                        : 'প্রেরণ হচ্ছে...'
                      : lang === 'en'
                        ? 'Submit to Editorial Desk'
                        : 'সম্পাদকীয় ডেস্কে পাঠান'}
                  </button>

                  {submitState === 'success' && (
                    <p className="text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-2 font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {lang === 'en'
                          ? `Received by the editorial desk. Reference: ${submitRef}`
                          : `আপনার বার্তা সম্পাদকীয় ডেস্কে গৃহীত হয়েছে। রেফারেন্স নম্বর: ${submitRef}`}
                      </span>
                    </p>
                  )}
                  {submitState === 'error' && (
                    <p className="text-sm text-[#991B1B] dark:text-rose-400 font-medium">{submitError}</p>
                  )}
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
