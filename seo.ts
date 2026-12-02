export interface SeoInput {
  title: string;
  description: string;
  url?: string;
  image?: string | null;
  type?: 'website' | 'article';
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

function ensureMeta(attribute: 'name' | 'property', key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
}

export function updateSeoMetadata(input: SeoInput): void {
  const url = input.url || window.location.href;
  document.title = input.title;
  ensureMeta('name', 'description', input.description);
  ensureMeta('property', 'og:title', input.title);
  ensureMeta('property', 'og:description', input.description);
  ensureMeta('property', 'og:url', url);
  ensureMeta('property', 'og:type', input.type || 'website');
  ensureMeta('name', 'robots', 'index, follow');
  ensureMeta('name', 'twitter:title', input.title);
  ensureMeta('name', 'twitter:description', input.description);
  if (input.image) {
    ensureMeta('property', 'og:image', input.image);
    ensureMeta('name', 'twitter:card', 'summary_large_image');
  }

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = url;

  const id = 'dainik-jahan-dynamic-jsonld';
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (input.jsonLd) {
    if (!script) {
      script = document.createElement('script');
      script.id = id;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(input.jsonLd);
  } else {
    script?.remove();
  }
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; url: string }>): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildJobPostingJsonLd(input: {
  title: string;
  organization: string;
  datePosted: string;
  validThrough: string;
  applyUrl: string;
  description: string;
  location?: string;
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: input.title,
    description: input.description,
    datePosted: input.datePosted,
    validThrough: `${input.validThrough}T23:59:59+06:00`,
    hiringOrganization: { '@type': 'Organization', name: input.organization },
    employmentType: 'OTHER',
    directApply: true,
    applicationContact: { '@type': 'ContactPoint', url: input.applyUrl },
    ...(input.location
      ? { jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: input.location, addressCountry: 'BD' } } }
      : {}),
  };
}
