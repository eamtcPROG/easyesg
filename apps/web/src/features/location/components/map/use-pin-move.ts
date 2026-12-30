'use client';

import type { NearbyPoint } from '@easyesg/contracts';
import { useState } from 'react';
import { samePoint } from '../../tools/map-view';

export interface PinMove {
  readonly place: (to: NearbyPoint) => void;
  /** Whether the pin stands where its last move on a map left it, and could go back. */
  readonly moved: boolean;
  readonly undo: () => void;
}

/**
 * The last move of a site's pin, and the way back from it (task 315; `architecture.md` §12.5.6's task-315 row (5)) — held
 * above the card's map and the larger one, so either undoes what the other did.
 *
 * **A move is remembered as where it was from and where it went, and holds only while the pin is still there**: a typed
 * coordinate or a chosen address is a newer answer, and *undo* over it would put back a place nobody was asking about.
 * **A pin put on the map for the first time leaves nothing to go back to.**
 */
export function usePinMove({
  point,
  onPlace,
}: {
  readonly point: NearbyPoint | null;
  readonly onPlace: (point: NearbyPoint) => void;
}): PinMove {
  const [last, setLast] = useState<{ readonly from: NearbyPoint; readonly to: NearbyPoint } | null>(null);
  const moved = last !== null && point !== null && samePoint(point, last.to);
  return {
    place: (to) => {
      setLast(point === null || samePoint(point, to) ? null : { from: point, to });
      onPlace(to);
    },
    moved,
    undo: () => {
      if (!moved) return;
      setLast(null);
      onPlace(last.from);
    },
  };
}
