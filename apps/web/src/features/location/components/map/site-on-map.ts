import type { NearbyPoint } from '@easyesg/contracts';

/** A site as its map is told of it (task 315), whichever screen holds it. */
export interface SiteOnMap {
  /** Its place in the list, as its card counts it. */
  readonly position: number;
  /** What its card calls it, which the larger map is titled by. */
  readonly title: string;
  /** Its address in one line, or `null` where none is given yet. */
  readonly address: string | null;
  readonly point: NearbyPoint | null;
  /** Another of the company's sites, asked as an empty map opens. */
  readonly near: () => NearbyPoint | null;
}
