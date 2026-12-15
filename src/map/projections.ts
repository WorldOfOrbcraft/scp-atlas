// Projections a reader can choose. The five Orbcraft core maps come with the map chunk; the others are fetched when
// first chosen (@dajiaohuang/orbcraft/projections/<id>, one chunk each) and registered. Names are Orbcraft's labels.
import {
  azimuthalEquidistantLabel, equalEarthLabel, equirectangularLabel, interruptedHomolosineLabel, mercatorLabel, mollweideLabel,
  naturalEarth2Label, naturalEarthLabel, orthographicLabel, robinsonLabel, winkelTripelLabel, type ProjectionLabel,
  registeredProjections, type ProjectionId,
} from '@dajiaohuang/orbcraft'

export const projectionChoices: readonly {id: ProjectionId; label: ProjectionLabel}[] = [
  {id: 'equal-earth', label: equalEarthLabel},
  {id: 'natural-earth', label: naturalEarthLabel},
  {id: 'orthographic', label: orthographicLabel},
  {id: 'mercator', label: mercatorLabel},
  {id: 'equirectangular', label: equirectangularLabel},
  {id: 'robinson', label: robinsonLabel},
  {id: 'winkel-tripel', label: winkelTripelLabel},
  {id: 'mollweide', label: mollweideLabel},
  {id: 'natural-earth-2', label: naturalEarth2Label},
  // Goode's interrupted homolosine: the oceans are cut, so the land (and the facilities on it) keeps its shape.
  {id: 'interrupted-homolosine', label: interruptedHomolosineLabel},
  {id: 'azimuthal-equidistant', label: azimuthalEquidistantLabel},
]

const lazy: Partial<Record<ProjectionId, () => Promise<{register(): void}>>> = {
  robinson: () => import('@dajiaohuang/orbcraft/projections/robinson'),
  'winkel-tripel': () => import('@dajiaohuang/orbcraft/projections/winkel-tripel'),
  mollweide: () => import('@dajiaohuang/orbcraft/projections/mollweide'),
  'natural-earth-2': () => import('@dajiaohuang/orbcraft/projections/natural-earth-2'),
  'interrupted-homolosine': () => import('@dajiaohuang/orbcraft/projections/interrupted-homolosine'),
  'azimuthal-equidistant': () => import('@dajiaohuang/orbcraft/projections/azimuthal-equidistant'),
}
const loads = new Map<ProjectionId, Promise<void>>()
export const projectionReady = (id: ProjectionId) => !lazy[id] || registeredProjections().includes(id)
export function loadProjection(id: ProjectionId): Promise<void> {
  if (projectionReady(id)) return Promise.resolve()
  let load = loads.get(id)
  if (!load) {
    load = lazy[id]!().then(module => module.register())
    load.catch(() => loads.delete(id))
    loads.set(id, load)
  }
  return load
}
export function readProjection(value: string | null): ProjectionId {
  return projectionChoices.find(choice => choice.id === value)?.id ?? 'equal-earth'
}
