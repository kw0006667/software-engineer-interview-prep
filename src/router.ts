export type SiteId =
  | 'intro-lit'
  | 'frontend-guide'
  | 'system-design'
  | 'book-of-dsa';

export type ShellRoute =
  | { view: 'home' }
  | { view: 'site'; siteId: SiteId };

const sitePrefix = '#/site/';

export function parseHashRoute(hash: string): ShellRoute {
  if (hash.startsWith(sitePrefix)) {
    const siteId = hash.slice(sitePrefix.length) as SiteId;
    return { view: 'site', siteId };
  }

  return { view: 'home' };
}

export function buildHomeHash(): string {
  return '#/';
}

export function buildSiteHash(siteId: SiteId): string {
  return `${sitePrefix}${siteId}`;
}
