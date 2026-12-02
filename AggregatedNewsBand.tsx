import useSWR from 'swr';
import { ArrowUpRight, BriefcaseBusiness, Globe2, MapPinned, Sparkles } from 'lucide-react';
import type { Language } from '../types/news';

interface FeedItem {
  id: string;
  kind: 'job' | 'tender' | 'news';
  title: string;
  summary: string;
  organization: string | null;
  deadline: string | null;
  applyUrl: string | null;
  location: string | null;
  translatedTitleBn: string | null;
  translatedSummaryBn: string | null;
  sourceName: string;
  sourceUrl: string;
  sourceImageUrl: string | null;
  focus: 'breaking' | 'good-news' | 'general';
}

interface FeedData {
  jobs: FeedItem[];
  tenders: FeedItem[];
  news: FeedItem[];
  configured: boolean;
}

const fetcher = async (url: string): Promise<FeedData> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Editorial feeds unavailable');
  return response.json();
};

export function AggregatedNewsBand({ lang, onOpenDesk }: { lang: Language; onOpenDesk: () => void }) {
  const { data } = useSWR('/api/editorial/feeds', fetcher, { revalidateOnFocus: false, shouldRetryOnError: false });
  const items = data ? [...data.news.slice(0, 2), ...data.jobs.slice(0, 2), ...data.tenders.slice(0, 2)] : [];

  return (
    <section aria-labelledby="aggregated-news-title" className="border-y border-stone-200 bg-[#f7f5f0] py-8 dark:border-stone-800 dark:bg-[#111310] sm:py-10">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#991B1B] pb-3 dark:border-rose-500">
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#991B1B] dark:text-rose-300"><Globe2 size={14} /> {lang === 'en' ? 'Verified partner desk' : 'যাচাইকৃত পার্টনার ডেস্ক'}</div>
            <h2 id="aggregated-news-title" className="font-editorial text-xl font-bold text-stone-900 dark:text-white sm:text-2xl">{lang === 'en' ? 'Good news, jobs & public tenders' : 'গুড নিউজ, চাকরি ও সরকারি দরপত্র'}</h2>
          </div>
          <button type="button" onClick={onOpenDesk} className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-bold text-[#991B1B] hover:bg-rose-900/5 dark:text-rose-300">{lang === 'en' ? 'Editorial workflow' : 'সম্পাদকীয় যাচাই'}<ArrowUpRight size={14} /></button>
        </div>

        {items.length === 0 ? (
          <p className="max-w-3xl text-sm leading-6 text-stone-600 dark:text-stone-400">{data?.configured ? (lang === 'en' ? 'Connected feeds currently have no eligible open jobs, upcoming tenders or partner stories. Expired notices are intentionally excluded.' : 'সংযুক্ত ফিডে এই মুহূর্তে সক্রিয় চাকরি, আসন্ন দরপত্র বা পার্টনার সংবাদ নেই। মেয়াদোত্তীর্ণ বিজ্ঞপ্তি দেখানো হয় না।') : (lang === 'en' ? 'No licensed partner feeds are connected yet. The section stays empty rather than showing unverified sample stories; official job and tender records will appear only with future deadlines and source links.' : 'এখনো কোনো লাইসেন্স-অনুমোদিত পার্টনার ফিড সংযুক্ত হয়নি। অনুমানভিত্তিক সংবাদ না দেখিয়ে বিভাগটি খালি রাখা হয়েছে; ভবিষ্যৎ সময়সীমা ও সূত্র-লিংকসহ চাকরি এবং দরপত্র যুক্ত হলে এখানে দেখা যাবে।')}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <article key={item.id} className="overflow-hidden rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
                {item.sourceImageUrl && <img src={item.sourceImageUrl} alt={`${item.sourceName} photo`} loading="lazy" referrerPolicy="no-referrer" className="aspect-[16/8] w-full object-cover" />}
                <div className="p-4">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-stone-500"><span className="inline-flex items-center gap-1">{item.kind === 'job' ? <BriefcaseBusiness size={12} /> : item.kind === 'tender' ? <MapPinned size={12} /> : <Sparkles size={12} />}{item.kind === 'job' ? (lang === 'en' ? 'Open roles' : 'চলমান নিয়োগ') : item.kind === 'tender' ? (lang === 'en' ? 'Upcoming tender' : 'আসন্ন দরপত্র') : item.focus === 'good-news' ? (lang === 'en' ? 'Good news' : 'গুড নিউজ') : (lang === 'en' ? 'Partner report' : 'পার্টনার সংবাদ')}</span><span aria-hidden="true">·</span><span>{item.sourceName}</span></div>
                  <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-editorial text-base font-bold leading-6 text-stone-900 hover:text-[#991B1B] hover:underline dark:text-stone-100 dark:hover:text-rose-300">{item.translatedTitleBn || item.title}</a>
                  <p className="mt-2 line-clamp-3 text-sm leading-6 text-stone-600 dark:text-stone-400">{item.translatedSummaryBn || item.summary}</p>
                  {item.kind !== 'news' && <p className="mt-2 text-xs font-semibold text-stone-600 dark:text-stone-300">{item.organization}{item.location ? ` · ${item.location}` : ''}{item.deadline ? ` · ${item.deadline}` : ''}</p>}
                  {item.kind === 'job' && item.applyUrl && <a href={item.applyUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-800 underline underline-offset-2 dark:text-emerald-300">{lang === 'en' ? 'Official application' : 'অফিশিয়াল আবেদন'}<ArrowUpRight size={12} /></a>}
                </div>
              </article>
            ))}
          </div>
        )}
        <p className="mt-4 text-[11px] leading-5 text-stone-500 dark:text-stone-500">{lang === 'en' ? 'Stories remain linked to their original publisher; images appear only when reuse rights are explicitly approved. No automated publication or social sharing.' : 'প্রতিবেদন মূল প্রকাশকের লিংকসহ দেখানো হয়; ছবি কেবল পুনঃব্যবহারের অনুমতি থাকলে। স্বয়ংক্রিয় প্রকাশ বা সামাজিক মাধ্যমে শেয়ার নয়।'}</p>
      </div>
    </section>
  );
}
