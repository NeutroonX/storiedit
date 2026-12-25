export interface Point {
  lat: number;
  lon: number;
}
/** To the right, up and towards the reader, on a globe one unit in radius. */
export type Vector = [number, number, number];

const RADIAN = Math.PI / 180;
/** The Earth's mean radius and the length of the equator, in kilometres. */
const EARTH = 6371;
export const EQUATOR = 40_075;

export const vector = ({ lat, lon }: Point): Vector => [
  Math.cos(lat * RADIAN) * Math.sin(lon * RADIAN),
  Math.sin(lat * RADIAN),
  Math.cos(lat * RADIAN) * Math.cos(lon * RADIAN),
];
export const point = ([x, y, z]: Vector): Point => ({ lat: Math.atan2(y, Math.hypot(x, z)) / RADIAN, lon: Math.atan2(x, z) / RADIAN });

/** Turns the globe so that `view` faces the reader, with north up. */
export function facing({ lat, lon }: Point): (place: Vector) => Vector {
  const [ca, sa, co, so] = [Math.cos(lat * RADIAN), Math.sin(lat * RADIAN), Math.cos(lon * RADIAN), Math.sin(lon * RADIAN)];
  return ([x, y, z]) => {
    const near = x * so + z * co;
    return [x * co - z * so, y * ca - near * sa, y * sa + near * ca];
  };
}

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const angle = (a: Vector, b: Vector) => Math.acos(Math.min(1, Math.max(-1, dot(a, b))));

/** A point along the shortest way from one place to another. */
export function between(a: Vector, b: Vector, share: number): Vector {
  const whole = angle(a, b);
  if (whole < 1e-6) return a;
  const [from, to] = [Math.sin((1 - share) * whole) / Math.sin(whole), Math.sin(share * whole) / Math.sin(whole)];
  return [a[0] * from + b[0] * to, a[1] * from + b[1] * to, a[2] * from + b[2] * to];
}

/** Length of a route in kilometres, as the crow flies. */
export const distance = (route: Point[]) =>
  route.slice(1).reduce((sum, place, i) => sum + angle(vector(route[i]), vector(place)) * EARTH, 0);

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How well a place can be seen: not when it lies at the rim, nor low on the globe, where a list covers it. */
export const clear = ([, up, near]: Vector) => smooth(0.04, 0.36, near) * smooth(-0.5, -0.28, up);

/** Seen from further north than this, the world no longer looks the way people know it. */
const FAMILIAR = 38;

/** The side of the globe that shows the most of these places, the weightier ones above all. */
export function bestView(places: (Point & { weight: number })[]): Point {
  const spots = places.map((place) => ({ at: vector(place), weight: place.weight }));
  let best = { lat: 20, lon: 0, score: -1 };
  for (let lat = -30; lat <= FAMILIAR; lat += 4) {
    for (let lon = -180; lon < 180; lon += 4) {
      const turn = facing({ lat, lon });
      // A little is given for being near the middle, which decides between views that show the same places.
      const score = spots.reduce((sum, { at, weight }) => {
        const seen = turn(at);
        return sum + weight * (clear(seen) + 0.2 * seen[2]);
      }, 0);
      if (score > best.score) best = { lat, lon, score };
    }
  }
  return { lat: best.lat, lon: best.lon };
}
