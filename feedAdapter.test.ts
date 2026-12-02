import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchLicensedJsonFeed, normalizeJsonFeedItem, type LicensedJsonFeedSource } from './feedAdapter.js';

const source: LicensedJsonFeedSource = {
  id: 'partner',
  name: 'Licensed partner',
  feedUrl: 'https://partner.example/feed.json',
  region: 'Asia',
  rightsApproved: true,
  imageReuseApproved: true,
};

test('normalization preserves the original source URL and only allows explicitly licensed images', () => {
  const item = normalizeJsonFeedItem({
    id: 'a1',
    kind: 'news',
    title: 'Source report',
    url: 'https://partner.example/a1',
    summary: 'Source summary',
    image: 'https://cdn.partner.example/a1.jpg',
    imageReuseApproved: true,
    imageAttribution: 'Partner photo desk',
    focus: 'good-news',
  }, source, 0);
  assert.equal(item?.sourceUrl, 'https://partner.example/a1');
  assert.equal(item?.sourceImageUrl, 'https://cdn.partner.example/a1.jpg');
  assert.equal(item?.originalHostingPreserved, true);
  assert.equal(item?.autoPublish, false);
  assert.equal(item?.focus, 'good-news');

  const unlicensed = normalizeJsonFeedItem({
    title: 'No image rights',
    url: 'https://partner.example/a2',
    image: 'https://cdn.partner.example/a2.jpg',
  }, source, 1);
  assert.equal(unlicensed?.sourceImageUrl, null);
});

test('job feed items retain application details and future deadline for server filtering', () => {
  const item = normalizeJsonFeedItem({
    id: 'job-5',
    kind: 'job',
    title: 'Government agency recruitment notice',
    url: 'https://agency.gov.bd/circular',
    deadline: '2026-12-20',
    applyUrl: 'https://agency.gov.bd/apply',
    organization: 'Public Agency',
    hiringCount: '25 posts',
  }, source, 0);
  assert.equal(item?.kind, 'job');
  assert.equal(item?.applyUrl, 'https://agency.gov.bd/apply');
  assert.equal(item?.deadline, '2026-12-20');
});

test('normalization refuses insecure article links and feeds without approved terms', async () => {
  assert.equal(normalizeJsonFeedItem({ title: 'Unsafe', url: 'http://partner.example/story' }, source, 0), null);
  await assert.rejects(() => fetchLicensedJsonFeed({ ...source, feedUrl: 'https://127.0.0.1/private' }));
  assert.deepEqual(await fetchLicensedJsonFeed({ ...source, rightsApproved: false }, fetch), []);
});

test('JSON feed adapter fetches only an approved HTTPS feed and maps stories', async () => {
  const fakeFetch: typeof fetch = async (input, init) => {
    assert.equal(String(input), source.feedUrl);
    assert.ok(init?.signal);
    return new Response(JSON.stringify({ items: [{ title: 'Feed story', url: 'https://partner.example/story' }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/feed+json' },
    });
  };
  const stories = await fetchLicensedJsonFeed(source, fakeFetch);
  assert.equal(stories.length, 1);
  assert.equal(stories[0]?.sourceName, source.name);
  assert.equal(stories[0]?.autoPublish, false);
});
