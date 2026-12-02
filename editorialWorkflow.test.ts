import assert from 'node:assert/strict';
import test from 'node:test';
import {
  auditEditorialDraft,
  filterUpcomingJobs,
  isFutureDeadline,
  isImageGenerationAllowed,
  isHttpsUrl,
  tenderRegionPriority,
  type EditorialDraft,
} from './editorialWorkflow.js';

const fixedNow = new Date('2026-11-27T12:00:00.000Z');

const baseDraft: EditorialDraft = {
  kind: 'job',
  title: 'Public recruitment circular with clear post details',
  body: 'This is a detailed recruitment notice with the issuing authority, requirements, and application instructions for interested candidates.',
  sourceUrl: 'https://official.example.gov.bd/circular',
  sourceName: 'Official recruiting authority',
  organization: 'Public Service Authority',
  deadline: '2026-12-18',
  applyUrl: 'https://official.example.gov.bd/apply',
};

test('future deadline uses Bangladesh calendar day and excludes today/expired dates', () => {
  assert.equal(isFutureDeadline('2026-12-18', fixedNow), true);
  assert.equal(isFutureDeadline('2026-11-27', fixedNow), false);
  assert.equal(isFutureDeadline('2026-11-26', fixedNow), false);
  assert.equal(isFutureDeadline('not-a-date', fixedNow), false);
  assert.equal(isFutureDeadline('2026-13-01', fixedNow), false);
});

test('job listing filter removes expired or missing deadlines', () => {
  const jobs = [
    { id: 1, deadline: '2026-12-18' },
    { id: 2, deadline: '2026-11-27' },
    { id: 3 },
  ];
  assert.deepEqual(filterUpcomingJobs(jobs, fixedNow).map((item) => item.id), [1]);
});

test('provider and source URLs reject insecure protocols and embedded credentials', () => {
  assert.equal(isHttpsUrl('https://news.example.org/story'), true);
  assert.equal(isHttpsUrl('http://news.example.org/story'), false);
  assert.equal(isHttpsUrl('https://user:pass@news.example.org/story'), false);
});

test('AI image generation is allowed only for jobs and tenders', () => {
  assert.equal(isImageGenerationAllowed('job'), true);
  assert.equal(isImageGenerationAllowed('tender'), true);
  assert.equal(isImageGenerationAllowed('news'), false);
});

test('tender coverage prioritizes Greater Mymensingh and Greater Noakhali', () => {
  assert.equal(tenderRegionPriority('Mymensingh Sadar'), 'priority');
  assert.equal(tenderRegionPriority('নোয়াখালী'), 'priority');
  assert.equal(tenderRegionPriority('Noakhali'), 'priority');
  assert.equal(tenderRegionPriority('Sherpur'), 'priority');
  assert.equal(tenderRegionPriority('Lakshmipur'), 'priority');
  assert.equal(tenderRegionPriority('Sylhet'), 'nationwide');
});

test('expired jobs are blocked and never marked ready for review', () => {
  const result = auditEditorialDraft({ ...baseDraft, deadline: '2026-11-27' }, fixedNow);
  assert.equal(result.status, 'blocked');
  assert.equal(result.issues.some((issue) => issue.code === 'deadline-expired'), true);
});

test('unlicensed or insecure source imagery is blocked before review', () => {
  const result = auditEditorialDraft({ ...baseDraft, sourceImageUrl: 'http://images.example.org/photo.jpg' }, fixedNow);
  assert.equal(result.status, 'blocked');
  assert.equal(result.issues.some((issue) => issue.code === 'image-url-invalid'), true);
});

test('regular news rejects AI-generated image permission and requires editorial attribution review', () => {
  const result = auditEditorialDraft({
    kind: 'news',
    title: 'A carefully sourced report about a public-interest development',
    body: 'This public-interest report includes enough context and source detail to prepare it for the newsroom review. Editors should verify each claim before publication.',
    sourceUrl: 'https://publisher.example/story',
    sourceName: 'Partner publisher',
    translatedFrom: 'English',
    attribution: 'Source link and credit included',
  }, fixedNow);
  assert.equal(result.status, 'human-review');
  assert.equal(result.imageGenerationAllowed, false);
  assert.equal(result.issues.some((issue) => issue.code === 'human-fact-check'), true);
});
