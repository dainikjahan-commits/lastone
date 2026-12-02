import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateReadingTimeMinutes,
  cleanExcerptText,
  decodeHtmlEntities,
  extractLeadImageInfo,
  getBangabdaDateString,
  normalizeWpPost,
  sanitizeArticleHtml,
  selectHeroAndSecondary,
  stripHtmlTags,
  stripLeadingDuplicateImage,
  toBengaliDigits,
} from './newsNormalizer';
import type { NewsCategory } from '../types/news';

test('decodeHtmlEntities decodes Bengali & smart quotes cleanly', () => {
  assert.equal(
    decodeHtmlEntities('&#8220;গোয়ালকান্দির নিদর্শন&#8221; &amp; স্থাপত্য'),
    '“গোয়ালকান্দির নিদর্শন” & স্থাপত্য'
  );
  assert.equal(
    decodeHtmlEntities('https://i0.wp.com/example.jpg?resize=576%2C1024&#038;ssl=1'),
    'https://i0.wp.com/example.jpg?resize=576%2C1024&ssl=1'
  );
});

test('stripHtmlTags removes tags and normalizes whitespace', () => {
  assert.equal(stripHtmlTags('<p>ঢাকা: <strong>সংবাদ</strong> প্রকাশ</p>'), 'ঢাকা: সংবাদ প্রকাশ');
});

test('cleanExcerptText removes trailing WordPress Read more suffix', () => {
  assert.equal(cleanExcerptText('প্রতিবেদনটি প্রকাশিত হয়েছে ... Read more'), 'প্রতিবেদনটি প্রকাশিত হয়েছে…');
});

test('stripLeadingDuplicateImage removes duplicate lead figure and wp-block-image wrapper from article body', () => {
  const html = '<p>নিজস্ব প্রতিবেদক</p><div class="wp-block-image"><figure class="aligncenter"><img src="/api/media?url=https%3A%2F%2Fwww.dainikjahan.com%2Fhero-photo.jpg" /></figure></div><p>মূল সংবাদ শুরু</p>';
  assert.equal(stripLeadingDuplicateImage(html, 'hero-photo.jpg'), '<p>নিজস্ব প্রতিবেদক</p><p>মূল সংবাদ শুরু</p>');
});

test('extractLeadImageInfo falls back across embedded, jetpack, content img, and og_image', () => {
  const postWithContentImg = {
    content: {
      rendered:
        '<figure><img width="1024" height="576" src="https://i0.wp.com/www.dainikjahan.com/wp-content/uploads/2026/11/test.jpg?resize=1024%2C576&#038;ssl=1" /><figcaption>সংসদ ভবন</figcaption></figure>',
    },
  };
  const info = extractLeadImageInfo(postWithContentImg);
  assert.ok(info.imageUrl?.startsWith('/api/media?url='));
  assert.equal(info.isLandscapeImage, true);
  assert.equal(info.imageCaption, 'সংসদ ভবন');
});

test('sanitizeArticleHtml strips scripts and inline event handlers', () => {
  const dirty = '<p onclick="alert(1)">Hello</p><script>evil()</script><p>   </p>';
  const clean = sanitizeArticleHtml(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('onclick'), false);
  assert.equal(clean, '<p>Hello</p>');
});

test('selectHeroAndSecondary prioritizes hard news with landscape photos over job circulars', () => {
  const catMap = new Map<number, NewsCategory>([
    [26, { id: 26, name: 'বাংলাদেশ', nameEn: 'Bangladesh', slug: 'bangladesh', count: 10 }],
    [14, { id: 14, name: 'রাজনীতি', nameEn: 'Politics', slug: 'politics', count: 5 }],
  ]);
  const jobPost = normalizeWpPost(
    {
      id: 1,
      date: '2026-11-27T05:00:00',
      title: { rendered: 'জাতীয় সংসদ সচিবালয়ে ১৫৫ জন নিয়োগ' },
      content: { rendered: '<img width="1024" height="500" src="https://www.dainikjahan.com/job.jpg" /><p>বিস্তারিত</p>' },
      categories: [26],
    },
    catMap
  );
  const hardNews = normalizeWpPost(
    {
      id: 2,
      date: '2026-11-27T04:00:00',
      title: { rendered: 'জাতীয় অর্থনৈতিক সংস্কারে নতুন নীতিমালা ঘোষণা' },
      content: { rendered: '<img width="1200" height="675" src="https://www.dainikjahan.com/news.jpg" /><p>বিস্তারিত প্রতিবেদন</p>' },
      categories: [14],
    },
    catMap
  );

  const { heroLead, secondaryLeads } = selectHeroAndSecondary([jobPost, hardNews]);
  assert.equal(heroLead?.id, 2);
  assert.equal(secondaryLeads.length, 0);
});

test('normalizeWpPost maps structured circular metadata without inventing deadlines or links', () => {
  const categories = new Map<number, NewsCategory>([
    [26, { id: 26, name: 'বাংলাদেশ', nameEn: 'Bangladesh', slug: 'bangladesh', count: 1 }],
  ]);
  const article = normalizeWpPost({
    id: 88,
    date: '2026-11-27T05:00:00',
    title: { rendered: 'সরকারি সংস্থায় নিয়োগ বিজ্ঞপ্তি প্রকাশ' },
    content: { rendered: '<p>সম্পূর্ণ নিয়োগ বিজ্ঞপ্তির বিবরণ ও যোগ্যতার তথ্য।</p>' },
    categories: [26],
    acf: {
      job_deadline: '2026-12-20',
      job_apply_url: 'https://agency.gov.bd/apply',
      hiring_organization: 'Public Agency',
      hiring_count: 25,
    },
  }, categories);
  assert.equal(article.isRecruitmentNotice, true);
  assert.equal(article.jobDeadline, '2026-12-20');
  assert.equal(article.jobApplyUrl, 'https://agency.gov.bd/apply');
  assert.equal(article.hiringOrganization, 'Public Agency');
  assert.equal(article.hiringCount, '25');
});

test('toBengaliDigits and getBangabdaDateString format Bengali dates accurately', () => {
  assert.equal(toBengaliDigits('2026'), '২০২৬');
  const nov27 = new Date(2026, 10, 27); // Nov 27, 2026 -> অগ্রহায়ণ ১৪৩৩
  const bangabda = getBangabdaDateString(nov27);
  assert.ok(bangabda.includes('অগ্রহায়ণ'));
  assert.ok(bangabda.includes('১৪৩৩'));
});

test('calculateReadingTimeMinutes computes minimum 1 minute', () => {
  assert.equal(calculateReadingTimeMinutes('ছোট খবর'), 1);
  assert.equal(calculateReadingTimeMinutes('শব্দ '.repeat(400)), 3);
});
