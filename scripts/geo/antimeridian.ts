// Cuts polygons that cross the antimeridian into parts on either side of it, so that a country partition is a
// partition in plain longitude and latitude too (world-atlas joins Russia, Fiji and Antarctica across ±180°; the
// region topology, its checks and point picking work in the plane). A ring with a jump of more than 180° in
// longitude is unwrapped into one continuous ring; a ring that winds once around a pole (Antarctica) is closed along
// that pole. The unwrapped polygon is then clipped against the three 360°-wide windows and shifted back. Polygons
// that do not cross are returned as they are, so shared borders elsewhere keep their exact vertices.
// Orbcraft has no such step for region layers yet (reported as a library need).
import polygonClipping, {type MultiPolygon as PCMulti, type Polygon as PCPolygon} from 'polygon-clipping'
import type {MultiPolygon, Polygon, Position} from 'geojson'

function crosses(ring: readonly Position[]): boolean {
  for (let i = 1; i < ring.length; i++) if (Math.abs(ring[i][0] - ring[i - 1][0]) > 180) return true
  return false
}

function unwrap(ring: readonly Position[]): Position[] {
  const out: Position[] = [[ring[0][0], ring[0][1]]]
  let shift = 0
  for (let i = 1; i < ring.length; i++) {
    const d = ring[i][0] - ring[i - 1][0]
    if (d > 180) shift -= 360
    else if (d < -180) shift += 360
    out.push([ring[i][0] + shift, ring[i][1]])
  }
  const first = out[0], last = out[out.length - 1]
  if (Math.abs(last[0] - first[0]) > 180) {
    // Winds around a pole: close along the nearer pole.
    const pole = Math.sign(first[1] + last[1]) * 90 || -90
    out.push([last[0], pole], [first[0], pole], [first[0], first[1]])
  }
  return out
}

/**
 * A vertex on ±180° written with the sign of the other side (Antarctica's ring starts at -180 and goes on at 178.6):
 * give it the sign of its neighbours when both lie on one side. Vertices of an edge that runs along the meridian
 * keep their sign.
 */
function seam(ring: Position[]): Position[] {
  const n = ring.length
  const side = (i: number, step: number) => {
    for (let k = 1; k < n; k++) {
      const x = ring[(i + step * k + n) % n][0]
      if (Math.abs(x) !== 180) return Math.sign(x)
    }
    return 0
  }
  return ring.map((p, i) => {
    if (Math.abs(p[0]) !== 180) return p
    const before = side(i, -1), after = side(i, 1)
    return before === after && before !== 0 && Math.sign(p[0]) !== before ? [-p[0], p[1]] : p
  })
}

function splitPolygon(source: Position[][]): Position[][][] {
  if (!source.some(crosses)) return [source]
  // A polygon written for the sphere as a tiny ring round the pole with the coastline as its hole (world-atlas's
  // Antarctica): in the plane, the land is the coastline closed along the pole.
  if (source.length === 2 && source[0].every(p => Math.abs(p[1]) > 89.9)) source = [source[1]]
  const rings = source.map(seam)
  if (!rings.some(crosses)) return [rings]
  const unwrapped = rings.map(unwrap) as PCPolygon
  const parts: Position[][][] = []
  for (const offset of [-360, 0, 360]) {
    const window: PCPolygon = [[[-180 + offset, -90], [180 + offset, -90], [180 + offset, 90], [-180 + offset, 90], [-180 + offset, -90]]]
    const clipped: PCMulti = polygonClipping.intersection(unwrapped, window)
    for (const polygon of clipped) parts.push(polygon.map(ring => ring.map(([x, y]) => [x - offset, y])))
  }
  return parts
}

export function splitAtAntimeridian(geometry: Polygon | MultiPolygon): Polygon | MultiPolygon {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  if (!polygons.some(p => p.some(crosses))) return geometry
  const out = polygons.flatMap(splitPolygon)
  return out.length === 1 ? {type: 'Polygon', coordinates: out[0]} : {type: 'MultiPolygon', coordinates: out}
}
