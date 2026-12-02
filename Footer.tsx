import React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import {
  CATEGORY_TRANSLATIONS,
  INSTITUTIONAL_INFO,
  PRIMARY_NAV_CATEGORY_IDS,
  TRUST_NAV_ITEMS,
} from '../data/editorialMeta';
import type { Language, RouteView, TrustPageKey } from '../types/news';

interface FooterProps {
  lang: Language;
  onNavigate: (route: RouteView) => void;
}

export const Footer: React.FC<FooterProps> = ({ lang, onNavigate }) => {
  const year = new Date().getFullYear();

  return (
    <footer className="no-print bg-[#0D0D0D] text-neutral-200 border-t-4 border-[#991B1B]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/10">
          {/* Brand & Publisher Identity (5 cols) */}
          <div className="md:col-span-5 space-y-4">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'home' })}
              className="inline-flex items-center bg-white px-4 py-2.5 rounded-2xl shadow-sm hover:opacity-95 transition-opacity"
              aria-label="দৈনিক জাহান"
            >
              <img
                src="/images/dainik-jahan-logo.jpg"
                alt="দৈনিক জাহান (Dainik Jahan)"
                className="h-12 sm:h-14 w-auto object-contain"
              />
            </button>
            <p className="text-sm text-neutral-300 leading-relaxed">
              {lang === 'en'
                ? 'Dainik Jahan — 50 years of trusted national and regional journalism from Mymensingh to the nation. Operated by UK School of Artificial Intelligence Ltd (UK Company Reg: 17041560).'
                : 'দৈনিক জাহান — ৫০ বছরের ঐতিহ্যবাহী প্রথম শ্রেণীর জাতীয় সংবাদপত্র। পরিচালনায়: UK School of Artificial Intelligence Ltd (UK Reg: 17041560)।'}
            </p>
            <div className="space-y-1.5 text-xs sm:text-sm text-neutral-300 pt-1">
              <div>
                <span className="text-neutral-400">{lang === 'en' ? 'Founder:' : 'প্রতিষ্ঠাতা:'}</span>{' '}
                {lang === 'en' ? INSTITUTIONAL_INFO.founderEn : INSTITUTIONAL_INFO.founderBn}
              </div>
              <div>
                <span className="text-neutral-400">{lang === 'en' ? 'Publisher:' : 'প্রকাশক:'}</span>{' '}
                {lang === 'en' ? INSTITUTIONAL_INFO.publisherEn : INSTITUTIONAL_INFO.publisherBn}
              </div>
              <div>
                <span className="text-neutral-400">{lang === 'en' ? 'Editor:' : 'সম্পাদক:'}</span>{' '}
                {lang === 'en' ? INSTITUTIONAL_INFO.editorEn : INSTITUTIONAL_INFO.editorBn}
              </div>
            </div>
          </div>

          {/* News Sections (3 cols) */}
          <div className="md:col-span-3">
            <h3 className="font-editorial text-base font-bold text-white mb-4">
              {lang === 'en' ? 'News Sections' : 'সংবাদ বিভাগ'}
            </h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:text-sm text-neutral-300">
              {PRIMARY_NAV_CATEGORY_IDS.map((cid) => {
                const trans = CATEGORY_TRANSLATIONS[cid];
                if (!trans) return null;
                return (
                  <li key={cid}>
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'category', categoryId: cid })}
                      className="hover:text-rose-300 hover:underline text-left"
                    >
                      {lang === 'en' ? trans.en : trans.bn}
                    </button>
                  </li>
                );
              })}
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'archive' })}
                  className="hover:text-white hover:underline text-left font-semibold text-rose-400"
                >
                  {lang === 'en' ? 'Archive (Archive.org)' : 'আর্কাইভ (Archive.org)'}
                </button>
              </li>
            </ul>
          </div>

          {/* Trust, Governance & Contact (4 cols) */}
          <div className="md:col-span-4 space-y-5">
            <div>
              <h3 className="font-editorial text-base font-bold text-white mb-3">
                {lang === 'en' ? 'Governance & Policies' : 'নীতিমালা ও স্বচ্ছতা'}
              </h3>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:text-sm text-neutral-300">
                {TRUST_NAV_ITEMS.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'trust', pageKey: item.key as TrustPageKey })}
                      className="hover:text-rose-300 hover:underline text-left"
                    >
                      {lang === 'en' ? item.labelEn : item.labelBn}
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'sitemap' })}
                    className="hover:text-rose-300 hover:underline text-left font-semibold text-rose-400"
                  >
                    {lang === 'en' ? 'Sitemap' : 'সাইটম্যাপ'}
                  </button>
                </li>
              </ul>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-neutral-300">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'en' ? INSTITUTIONAL_INFO.officeAddressEn : INSTITUTIONAL_INFO.officeAddressBn}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-rose-400 shrink-0" />
                <a href={`mailto:${INSTITUTIONAL_INFO.email}`} className="hover:underline">
                  {INSTITUTIONAL_INFO.email}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="tabular-nums">
                  {lang === 'en' ? INSTITUTIONAL_INFO.phone : INSTITUTIONAL_INFO.phoneBn}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-400">
          <div>
            © {year} {lang === 'en' ? 'Dainik Jahan. All rights reserved.' : 'দৈনিক জাহান। সর্বস্বত্ব সংরক্ষিত।'}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'trust', pageKey: 'about' })}
              className="hover:text-white hover:underline"
            >
              {lang === 'en' ? 'About' : 'আমাদের সম্পর্কে'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'trust', pageKey: 'privacy' })}
              className="hover:text-white hover:underline"
            >
              {lang === 'en' ? 'Privacy' : 'গোপনীয়তা নীতি'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'sitemap' })}
              className="hover:text-white hover:underline"
            >
              {lang === 'en' ? 'Sitemap' : 'সাইটম্যাপ'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'editorial-desk' })}
              className="hover:text-white hover:underline"
            >
              {lang === 'en' ? 'Editorial workflow' : 'সম্পাদকীয় যাচাই ডেস্ক'}
            </button>
            <a
              href={INSTITUTIONAL_INFO.companiesHouseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white hover:underline"
            >
              UK Companies House Reg: {INSTITUTIONAL_INFO.ukCompanyReg}
            </a>
            <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="hover:text-white hover:underline">
              XML Sitemap
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
