import type { Map as MapLibreMap } from 'maplibre-gl';
import type { Box } from '../../../tools/pin-move';

/** The box a map is drawn in, as the pin's arithmetic takes one. */
export function boxOf(map: MapLibreMap): Box {
  const { clientWidth, clientHeight } = map.getContainer();
  return { width: clientWidth, height: clientHeight };
}
