// Projections a reader can choose, from Orbcraft's projection catalogue (./projections/catalog): each choice carries
// its id, its name in English and Chinese, its group and its loader; the five core maps come with the map chunk, the
// others are fetched when first chosen (one chunk each) and registered.
import {
  azimuthalEquidistantChoice, equalEarthChoice, equirectangularChoice, interruptedHomolosineChoice, mercatorChoice, mollweideChoice,
  naturalEarth2Choice, naturalEarthChoice, orthographicChoice, projectionReady, robinsonChoice, winkelTripelChoice, type ProjectionChoice,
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
  return projectionChoices.find(choice => choice.id === id)?.load() ?? Promise.resolve()
}
export function readProjection(value: string | null): ProjectionId {
  return projectionChoices.find(choice => choice.id === value)?.id ?? 'equal-earth'
}
