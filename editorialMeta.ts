import { TrustPageKey } from '../types/news';

export const CATEGORY_TRANSLATIONS: Record<number, { bn: string; en: string }> = {
  12: { bn: 'সর্বশেষ', en: 'Latest' },
  26: { bn: 'বাংলাদেশ', en: 'Bangladesh' },
  13: { bn: 'জাতীয়', en: 'National' },
  14: { bn: 'রাজনীতি', en: 'Politics' },
  15: { bn: 'অর্থনীতি', en: 'Economy & Business' },
  16: { bn: 'আন্তর্জাতিক', en: 'International' },
  108: { bn: 'ময়মনসিংহ', en: 'Mymensingh' },
  19: { bn: 'প্রযুক্তি', en: 'Technology' },
  20: { bn: 'শিক্ষা', en: 'Education' },
  18: { bn: 'খেলাধুলা', en: 'Sports' },
  17: { bn: 'বিনোদন', en: 'Entertainment' },
  21: { bn: 'স্বাস্থ্য', en: 'Health' },
  130: { bn: 'মতামত', en: 'Opinion' },
  121: { bn: 'উপ-সম্পাদকীয়', en: 'Editorial' },
  187: { bn: 'বিশেষ প্রতিবেদন', en: 'Special Reports' },
  202: { bn: 'কৃষি ও উদ্যোক্তা', en: 'Agriculture' },
  190: { bn: 'নাগরিক সুবিধা', en: 'Civic Services' },
  125: { bn: 'সাহিত্য', en: 'Literature' },
  113: { bn: 'ধর্ম ও জীবন', en: 'Faith & Life' },
  85: { bn: 'জীবন কাহিনী', en: 'Life Stories' },
  242: { bn: 'প্রবাস', en: 'Diaspora' },
  127: { bn: 'প্রেস বিজ্ঞপ্তি', en: 'Press Release' },
  203: { bn: 'স্বাস্থ্যসেবা', en: 'Healthcare' },
  204: { bn: 'সরকারি আবেদন ও অনলাইন সেবা', en: 'Public e-Services' },
};

export const PRIMARY_NAV_CATEGORY_IDS = [12, 26, 13, 14, 15, 16, 108, 19, 20, 18, 17, 21, 130, 187];

export const MORE_NAV_CATEGORY_IDS = [121, 202, 190, 125, 113, 85, 242];

export const INSTITUTIONAL_INFO = {
  publicationNameBn: 'দৈনিক জাহান',
  publicationNameEn: 'Dainik Jahan',
  taglineBn: 'প্রথম শ্রেণীর জাতীয় সংবাদপত্র · ৫০ বছরের ঐতিহ্যবাহী সংবাদপত্র',
  taglineEn: 'First-Class National Daily · 50 Years of Trusted Journalism',
  founderBn: 'হাবিবুর রহমান শেখ',
  founderEn: 'Habibur Rahman Sheikh',
  publisherBn: 'শেখ মেহেদী হাসান নাদিম',
  publisherEn: 'Sheikh Mehedi Hasan Nadim',
  editorBn: 'সৈয়দা তাহরিবা হোসাইন',
  editorEn: 'Syeda Tahriba Hossain',
  operatorEn: 'UK School of Artificial Intelligence Ltd',
  ukCompanyReg: '17041560',
  companiesHouseUrl: 'https://find-and-update.company-information.service.gov.uk/company/17041560',
  sicCodes: [
    { code: '58130', labelBn: 'সংবাদপত্র প্রকাশনা', labelEn: 'Publishing of newspapers' },
    { code: '63120', labelBn: 'ওয়েব পোর্টাল পরিচালনা', labelEn: 'Web portals' },
    { code: '80300', labelBn: 'অনুসন্ধানী কার্যক্রম', labelEn: 'Investigation activities' },
    { code: '85600', labelBn: 'শিক্ষা সহায়তা সেবা', labelEn: 'Educational support services' },
  ],
  officeAddressBn: 'জাহান গ্রুপ অব প্রিন্টিং এন্ড পাবলিকেশনস লিমিটেড, প্লট নং-১০, বিসিক শিল্প নগরী, মাসকান্দা, সদর, ময়মনসিংহ',
  officeAddressEn: 'Jahan Group of Printing & Publications Ltd., Plot No. 10, BSCIC Industrial Estate, Maskanda, Sadar, Mymensingh, Bangladesh',
  email: 'dainikjahan@gmail.com',
  phone: '+880 1711-822220',
  phoneBn: '০১৭১১৮২২২২০',
  websiteUrl: 'https://www.dainikjahan.com',
};

export interface TrustNavItem {
  key: TrustPageKey;
  wpSlug?: string;
  labelBn: string;
  labelEn: string;
}

export const TRUST_NAV_ITEMS: TrustNavItem[] = [
  { key: 'about', wpSlug: 'about-dainik-jahan', labelBn: 'আমাদের সম্পর্কে', labelEn: 'About Us' },
  { key: 'editorial-team', wpSlug: 'editorial-team', labelBn: 'সম্পাদকীয় টিম', labelEn: 'Editorial Team' },
  { key: 'editorial-policy', wpSlug: 'editorial-policy', labelBn: 'সম্পাদকীয় নীতি', labelEn: 'Editorial Standards' },
  { key: 'fact-checking', wpSlug: 'fact-checking-policy', labelBn: 'ফ্যাক্ট-চেকিং নীতি', labelEn: 'Fact-Checking' },
  { key: 'corrections', wpSlug: 'corrections-policy', labelBn: 'সংশোধন নীতি', labelEn: 'Corrections Policy' },
  { key: 'ai-policy', wpSlug: 'ai-journalism-policy', labelBn: 'AI ও সাংবাদিকতা নীতি', labelEn: 'AI & Journalism' },
  { key: 'right-of-reply', wpSlug: 'right-of-reply', labelBn: 'জবাবের অধিকার', labelEn: 'Right of Reply' },
  { key: 'privacy', labelBn: 'গোপনীয়তা নীতি', labelEn: 'Privacy Policy' },
  { key: 'terms', wpSlug: 'terms-legal', labelBn: 'শর্তাবলি ও আইনগত তথ্য', labelEn: 'Terms & Legal' },
  { key: 'contact', wpSlug: '%e0%a6%85%e0%a6%ab%e0%a6%bf%e0%a6%b8', labelBn: 'যোগাযোগ ও সংবাদ প্রেরণ', labelEn: 'Contact & Submissions' },
];
