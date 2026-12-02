export type EditorialKind = 'news' | 'job' | 'tender';

export interface EditorialDraft {
  kind: EditorialKind;
  title: string;
  body: string;
  sourceUrl: string;
  sourceName: string;
  applyUrl?: string;
  deadline?: string;
  organization?: string;
  hiringCount?: string;
  location?: string;
  sourceImageUrl?: string;
  organizationLogoUrl?: string;
  imageRightsConfirmed?: boolean;
  translatedFrom?: string;
  translatedTitleBn?: string;
  translatedBodyBn?: string;
  attribution?: string;
  newsFocus?: 'breaking' | 'good-news' | 'general';
  coverageRegion?: string;
  publishedAt?: string;
}

export interface EditorialAuditIssue {
  severity: 'blocker' | 'review' | 'note';
  code: string;
  message: string;
}

export interface EditorialAuditResult {
  status: 'blocked' | 'human-review';
  issues: EditorialAuditIssue[];
  imageGenerationAllowed: boolean;
  checkedAt: string;
}

export function bangladeshToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function isValidDeadlineDate(deadline: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return false;
  const [year, month, day] = deadline.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day;
}

export function isFutureDeadline(deadline: string, now = new Date()): boolean {
  return isValidDeadlineDate(deadline) && deadline > bangladeshToday(now);
}

export function filterUpcomingJobs<T extends { deadline?: string | null }>(
  items: T[],
  now = new Date()
): T[] {
  return items.filter((item) => Boolean(item.deadline && isFutureDeadline(item.deadline, now)));
}

const PRIORITY_TENDER_DISTRICTS = [
  'mymensingh', 'jamalpur', 'sherpur', 'netrokona', 'noakhali', 'feni', 'lakshmipur',
  'ময়মনসিংহ', 'ময়মনসিংহ', 'জামালপুর', 'শেরপুর', 'নেত্রকোণা', 'নেত্রকোনা', 'নোয়াখালী', 'নোয়াখালী', 'ফেনী', 'লক্ষ্মীপুর',
];

export function tenderRegionPriority(location: string): 'priority' | 'nationwide' {
  const normalized = location.normalize('NFKC').toLowerCase();
  return PRIORITY_TENDER_DISTRICTS.some((district) => normalized.includes(district))
    ? 'priority'
    : 'nationwide';
}

export function isImageGenerationAllowed(kind: EditorialKind): boolean {
  return kind === 'job' || kind === 'tender';
}

export function isHttpsUrl(value: string | undefined): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function auditEditorialDraft(
  draft: EditorialDraft,
  now = new Date()
): EditorialAuditResult {
  const issues: EditorialAuditIssue[] = [];
  const add = (severity: EditorialAuditIssue['severity'], code: string, message: string) =>
    issues.push({ severity, code, message });

  if (draft.title.trim().length < 12) {
    add('blocker', 'title-too-short', 'Provide a complete, specific headline before review.');
  }
  if (draft.body.trim().length < 80) {
    add('blocker', 'body-too-short', 'Add the report body and supporting context before review.');
  }
  if (!isHttpsUrl(draft.sourceUrl)) {
    add('blocker', 'source-required', 'A valid HTTPS primary source is required.');
  }
  if (!draft.sourceName.trim()) {
    add('blocker', 'source-name-required', 'Name the original reporting or official source.');
  }

  if (draft.kind === 'job') {
    if (!draft.organization?.trim()) {
      add('blocker', 'employer-required', 'Name the recruiting organization.');
    }
    if (!draft.deadline || !isFutureDeadline(draft.deadline, now)) {
      add('blocker', 'deadline-expired', 'Job posts require a deadline later than today in Bangladesh time.');
    }
    if (!isHttpsUrl(draft.applyUrl)) {
      add('blocker', 'official-apply-link-required', 'Add the official HTTPS application link.');
    }
  }

  if (draft.kind === 'tender') {
    if (!draft.organization?.trim()) {
      add('blocker', 'procuring-entity-required', 'Name the procuring entity or issuing authority.');
    }
    if (!draft.deadline || !isFutureDeadline(draft.deadline, now)) {
      add('blocker', 'submission-deadline-required', 'Tender notices require an upcoming submission deadline.');
    }
    if (!draft.location?.trim()) {
      add('review', 'location-review', 'Confirm the district/upazila and the Greater Mymensingh/Noakhali priority.');
    }
  }

  if (draft.kind === 'news') {
    if (!draft.attribution?.trim()) {
      add('review', 'attribution-review', 'Add clear source attribution and preserve the original publisher link.');
    }
    if (!draft.translatedFrom?.trim() || !draft.translatedBodyBn?.trim()) {
      add('review', 'translation-review', 'Record the source language and provide a Bengali translation for an editor to check.');
    }
  }

  if (draft.sourceImageUrl && !isHttpsUrl(draft.sourceImageUrl)) {
    add('blocker', 'image-url-invalid', 'Source images must use a valid HTTPS URL.');
  }
  if (draft.organizationLogoUrl && !isHttpsUrl(draft.organizationLogoUrl)) {
    add('blocker', 'organization-logo-url-invalid', 'Organization logos must use a valid HTTPS URL.');
  }
  if ((draft.sourceImageUrl || draft.organizationLogoUrl) && !draft.imageRightsConfirmed) {
    add('blocker', 'image-rights-required', 'Do not display a source image or organization logo until its reuse terms and credit are confirmed.');
  }
  if (/\b(?:TBD|TODO|lorem ipsum|[A-Z]{3,}_API_KEY)\b/i.test(`${draft.title} ${draft.body}`)) {
    add('review', 'placeholder-text', 'Remove template placeholders before editorial review.');
  }

  add('review', 'human-fact-check', 'Human editor must verify names, entities, quotations, dates, figures, and context against the cited source.');
  add('note', 'no-auto-publish', 'Automated checks are advisory; this workflow never publishes a story automatically.');
  add('note', 'image-policy', isImageGenerationAllowed(draft.kind)
    ? 'Photocard generation may be enabled for this job/tender category only after a provider is connected.'
    : 'AI-generated images are prohibited for this news category. Use only licensed, attributed source media.');

  return {
    status: issues.some((issue) => issue.severity === 'blocker') ? 'blocked' : 'human-review',
    issues,
    imageGenerationAllowed: isImageGenerationAllowed(draft.kind),
    checkedAt: now.toISOString(),
  };
}

export const EDITORIAL_PIPELINE = [
  { id: 'source', label: 'Authorized source', labelBn: 'অনুমোদিত সূত্র' },
  { id: 'translation', label: 'Bengali translation', labelBn: 'বাংলা অনুবাদ' },
  { id: 'audit', label: 'Date & entity audit', labelBn: 'তারিখ ও তথ্য যাচাই' },
  { id: 'human', label: 'Human editor review', labelBn: 'সম্পাদকের পর্যালোচনা' },
  { id: 'publish', label: 'Publish / social share', labelBn: 'প্রকাশ / সামাজিক শেয়ার' },
] as const;
