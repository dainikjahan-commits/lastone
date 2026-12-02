import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildArchiveDetailsUrl,
  buildArchiveItemIdentifier,
  buildDailyEditionBundle,
  buildWaybackSnapshotUrl,
  formatWaybackTimestamp,
  isAllowedDainikJahanUrl,
  isAuthorizedCronRequest,
  parseCdxRows,
} from './archiveClient';
import type { NewsArticle } from '../types/news';

test('buildArchiveItemIdentifier generates valid Internet Archive identifier', () => {
  assert.equal(buildArchiveItemIdentifier('2026-11-27'), 'dainikjahan-edition-2026-11-27');
  assert.equal(buildArchiveItemIdentifier('2026-11-27T04:00:00Z'), 'dainikjahan-edition-2026-11-27');
});

test('buildWaybackSnapshotUrl and buildArchiveDetailsUrl produce valid Archive.org links', () => {
  assert.equal(
    buildWaybackSnapshotUrl('20261127034500', 'https://www.dainikjahan.com/'),
    'https://web.archive.org/web/20261127034500/https://www.dainikjahan.com/'
  );
  assert.equal(
    buildArchiveDetailsUrl('dainikjahan-edition-2026-11-27'),
    'https://archive.org/details/dainikjahan-edition-2026-11-27'
  );
});

test('formatWaybackTimestamp formats 14-digit Wayback timestamp cleanly', () => {
  assert.equal(formatWaybackTimestamp('20261127034512'), '2026-11-27 03:45 UTC');
});

test('parseCdxRows extracts typed WaybackCapture records', () => {
  const sampleRows = [
    ['urlkey', 'timestamp', 'original', 'mimetype', 'statuscode', 'digest', 'length'],
    ['com,dainikjahan)/', '20261127034512', 'https://www.dainikjahan.com/', 'text/html', '200', 'ABC', '12345'],
  ];
  const parsed = parseCdxRows(sampleRows);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].timestamp, '20261127034512');
  assert.equal(
    parsed[0].archiveUrl,
    'https://web.archive.org/web/20261127034512/https://www.dainikjahan.com/'
  );
});

test('isAllowedDainikJahanUrl restricts URLs strictly to dainikjahan.com domains', () => {
  assert.equal(isAllowedDainikJahanUrl('https://www.dainikjahan.com/epaper/'), true);
  assert.equal(isAllowedDainikJahanUrl('https://dainikjahan.com/latest/'), true);
  assert.equal(isAllowedDainikJahanUrl('https://evil.example.com/'), false);
  assert.equal(isAllowedDainikJahanUrl('http://127.0.0.1:3000/'), false);
});

test('buildDailyEditionBundle prepares valid IAS3 metadata headers and JSON payload', () => {
  const sampleArticle: NewsArticle = {
    id: 101,
    slug: 'test-news',
    link: 'https://www.dainikjahan.com/test-news/',
    title: 'শিরোনাম পরীক্ষা',
    excerpt: 'সংক্ষিপ্তসার',
    contentHtml: '<p>বিস্তারিত</p>',
    plainText: 'বিস্তারিত',
    date: '2026-11-27T01:00:00',
    modified: '2026-11-27T01:00:00',
    imageUrl: null,
    imageCaption: '',
    isLandscapeImage: true,
    categoryIds: [26],
    primaryCategoryId: 26,
    primaryCategoryName: 'বাংলাদেশ',
    primaryCategoryNameEn: 'Bangladesh',
    authorId: 1,
    authorName: 'দৈনিক জাহান',
    authorAvatar: '/images/dainik-jahan-logo.jpg',
    readingTimeMinutes: 1,
    isOpinionOrAnalysis: false,
    isInvestigativeOrSpecial: false,
    isRecruitmentNotice: false,
  };
  const bundle = buildDailyEditionBundle([sampleArticle], '2026-11-27');
  assert.equal(bundle.identifier, 'dainikjahan-edition-2026-11-27');
  assert.equal(bundle.filename, 'dainikjahan-2026-11-27.json');
  assert.equal(bundle.metadataHeaders['x-archive-meta-language'], 'ben');
  assert.ok(bundle.jsonPayload.includes('শিরোনাম পরীক্ষা'));
});

test('isAuthorizedCronRequest enforces strict Bearer secret matching', () => {
  assert.equal(isAuthorizedCronRequest('Bearer my-secret-123', 'my-secret-123'), true);
  assert.equal(isAuthorizedCronRequest('Bearer wrong', 'my-secret-123'), false);
  assert.equal(isAuthorizedCronRequest(undefined, 'my-secret-123'), false);
  assert.equal(isAuthorizedCronRequest('Bearer anything', ''), false);
});

