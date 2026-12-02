import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { AlertTriangle, ArrowUpRight, CheckCircle2, ClipboardCheck, Clock3, FileImage, Globe2, ShieldCheck, Sparkles } from 'lucide-react';
import {
  auditEditorialDraft,
  EDITORIAL_PIPELINE,
  type EditorialAuditResult,
  tenderRegionPriority,
  type EditorialDraft,
  type EditorialKind,
} from '../utils/editorialWorkflow';
import { EDITORIAL_SOURCE_SLOTS, EXTERNAL_SERVICE_SLOTS } from '../data/editorialSources';
import type { Language } from '../types/news';

interface RuntimeConfig {
  services: Record<string, boolean>;
  sources: Record<string, boolean>;
}

interface FeedItem {
  id: string;
  kind: 'job' | 'tender' | 'news';
  title: string;
  summary: string;
  organization: string | null;
  deadline: string | null;
  applyUrl: string | null;
  hiringCount: string | null;
  location: string | null;
  translatedTitleBn: string | null;
  translatedSummaryBn: string | null;
  sourceName: string;
  sourceUrl: string;
  sourceLanguage: string;
  sourceImageUrl: string | null;
  focus: 'breaking' | 'good-news' | 'general';
}

interface EditorialFeedResponse {
  jobs: FeedItem[];
  tenders: FeedItem[];
  news: FeedItem[];
  configured: boolean;
  failedSourceIds: string[];
}

const fetcher = async (url: string): Promise<RuntimeConfig> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Configuration status unavailable');
  return response.json();
};

const labels = {
  bn: { title: 'সম্পাদকীয় অপারেশন ডেস্ক', subtitle: 'চাকরি, দরপত্র ও অংশীদার সংবাদ—প্রকাশের আগে যাচাই ও মানবিক পর্যালোচনার জন্য।', readiness: 'সংযোগ প্রস্তুতি', submit: 'যাচাই চালান', clear: 'ফর্ম পরিষ্কার', source: 'মূল সূত্রের HTTPS লিংক', sourceName: 'সূত্র / প্রকাশক', titleField: 'শিরোনাম', body: 'সংবাদ / সারাংশ', kind: 'কনটেন্টের ধরন', job: 'চাকরি', tender: 'দরপত্র', news: 'সংবাদ', organization: 'নিয়োগকারী / ক্রয়কারী সংস্থা', deadline: 'আবেদনের / জমার শেষ তারিখ', applyUrl: 'অফিশিয়াল আবেদন লিংক', location: 'জেলা / অঞ্চল', hiring: 'পদসংখ্যা / তথ্য', attribution: 'স্বত্ব ও ছবি ব্যবহারের অনুমতি যাচাই', translation: 'মূল ভাষা', focus: 'সংবাদ ফোকাস', region: 'কভারেজ অঞ্চল', goodNews: 'গুড নিউজ', breaking: 'ব্রেকিং', general: 'সাধারণ', priority: 'অগ্রাধিকার অঞ্চল', nationwide: 'সারাদেশ', review: 'যাচাই ফলাফল', noData: 'এখানে কোনো সংবাদ সংগ্রহ বা প্রকাশ করা হয় না; সংযুক্ত ফিড ও সম্পাদকীয় অনুমোদন প্রয়োজন।', export: 'JSON ড্রাফট ডাউনলোড', offline: 'সংযোগ নেই', enabled: 'সংযুক্ত', pending: 'পরে সংযুক্ত হবে', localOnly: 'এই পরীক্ষাটি বর্তমান সেশনে চলে; স্থায়ী স্টোরেজ বা অটো-পাবলিশ নেই।', mustReview: 'মানব সম্পাদকের অনুমোদন আবশ্যক', translationBn: 'বাংলা অনুবাদ', translationOff: 'অনুবাদ শুধু সুরক্ষিত সার্ভার-ওয়ার্কফ্লোতে চলে' },
  en: { title: 'Editorial operations desk', subtitle: 'Pre-publication checks for jobs, tenders and partner-sourced reporting.', readiness: 'Connector readiness', submit: 'Run checks', clear: 'Clear form', source: 'Primary HTTPS source URL', sourceName: 'Source / publisher', titleField: 'Headline', body: 'Report / summary', kind: 'Content type', job: 'Job circular', tender: 'Tender', news: 'News', organization: 'Employer / procuring entity', deadline: 'Application / submission deadline', applyUrl: 'Official apply URL', location: 'District / region', hiring: 'Positions / details', attribution: 'Reuse rights for source image confirmed', translation: 'Source language', focus: 'Coverage focus', region: 'Coverage region', goodNews: 'Good news', breaking: 'Breaking', general: 'General', priority: 'Priority region', nationwide: 'Nationwide', review: 'Review result', noData: 'This desk does not fetch or publish stories. Connected feeds and editorial approval are required.', export: 'Download JSON draft', offline: 'Not connected', enabled: 'Connected', pending: 'Connect later', localOnly: 'Checks run for this session only; no persistent storage or auto-publishing is enabled.', mustReview: 'Human editor approval required', translationBn: 'Bengali translation', translationOff: 'Translation runs only through the authenticated server workflow' },
} as const;

const feedFetcher = async (url: string): Promise<EditorialFeedResponse> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Feed preview unavailable');
  return response.json();
};

const serviceKeyById: Record<string, string> = {
  translation: 'translation', 'ai-review': 'aiReview', photocard: 'photocard', facebook: 'facebook',
};

export function EditorialDeskPage({ lang }: { lang: Language }) {
  const text = labels[lang];
  const [draft, setDraft] = useState<EditorialDraft>({ kind: 'news', title: '', body: '', sourceUrl: '', sourceName: '' });
  const [result, setResult] = useState<EditorialAuditResult | null>(null);
  const { data: runtime, error: configError } = useSWR('/api/editorial/config', fetcher, { revalidateOnFocus: false, shouldRetryOnError: false });
  const { data: feedData } = useSWR('/api/editorial/feeds', feedFetcher, { revalidateOnFocus: false, shouldRetryOnError: false });

  const readiness = useMemo(() => ({
    sources: EDITORIAL_SOURCE_SLOTS.map((slot) => ({ ...slot, connected: runtime?.sources[slot.id] ?? false })),
    services: EXTERNAL_SERVICE_SLOTS.map((slot) => ({ ...slot, connected: runtime?.services[serviceKeyById[slot.id]] ?? false })),
  }), [runtime]);

  const update = <K extends keyof EditorialDraft>(key: K, value: EditorialDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setResult(null);
  };

  const runAudit = async () => {
    try {
      const response = await fetch('/api/editorial/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      if (response.ok) {
        setResult(await response.json());
        return;
      }
    } catch {
      // Keep the local deterministic checks available when the API is offline.
    }
    setResult(auditEditorialDraft(draft));
  };

  const exportDraft = () => {
    const blob = new Blob([JSON.stringify({ draft, audit: result, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dainik-jahan-editorial-draft.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const fieldClass = 'w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none transition focus:border-rose-800 focus:ring-2 focus:ring-rose-800/15 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100';
  const fieldLabel = 'mb-1.5 block text-sm font-semibold text-stone-800 dark:text-stone-200';

  return (
    <section className="min-h-[70vh] bg-[#f6f4ef] px-4 py-8 text-stone-900 dark:bg-[#10110f] dark:text-stone-100 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 border-b border-stone-300 pb-6 dark:border-stone-800">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-rose-900/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-rose-900 dark:text-rose-300"><ShieldCheck size={14} /> Dainik Jahan · Editorial safeguards</div>
          <h1 className="font-editorial text-3xl font-bold sm:text-4xl">{text.title}</h1>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-stone-600 dark:text-stone-300">{text.subtitle}</p>
          <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-stone-500 dark:text-stone-400"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{text.localOnly} {text.mustReview}.</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
          <form className="space-y-5 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900 sm:p-6" onSubmit={(event) => { event.preventDefault(); void runAudit(); }}>
            <div className="flex items-center justify-between gap-3 border-b border-stone-200 pb-4 dark:border-stone-800">
              <h2 className="font-editorial text-xl font-bold">{lang === 'bn' ? 'ড্রাফট প্রি-ফ্লাইট' : 'Draft preflight'}</h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-200">{text.mustReview}</span>
            </div>

            <div>
              <label className={fieldLabel} htmlFor="draft-kind">{text.kind}</label>
              <select id="draft-kind" className={fieldClass} value={draft.kind} onChange={(event) => update('kind', event.target.value as EditorialKind)}>
                <option value="news">{text.news}</option><option value="job">{text.job}</option><option value="tender">{text.tender}</option>
              </select>
            </div>
            <div><label className={fieldLabel} htmlFor="draft-title">{text.titleField}</label><input id="draft-title" className={fieldClass} value={draft.title} onChange={(event) => update('title', event.target.value)} maxLength={180} required /></div>
            <div><label className={fieldLabel} htmlFor="draft-body">{text.body}</label><textarea id="draft-body" className={`${fieldClass} min-h-36 resize-y`} value={draft.body} onChange={(event) => update('body', event.target.value)} maxLength={8000} required /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={fieldLabel} htmlFor="draft-source">{text.source}</label><input id="draft-source" type="url" className={fieldClass} value={draft.sourceUrl} onChange={(event) => update('sourceUrl', event.target.value)} placeholder="https://" /></div>
              <div><label className={fieldLabel} htmlFor="draft-source-name">{text.sourceName}</label><input id="draft-source-name" className={fieldClass} value={draft.sourceName} onChange={(event) => update('sourceName', event.target.value)} /></div>
            </div>
            {draft.kind !== 'news' && <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={fieldLabel} htmlFor="draft-organization">{text.organization}</label><input id="draft-organization" className={fieldClass} value={draft.organization || ''} onChange={(event) => update('organization', event.target.value)} /></div>
              <div><label className={fieldLabel} htmlFor="draft-deadline">{text.deadline}</label><input id="draft-deadline" type="date" className={fieldClass} value={draft.deadline || ''} onChange={(event) => update('deadline', event.target.value)} /></div>
              {draft.kind === 'job' && <div><label className={fieldLabel} htmlFor="draft-apply">{text.applyUrl}</label><input id="draft-apply" type="url" className={fieldClass} value={draft.applyUrl || ''} onChange={(event) => update('applyUrl', event.target.value)} placeholder="https://official-site.example/apply" /></div>}
              <div><label className={fieldLabel} htmlFor="draft-location">{text.location}</label><input id="draft-location" className={fieldClass} value={draft.location || ''} onChange={(event) => update('location', event.target.value)} placeholder={draft.kind === 'tender' ? 'District / Upazila' : undefined} />{draft.kind === 'tender' && draft.location && <p className="mt-1 text-xs font-semibold text-rose-800 dark:text-rose-300">{tenderRegionPriority(draft.location) === 'priority' ? text.priority : text.nationwide}</p>}</div>
              {draft.kind === 'job' && <div><label className={fieldLabel} htmlFor="draft-hiring">{text.hiring}</label><input id="draft-hiring" className={fieldClass} value={draft.hiringCount || ''} onChange={(event) => update('hiringCount', event.target.value)} /></div>}
              <div className="sm:col-span-2"><label className={fieldLabel} htmlFor="draft-org-logo">{lang === 'bn' ? 'প্রতিষ্ঠানের লোগো URL (ঐচ্ছিক)' : 'Organization logo URL (optional)'}</label><input id="draft-org-logo" type="url" className={fieldClass} value={draft.organizationLogoUrl || ''} onChange={(event) => update('organizationLogoUrl', event.target.value)} placeholder="https://" /></div>
            </div>}
            {draft.kind === 'news' && <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={fieldLabel} htmlFor="draft-language">{text.translation}</label><input id="draft-language" className={fieldClass} value={draft.translatedFrom || ''} onChange={(event) => update('translatedFrom', event.target.value)} placeholder="English / source language" /></div>
              <div className="sm:col-span-2"><div className="mb-1.5 flex items-center justify-between gap-2"><label className="text-sm font-semibold text-stone-800 dark:text-stone-200" htmlFor="draft-bengali">{text.translationBn}</label><span className="text-[11px] text-stone-500">{text.translationOff}</span></div><textarea id="draft-bengali" className={`${fieldClass} min-h-28 resize-y`} value={draft.translatedBodyBn || ''} onChange={(event) => update('translatedBodyBn', event.target.value)} maxLength={8000} /><p className="mt-1 text-xs text-stone-500">{lang === 'bn' ? 'সূত্রের ভাষা, নাম, তারিখ ও অর্থের সঙ্গে মিলিয়ে মানব সম্পাদক অনুবাদ যাচাই করবেন।' : 'A human editor should compare names, dates and meaning with the original.'}</p></div>
              <div><label className={fieldLabel} htmlFor="draft-focus">{text.focus}</label><select id="draft-focus" className={fieldClass} value={draft.newsFocus || 'general'} onChange={(event) => update('newsFocus', event.target.value as EditorialDraft['newsFocus'])}><option value="general">{text.general}</option><option value="breaking">{text.breaking}</option><option value="good-news">{text.goodNews}</option></select></div>
              <div><label className={fieldLabel} htmlFor="draft-region">{text.region}</label><input id="draft-region" className={fieldClass} value={draft.coverageRegion || ''} onChange={(event) => update('coverageRegion', event.target.value)} placeholder="Bangladesh / Asia / diaspora" /></div>
              <div><label className={fieldLabel} htmlFor="draft-attribution">{lang === 'bn' ? 'সূত্র-স্বীকৃতি' : 'Attribution'}</label><input id="draft-attribution" className={fieldClass} value={draft.attribution || ''} onChange={(event) => update('attribution', event.target.value)} placeholder={text.sourceName} /></div>
            </div>}
            <div><label className={fieldLabel} htmlFor="draft-image">{lang === 'bn' ? 'সূত্রের ছবি URL (ঐচ্ছিক)' : 'Source image URL (optional)'}</label><input id="draft-image" type="url" className={fieldClass} value={draft.sourceImageUrl || ''} onChange={(event) => update('sourceImageUrl', event.target.value)} placeholder="https://" /></div>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-stone-200 p-3 text-sm dark:border-stone-800">
              <input type="checkbox" className="mt-1 accent-rose-800" checked={Boolean(draft.imageRightsConfirmed)} onChange={(event) => update('imageRightsConfirmed', event.target.checked)} />
              <span>{text.attribution}<span className="mt-0.5 block text-xs text-stone-500">{draft.kind === 'news' ? (lang === 'bn' ? 'সাধারণ সংবাদে AI-তৈরি ছবি নিষিদ্ধ।' : 'AI-generated images are forbidden for regular news.') : (lang === 'bn' ? 'চাকরি ও দরপত্রে শর্তসাপেক্ষ ফটোকাড অনুমোদিত।' : 'Photocards are conditionally allowed for jobs and tenders only.')}</span></span>
            </label>
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#971c22] px-4 py-2 text-sm font-bold text-white hover:bg-[#78151a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2"><ClipboardCheck size={16} />{text.submit}</button>
              {result && <button type="button" onClick={exportDraft} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-stone-300 px-4 py-2 text-sm font-bold hover:bg-stone-50 dark:border-stone-700 dark:hover:bg-stone-800">{text.export}<ArrowUpRight size={15} /></button>}
              <button type="reset" onClick={() => { setDraft({ kind: 'news', title: '', body: '', sourceUrl: '', sourceName: '' }); setResult(null); }} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800">{text.clear}</button>
            </div>
            {result && <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-stone-700 dark:bg-stone-950" aria-live="polite">
              <div className="mb-3 flex items-center gap-2 font-bold">{result.status === 'blocked' ? <AlertTriangle className="text-red-700" size={18} /> : <CheckCircle2 className="text-emerald-700" size={18} />}<span>{text.review}: {result.status === 'blocked' ? (lang === 'bn' ? 'প্রকাশযোগ্য নয়' : 'Blocked') : text.mustReview}</span></div>
              <ul className="space-y-2">{result.issues.map((issue) => <li key={issue.code} className="flex gap-2 text-sm leading-6"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${issue.severity === 'blocker' ? 'bg-red-700' : issue.severity === 'review' ? 'bg-amber-500' : 'bg-sky-600'}`} /><span>{issue.message}</span></li>)}</ul>
              <p className="mt-3 border-t border-stone-200 pt-3 text-xs text-stone-500 dark:border-stone-800">{result.imageGenerationAllowed ? (lang === 'bn' ? 'এই বিভাগে ফটокard API যুক্ত হলে ব্যবহার করা যাবে।' : 'Photocard API may be used for this category when configured.') : (lang === 'bn' ? 'এই বিভাগে AI ছবি তৈরি সম্পূর্ণ নিষিদ্ধ।' : 'AI image generation is prohibited for this category.')}</p>
            </div>}
          </form>

          <aside className="space-y-5">
            <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="mb-4 flex items-center gap-2"><Globe2 className="text-rose-800 dark:text-rose-300" size={18} /><h2 className="font-editorial text-lg font-bold">{text.readiness}</h2></div>
              {configError && <p className="mb-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900 dark:bg-amber-950/50 dark:text-amber-100">{text.offline}: {text.noData}</p>}
              <div className="space-y-4">
                {readiness.sources.map((source) => <div key={source.id} className="border-b border-stone-100 pb-3 last:border-0 dark:border-stone-800"><div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold">{source.label}</p><span className="rounded-full bg-stone-100 px-2 py-1 text-[10px] font-bold uppercase text-stone-600 dark:bg-stone-800 dark:text-stone-300">{source.connected ? text.enabled : text.pending}</span></div><p className="mt-1 text-xs text-stone-500">{source.region} · {source.feedUrlEnv}</p></div>)}
              </div>
              <p className="mt-3 text-xs leading-5 text-stone-500">{text.noData}</p>
            </section>

            {draft.kind !== 'news' && (draft.title || draft.organization) && <section className="overflow-hidden rounded-2xl border-2 border-rose-900 bg-white shadow-sm dark:border-rose-800 dark:bg-stone-900">
              <div className="flex items-center justify-between border-b border-stone-200 bg-stone-50 px-4 py-3 dark:border-stone-800 dark:bg-stone-950"><img src="/images/dainik-jahan-logo.jpg" alt="দৈনিক জাহান" className="h-8 w-auto object-contain" /><span className="rounded-full bg-rose-900 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">{draft.kind === 'job' ? text.job : text.tender}</span></div>
              <div className="p-5"><div className="mb-3 flex items-center gap-3">{draft.organizationLogoUrl && draft.imageRightsConfirmed && <img src={draft.organizationLogoUrl} alt={draft.organization || 'Organization'} loading="lazy" referrerPolicy="no-referrer" className="h-12 w-12 rounded-lg border border-stone-200 object-contain p-1 dark:border-stone-700" />}<div><p className="text-sm font-bold text-stone-600 dark:text-stone-300">{draft.organization || (lang === 'bn' ? 'প্রতিষ্ঠানের নাম' : 'Organization name')}</p>{draft.hiringCount && <p className="text-xs text-stone-500">{draft.hiringCount}</p>}</div></div><p className="font-editorial text-xl font-bold leading-snug">{draft.title || (lang === 'bn' ? 'শিরোনাম এখানে দেখা যাবে' : 'Headline preview')}</p><div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-3 text-xs dark:border-stone-800"><span>{draft.location || (lang === 'bn' ? 'অঞ্চল / বাংলাদেশ' : 'Region / Bangladesh')}</span><span className="font-bold text-rose-900 dark:text-rose-300">{draft.deadline ? `${text.deadline}: ${draft.deadline}` : (lang === 'bn' ? 'শেষ তারিখ যুক্ত করুন' : 'Add a closing date')}</span></div></div>
              <div className="bg-rose-900 px-5 py-2 text-xs font-semibold text-white">{lang === 'bn' ? 'প্রি-ভিউ · মানব সম্পাদক অনুমোদনের আগে প্রকাশ নয়' : 'Preview · not publishable until an editor approves'}</div>
            </section>}

            <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="mb-4 flex items-center gap-2"><Sparkles className="text-rose-800 dark:text-rose-300" size={18} /><h2 className="font-editorial text-lg font-bold">{lang === 'bn' ? 'ঐচ্ছিক সংযোগ' : 'Optional connectors'}</h2></div>
              <div className="space-y-3">{readiness.services.map((service) => <div key={service.id} className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">{service.name}</p><p className="text-xs text-stone-500">{service.endpointEnv} · {service.keyEnv}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${service.connected ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'}`}>{service.connected ? text.enabled : text.pending}</span></div>)}</div>
              <div className="mt-4 rounded-lg bg-rose-50 p-3 text-xs leading-5 text-rose-950 dark:bg-rose-950/40 dark:text-rose-100"><FileImage size={15} className="mb-1" />AI visual policy: only job circulars and procurement/tender stories. All other news uses permitted original source media or no image.</div>
            </section>

            <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="mb-4 flex items-center gap-2"><Globe2 className="text-rose-800 dark:text-rose-300" size={18} /><h2 className="font-editorial text-lg font-bold">{lang === 'bn' ? 'সংযুক্ত সংবাদ-ফিড' : 'Connected feed previews'}</h2></div>
              {!feedData?.configured ? <p className="text-sm leading-6 text-stone-500">{lang === 'bn' ? 'কোনো লাইসেন্স-পরীক্ষিত ফিড যুক্ত নেই। ফিড সংযুক্ত না হওয়া পর্যন্ত কোনো নমুনা বা অনুমানভিত্তিক সংবাদ দেখানো হবে না।' : 'No rights-reviewed feeds are connected. No sample or invented stories are shown while connectors are pending.'}</p> : [...feedData.jobs, ...feedData.tenders, ...feedData.news].length === 0 ? <p className="text-sm leading-6 text-stone-500">{lang === 'bn' ? 'সংযুক্ত ফিডে এখন কোনো সক্রিয় চাকরি, আসন্ন দরপত্র বা সংবাদ নেই।' : 'Connected feeds currently have no eligible open jobs, upcoming tenders or partner stories.'}</p> : <div className="space-y-4">
                {[...feedData.jobs, ...feedData.tenders, ...feedData.news].slice(0, 8).map((item) => <article key={item.id} className="border-b border-stone-100 pb-3 last:border-0 dark:border-stone-800">
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-stone-500"><span>{item.kind === 'job' ? text.job : item.kind === 'tender' ? text.tender : item.focus === 'good-news' ? text.goodNews : item.focus === 'breaking' ? text.breaking : text.news}</span><span>·</span><span>{item.sourceName}</span></div>
                  {item.sourceImageUrl && <img src={item.sourceImageUrl} alt={`${item.sourceName} photo`} loading="lazy" referrerPolicy="no-referrer" className="mb-2 aspect-[16/8] w-full rounded-md object-cover" />}
                  <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-bold leading-6 hover:text-rose-800 hover:underline dark:hover:text-rose-300">{item.translatedTitleBn || item.title}<ArrowUpRight className="ml-1 inline" size={13} /></a>
                  <p className="mt-1 line-clamp-3 text-xs leading-5 text-stone-600 dark:text-stone-400">{item.translatedSummaryBn || item.summary}</p>
                  {item.kind !== 'news' && <p className="mt-1 text-xs font-semibold text-stone-600 dark:text-stone-300">{item.organization}{item.location ? ` · ${item.location}` : ''}{item.deadline ? ` · ${item.deadline}` : ''}</p>}
                  {item.kind === 'job' && item.applyUrl && <a href={item.applyUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex text-xs font-bold text-rose-800 underline underline-offset-2 dark:text-rose-300">{text.applyUrl}<ArrowUpRight className="ml-1" size={12} /></a>}
                </article>)}
                {feedData.failedSourceIds.length > 0 && <p className="text-xs text-amber-800 dark:text-amber-300">{lang === 'bn' ? 'কিছু ফিড এই মুহূর্তে পড়া যায়নি।' : 'Some configured feeds could not be reached.'}</p>}
              </div>}
              <p className="mt-3 border-t border-stone-200 pt-3 text-xs text-stone-500 dark:border-stone-800">{lang === 'bn' ? 'মূল উৎস ও হোস্ট করা ছবি অপরিবর্তিত থাকে; লাইসেন্স অনুমোদন ছাড়া ছবি দেখানো হয় না।' : 'Original source links and hosted image URLs are preserved; images are omitted without explicit reuse approval.'}</p>
            </section>

            <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="mb-4 flex items-center gap-2"><Clock3 className="text-rose-800 dark:text-rose-300" size={18} /><h2 className="font-editorial text-lg font-bold">{lang === 'bn' ? 'প্রকাশনা গেট' : 'Publication gate'}</h2></div>
              <ol className="space-y-3">{EDITORIAL_PIPELINE.map((step, index) => <li key={step.id} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-bold dark:bg-stone-800">{index + 1}</span><span className="text-sm"><span className="block font-semibold">{lang === 'bn' ? step.labelBn : step.label}</span></span></li>)}</ol>
              <p className="mt-4 border-t border-stone-200 pt-3 text-xs leading-5 text-stone-500 dark:border-stone-800">{lang === 'bn' ? 'Facebook অটো-শেয়ার বন্ধ থাকবে যতক্ষণ না Page ID, token, অনুমোদিত API এবং সম্পাদকীয় সম্মতি যুক্ত হয়।' : 'Facebook auto-sharing remains off until a Page ID, token, approved API and editorial consent are configured.'}</p>
            </section>
          </aside>
        </div>
      </div>
    </section>
  );
}
