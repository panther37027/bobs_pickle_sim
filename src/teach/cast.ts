/** Who's on court: the four players, and Bob at the side by the net. */
import * as THREE from 'three';
import type { GameAssets } from '../render/assets';
import { buildFigure } from '../render/figure';
import { ModelCharacter } from '../render/modelCharacter';
import { Squad } from '../render/squad';
import { vec } from '../sim/vec';
import { type Kind, modelLook } from '../ui/looks';
import type { Cast } from './film';

/** You and your partner in red and yellow; the other side in blue and green. */
export const SHIRTS = [0xd7263d, 0xf5c518, 0x1f6fd1, 0x2fa84f] as const;
const TEAMS = [0xd7263d, 0x1f6fd1] as const;
const KINDS: readonly Kind[] = ['female', 'male', 'male', 'female'];
/** Bob's spot: beside the net post, across from the side view's camera. */
export const BOB_SPOT = vec(-4.3, 0, 1.1);

/** Null without the character models: there's nobody to film. */
export function buildCast(assets: GameAssets | null): (Cast & { mesh: THREE.SkinnedMesh }) | null {
  if (!assets?.bodies) return null;
  const figure = (look: Parameters<typeof modelLook>[0]) =>
    new ModelCharacter(assets, buildFigure(assets, modelLook(look))!);
  const players = KINDS.map((kind, id) =>
    figure({ id, kind, shirt: SHIRTS[id]!, team: TEAMS[id < 2 ? 0 : 1]!, firstSkin: 1 }),
  );
  const bob = figure({
    id: 0,
    kind: 'older-man',
    shirt: 0xffffff,
    team: TEAMS[1],
    firstSkin: 1,
    bob: true,
  });
  const { mesh } = new Squad([...players, bob]);
  // Film puts the joints in place: see Film.show.
  mesh.skeleton.update = () => {};
  return { players, watching: [{ figure: bob, spot: BOB_SPOT }], mesh };
}
