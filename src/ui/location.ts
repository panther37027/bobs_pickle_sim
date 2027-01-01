/**
 * The locations, and links that open the simulator at one (…/gym, or ?location=gym). Pure logic, so
 * it can be tested; vite.config.ts makes a page for each link.
 */
import type { VenueId } from '../render/venues';

export const VENUE_CHOICES: readonly { value: VenueId; label: string }[] = [
  { value: 'gym', label: 'Hillside Gymnasium' },
  { value: 'tropical', label: 'Tropical resort' },
  { value: 'wailupe', label: 'Wailupe Valley' },
  { value: 'jones-farm', label: 'Intel Jones Farm' },
];

/** Every name that works in a link, and where it goes. */
export const LOCATION_LINKS: Readonly<Record<string, VenueId>> = {
  gym: 'gym',
  hillside: 'gym',
  tropical: 'tropical',
  beach: 'tropical',
  hawaii: 'tropical',
  wailupe: 'wailupe',
  'jones-farm': 'jones-farm',
  jonesfarm: 'jones-farm',
  jones: 'jones-farm',
  intel: 'jones-farm',
};

const find = (name: string | null | undefined): VenueId | null =>
  LOCATION_LINKS[(name ?? '').trim().toLowerCase()] ?? null;

/** The location a link asks for: ?location=gym, the end of the path (/gym), or #gym. */
export function locationFromUrl(url: {
  pathname: string;
  search: string;
  hash: string;
}): VenueId | null {
  const last = url.pathname
    .split('/')
    .filter((s) => s && s !== 'index.html')
    .pop();
  return (
    find(new URLSearchParams(url.search).get('location')) ??
    find(last) ??
    find(url.hash.replace(/^#\/?/, ''))
  );
}
