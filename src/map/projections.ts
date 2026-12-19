// Projections a reader can choose, from Orbcraft's projection catalogue (./projections/catalog): each choice carries
// its id, its name in English and Chinese, its group and its loader; the five core maps come with the map chunk, the
// others are fetched when first chosen (one chunk each) and registered.
import {
  azimuthalEquidistantChoice, equalEarthChoice, equirectangularChoice, interruptedHomolosineChoice, mercatorChoice, mollweideChoice,
  naturalEarth2Choice, naturalEarthChoice, orthographicChoice, projectionReady, readProjectionChoice, loadProjectionChoice,
  robinsonChoice, winkelTripelChoice, type ProjectionChoice,
} from '@dajiaohuang/orbcraft/projections/catalog'
import type {ProjectionId} from '@dajiaohuang/orbcraft'

export {projectionReady}
export const projectionChoices: readonly ProjectionChoice[] = [
  equalEarthChoice, naturalEarthChoice, orthographicChoice, mercatorChoice, equirectangularChoice, robinsonChoice, winkelTripelChoice,
  mollweideChoice, naturalEarth2Choice,
  // Goode's interrupted homolosine: the oceans are cut, so the land (and the facilities on it) keeps its shape.
  interruptedHomolosineChoice,
  azimuthalEquidistantChoice,
]
export function loadProjection(id: ProjectionId): Promise<void> {
  return loadProjectionChoice(projectionChoices, id)
}
export function readProjection(value: string | null): ProjectionId {
  return readProjectionChoice(projectionChoices, value, 'equal-earth').id
}
