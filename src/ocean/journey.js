/** Where each caption appears. g = gearing up, t = the dive, u = the ascent; each runs 0..1. */
const GEAR = [
  [0.13, 0.2, 'Gear up', 'Wetsuit, cylinder, mask, regulator, fins'],
  [0.2, 0.49, 'Wetsuit', 'Up over the legs, then the sleeves'],
  [0.49, 0.7, 'Cylinder and harness', 'Onto the back, buckles closed'],
  [0.7, 0.825, 'Mask', 'Seated and sealed'],
  [0.825, 0.865, 'Regulator', 'First breath of tank air'],
  [0.865, 0.97, 'Fins', 'Carried down to the water'],
];
const DIVE = [
  [0.035, 0.21, 'The beach', 'Down the sand and into the lagoon'],
  [0.29, 0.47, 'Shallow lagoon', 'Seagrass, snapper, a passing stingray'],
  [0.5, 0.71, 'Coral reef', 'Turtle, clownfish in anemones, tangs, moorish idols'],
  [0.72, 0.8, 'The drop-off', 'Kelp at the edge of the reef wall'],
  [0.81, 0.92, 'Deep blue', 'Manta rays, sharks, a humpback and her calf'],
  [0.925, 1.01, 'Twilight zone', 'Glowing jellyfish and research submersibles'],
];
const RISE = [
  [0.08, 0.5, 'Going up', 'Back towards the light'],
  [0.62, 0.86, 'Sunset', 'Home to the beach'],
];

export const GEAR_SHARE = 0.27;
/** dive position (0..1) to scene position */
export const dive = (t) => GEAR_SHARE + (1 - GEAR_SHARE) * t;
/** ascent position (0..1) to scene position */
export const rise = (u) => 1 + u;

export function captionAt(g, t, u) {
  const [list, x] = u > 0.02 ? [RISE, u] : g < 1 ? [GEAR, g] : [DIVE, t];
  const hit = list.find((c) => x >= c[0] && x < c[1]);
  return hit ? { title: hit[2], text: hit[3] } : null;
}
