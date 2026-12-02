export type EditorialSourceGroup = 'jobs' | 'tenders' | 'news';

export interface EditorialSourceSlot {
  id: string;
  group: EditorialSourceGroup;
  label: string;
  region: string;
  feedUrlEnv: string;
  enabledByDefault: false;
  attributionRequired: true;
}

export const EDITORIAL_SOURCE_SLOTS: EditorialSourceSlot[] = [
  {
    id: 'jobs-official',
    group: 'jobs',
    label: 'Official government and employer feeds',
    region: 'Bangladesh',
    feedUrlEnv: 'JOB_SOURCE_FEEDS_JSON',
    enabledByDefault: false,
    attributionRequired: true,
  },
  {
    id: 'tenders-local',
    group: 'tenders',
    label: 'Official procurement notices',
    region: 'Greater Mymensingh and Greater Noakhali first; then Bangladesh',
    feedUrlEnv: 'TENDER_SOURCE_FEEDS_JSON',
    enabledByDefault: false,
    attributionRequired: true,
  },
  {
    id: 'news-partners',
    group: 'news',
    label: 'Licensed wire, partner and public-interest feeds',
    region: 'Bangladesh, Asia and diaspora',
    feedUrlEnv: 'NEWS_SOURCE_FEEDS_JSON',
    enabledByDefault: false,
    attributionRequired: true,
  },
];

export const EXTERNAL_SERVICE_SLOTS = [
  { id: 'translation', name: 'Bengali translation', endpointEnv: 'TRANSLATION_API_ENDPOINT', keyEnv: 'TRANSLATION_API_KEY' },
  { id: 'ai-review', name: 'AI review provider', endpointEnv: 'AI_REVIEW_ENDPOINT', keyEnv: 'AI_REVIEW_API_KEY' },
  { id: 'photocard', name: 'Job/tender photocard generator', endpointEnv: 'PHOTOCARD_API_ENDPOINT', keyEnv: 'PHOTOCARD_API_KEY' },
  { id: 'facebook', name: 'Facebook Page publishing', endpointEnv: 'FACEBOOK_GRAPH_API_VERSION', keyEnv: 'FACEBOOK_PAGE_ACCESS_TOKEN' },
] as const;
