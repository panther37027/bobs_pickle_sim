import { describe, expect, it } from 'vitest';
import { HAWAIIAN_BIRDS, OREGON_BIRDS } from '../../src/audio/birds';
import { VENUES } from '../../src/render/venues';
import { LOCATION_LINKS, VENUE_CHOICES, locationFromUrl } from '../../src/ui/location';

const at = (href: string) => locationFromUrl(new URL(href, 'https://example.com'));

describe('locations', () => {
  it('LOC-01 a link opens the simulator at its location: /gym, ?location=gym or #gym', () => {
    expect(at('/bobs_pickle_sim/gym')).toBe('gym');
    expect(at('/bobs_pickle_sim/gym/')).toBe('gym');
    expect(at('/gym/index.html')).toBe('gym');
    expect(at('/Wailupe')).toBe('wailupe');
    expect(at('/bobs_pickle_sim/?location=jones-farm')).toBe('jones-farm');
    expect(at('/bobs_pickle_sim/#hawaii')).toBe('tropical');
    expect(at('/gym?location=wailupe')).toBe('wailupe'); // the query wins
    for (const plain of ['/', '/bobs_pickle_sim/', '/bobs_pickle_sim/index.html', '/nowhere'])
      expect(at(plain), plain).toBeNull();
    // Every location has at least its own name as a link, and every link goes somewhere real.
    for (const v of Object.keys(VENUES)) expect(LOCATION_LINKS[v]).toBe(v);
    for (const v of Object.values(LOCATION_LINKS)) expect(Object.keys(VENUES)).toContain(v);
  });

  it('LOC-02 every location is in the list to choose from, and a situation’s link isn’t one', () => {
    expect(VENUE_CHOICES.map((v) => v.value).sort()).toEqual(Object.keys(VENUES).sort());
    expect(at('/bobs_pickle_sim/#third-shot/drop')).toBeNull();
  });

  it('SND-01 the Hawaiian and Oregon birds have playable calls, each with its own shape', () => {
    expect(HAWAIIAN_BIRDS.map((b) => b.name)).toEqual([
      'Oʻahu ʻelepaio',
      'ʻApapane',
      'Oʻahu ʻamakihi',
      'Kōlea',
    ]);
    expect(OREGON_BIRDS.map((b) => b.name)).toEqual([
      'Western meadowlark',
      'American robin',
      'Black-capped chickadee',
      'Song sparrow',
    ]);
    let r = 0.1;
    const rand = () => (r = (r * 7.13 + 0.37) % 1);
    for (const bird of [...HAWAIIAN_BIRDS, ...OREGON_BIRDS])
      for (let i = 0; i < 20; i++) {
        const notes = bird.call(rand);
        expect(notes.length).toBeGreaterThan(1);
        let end = 0;
        for (const n of notes) {
          expect(n.at).toBeGreaterThanOrEqual(0);
          expect(n.length).toBeGreaterThan(0.02);
          expect(n.loud > 0 && n.loud <= 1).toBe(true);
          for (const p of n.pitch) expect(p > 1500 && p < 6000).toBe(true);
          end = Math.max(end, n.at + n.length);
        }
        expect(end).toBeLessThan(4);
      }
  });
});
