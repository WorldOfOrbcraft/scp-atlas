import { createDrawMarker } from '@dajiaohuang/orbcraft/view'
// Home page: the real Earth (measured: Natural Earth countries) with the fiction on top (facilities, anomalies and
// events placed where the SCP Wiki pages put them). The two are drawn and listed apart: a legend keeps them in two
// groups, and the side panel says which kind of thing a pick is.
import {useEffect, useMemo, useRef, useState} from 'react'
import type {GeoProjection} from 'd3-geo'
import {geoGraticule10} from 'd3-geo'
import {fitZoom, matchZoom, type ProjectionId} from '@dajiaohuang/orbcraft'
import {decodeRecords, decodeRegionTopology, EARTH_RADIUS_M, type DetailLevels, type RegionTopology} from '@dajiaohuang/orbcraft/content'
import {placementRadiusM} from '@dajiaohuang/orbcraft/content/model'
import {geodesicCircle} from '@dajiaohuang/orbcraft/geodesy'
import {createRegionPainter, featurePaths, groupMapPoints, pickMapPoint, pointInView, projectMapPoints, drawPointBubbles, type RegionPainter} from '@dajiaohuang/orbcraft/overlays'
import {mountMapView, prepareMapCanvas, type MapViewFrame} from '@dajiaohuang/orbcraft/view'
import countriesUrl from '../generated/countries.bin?url'
import markersUrl from '../generated/markers.bin?url'
import {binary} from '../data/load'
import {t, type Language} from '../i18n'
import {navigate} from '../router'
import {world} from '../data/world'
import {loadProjection, projectionChoices, projectionReady, readProjection} from '../map/projections'

export interface Marker {id: string; ref: string; kind: 'facility' | 'anomaly' | 'goi' | 'tale' | 'event'; en: string; zh: string; precision: string; country: string | null; geometry: {type: 'Point'; coordinates: [number, number]}}
type Kind = Marker['kind']
const KIND_STYLE: Record<Kind, {fill: string; stroke: string; label: {en: string; zh: string}}> = {
  facility: {fill: '#8fb8de', stroke: '#e8f1fa', label: {en: 'Foundation facilities', zh: '基金会设施'}},
  anomaly: {fill: '#e2725b', stroke: '#fde3dc', label: {en: 'Anomalies (SCP objects)', zh: '异常（SCP 项目）'}},
  goi: {fill: '#b49ad8', stroke: '#efe7fa', label: {en: 'Groups of Interest', zh: '相关组织'}},
  tale: {fill: '#9fc7a2', stroke: '#e6f4e7', label: {en: 'Tales', zh: '故事'}},
  event: {fill: '#e3b64f', stroke: '#fbf0d2', label: {en: 'Incidents', zh: '事件'}},
}
const KINDS = Object.keys(KIND_STYLE) as Kind[]
// A point placed only to a county, region, country or sea is drawn with a disc of that precision's typical radius
// (orbcraft's placementRadiusM: 40, 200 or 500 km). The radius is illustrative, not a stated extent; the legend says so.
const DISC_FROM_M = 40_000
const discOf = (m: Marker) => {
  const radius = placementRadiusM({precision: m.precision}, world.registry)
  return radius !== undefined && radius >= DISC_FROM_M ? geodesicCircle(m.geometry.coordinates, radius, EARTH_RADIUS_M, {steps: 48}) : null
}
const COLORS = {ocean: '#16222c', sphere: '#1b2a36', land: '#3a4048', landHeld: '#4b5560', border: '#5f6872', subregion: '#8a97a3', graticule: 'rgba(200,215,230,0.10)', selected: '#ffd166'}

interface MapData {topology: RegionTopology; detail?: DetailLevels; markers: Marker[]}
let dataLoad: Promise<MapData> | null = null
function loadMapData(): Promise<MapData> {
  return dataLoad ??= Promise.all([binary(countriesUrl), binary(markersUrl)]).then(([countries, markers]) => {
    const decoded = decodeRegionTopology(countries)
    return {topology: decoded.topology, detail: decoded.detail, markers: decodeRecords<Marker>(markers)}
  })
}

type Selection = {type: 'marker'; markers: Marker[]} | {type: 'country'; id: string; name: {en: string; zh: string}} | null

export default function MapPage({language}: {language: Language}) {
  const host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null)
  const [data, setData] = useState<MapData>()
  const [error, setError] = useState<string>()
  const [projection, setProjection] = useState<ProjectionId>(() => readProjection(new URLSearchParams(location.search).get('projection')))
  const [shown, setShown] = useState<Record<Kind, boolean>>({facility: true, anomaly: true, goi: true, tale: true, event: true})
  const [subregions, setSubregions] = useState(false)
  const [discs, setDiscs] = useState(true)
  const [selection, setSelection] = useState<Selection>(null)
  const [ready, setReady] = useState(() => projectionReady(projection))
  const state = useRef({projection, shown, subregions, selection, language, discs})
  state.current = {projection, shown, subregions, selection, language, discs}
  const view = useRef<ReturnType<typeof mountMapView> | null>(null)
  const camera = useRef<MapViewFrame['camera'] | null>(null)
  const drawn = useRef<{groups: ReturnType<typeof groupMapPoints<Marker & {x: number; y: number}>>; projection: GeoProjection} | null>(null)

  useEffect(() => {loadMapData().then(setData, e => setError(String(e)))}, [])
  useEffect(() => {
    let live = true
    setReady(projectionReady(projection))
    loadProjection(projection).then(() => live && setReady(true), e => setError(String(e)))
    return () => {live = false}
  }, [projection])

  const painters = useMemo(() => data && {
    countries: createRegionPainter(data.topology, {layer: 0, detail: data.detail}),
    subregions: createRegionPainter(data.topology, {layer: 1, detail: data.detail}),
  } as {countries: RegionPainter; subregions: RegionPainter}, [data])
  const heldCountries = useMemo(() => {
    const count = new Map<string, number>()
    for (const m of data?.markers ?? []) if (m.kind === 'facility' && m.country) count.set(m.country, (count.get(m.country) ?? 0) + 1)
    return count
  }, [data])
  const markerPoints = useMemo(() => (data?.markers ?? []).map(m => ({...m, position: m.geometry.coordinates, disc: discOf(m)})), [data])

  useEffect(() => {
    if (!host.current || !canvas.current || !painters || !ready) return
    const element = host.current
    const graticule = geoGraticule10()
    const sphere = {type: 'Sphere'} as const
    const homeZoom = () => fitZoom(state.current.projection, {width: element.clientWidth, height: element.clientHeight}, 8)
    if (!camera.current) camera.current = {longitude: 10, latitude: state.current.projection === 'orthographic' ? 25 : 0, zoom: homeZoom()}
    const mounted = mountMapView(element, {
      getState: () => ({camera: camera.current!, projection: state.current.projection, zoomLimits: {min: Math.max(0, homeZoom() - 0.5), max: 9}, homeCamera: {longitude: 10, latitude: 0, zoom: homeZoom()}}),
      onCameraChange: next => {camera.current = next},
      render: frame => {
        const ctx = prepareMapCanvas(canvas.current!, frame)
        const {width, height} = frame.viewport
        ctx.fillStyle = COLORS.ocean; ctx.fillRect(0, 0, width, height)
        const paths = featurePaths(frame.projection, {pointRadius: 0})
        ctx.fillStyle = COLORS.sphere; ctx.fill(paths(sphere))
        ctx.strokeStyle = COLORS.graticule; ctx.lineWidth = 0.6; ctx.stroke(paths(graticule))
        const {selection: picked, shown: kinds, subregions: showSub, language: lang, discs: showDiscs} = state.current
        const selectedCountry = picked?.type === 'country' ? picked.id : null
        painters.countries.draw(ctx, frame.projection, {
          fill: region => heldCountries.has(region.id) ? COLORS.landHeld : COLORS.land,
          stroke: COLORS.border, strokeWidth: 0.5, selected: selectedCountry, selectedStroke: COLORS.selected, fillOpacity: 1,
          label: frame.camera.zoom > 3.2 ? region => (lang === 'zh' ? region.name.zh : region.name.en) ?? null : undefined,
          font: '11px system-ui, sans-serif', labelColor: 'rgba(225,232,240,0.55)',
        })
        if (showSub) painters.subregions.draw(ctx, frame.projection, {fill: () => null, stroke: COLORS.subregion, strokeWidth: 1.2})
        ctx.strokeStyle = 'rgba(200,215,230,0.35)'; ctx.lineWidth = 1; ctx.stroke(paths(sphere))
        // Fiction on top: markers in view, grouped per kind so a cluster never mixes kinds.
        const inView = pointInView(frame.projection)
        const visible = markerPoints.filter(m => kinds[m.kind] && inView(m.position))
        if (showDiscs) {
          ctx.lineWidth = 0.8
          for (const m of visible) if (m.disc) {
            const path = paths(m.disc)
            ctx.globalAlpha = 0.14; ctx.fillStyle = KIND_STYLE[m.kind].fill; ctx.fill(path)
            ctx.globalAlpha = 0.45; ctx.strokeStyle = KIND_STYLE[m.kind].fill; ctx.setLineDash([3, 3]); ctx.stroke(path)
          }
          ctx.globalAlpha = 1; ctx.setLineDash([])
        }
        const projected = projectMapPoints(frame.projection, visible)
        const selectedId = picked?.type === 'marker' && picked.markers.length === 1 ? picked.markers[0].id : null
        const groups: ReturnType<typeof groupMapPoints<typeof projected[number]>> = []
        for (const kind of KINDS) {
          const ofKind = groupMapPoints(projected.filter(p => p.kind === kind), frame.camera.zoom > 5 ? 0 : 14, selectedId)
          drawPointBubbles(ctx, ofKind, {fill: KIND_STYLE[kind].fill, stroke: KIND_STYLE[kind].stroke, selected: selectedId, radius: 4.5, clusterRadius: 9, countColor: '#0d1318'})
          groups.push(...ofKind)
        }
        drawn.current = {groups, projection: frame.projection}
        markDrawn()
      },
      onPick: pixel => {
        const hit = drawn.current && pickMapPoint(drawn.current.groups, pixel, 10)
        if (hit) {
          // The markers the bubble gathers, exactly (Orbcraft 0.25's groupMapPoints members).
          const members = hit.members ? [...hit.members] : [hit.point]
          setSelection({type: 'marker', markers: members})
        } else {
          const region = drawn.current && painters.countries.pick(drawn.current.projection, pixel)
          setSelection(region ? {type: 'country', id: region.id, name: {en: region.name.en, zh: region.name.zh ?? region.name.en}} : null)
        }
      },
    })
    view.current = mounted
    return () => {mounted.dispose(); view.current = null}
  }, [painters, ready, heldCountries, markerPoints])

  useEffect(() => {view.current?.invalidate()}, [shown, subregions, selection, language, discs])

  const chooseProjection = async (next: ProjectionId) => {
    // matchZoom needs both maps known: fetch and register a lazy one first.
    try {await loadProjection(next)} catch (e) {setError(String(e)); return}
    if (camera.current) camera.current = {...camera.current, zoom: matchZoom(projection, next, camera.current)}
    const url = new URL(location.href)
    if (next === 'equal-earth') url.searchParams.delete('projection'); else url.searchParams.set('projection', next)
    history.replaceState(null, '', url)
    setProjection(next)
  }
  const countryFacilities = selection?.type === 'country' ? markerPoints.filter(m => m.kind === 'facility' && m.country === selection.id) : []
  const name = (m: Marker) => language === 'zh' ? m.zh : m.en

  return (
    <div className="map-page">
      <div className="map-host" ref={host} tabIndex={0} aria-label={t('map', language)}>
        <canvas ref={canvas} />
        {!data && !error && <p className="map-status">{t('loading', language)}</p>}
        {error && <p className="map-status">{error}</p>}
      </div>
      <aside className="map-side">
        <h1 className="map-title">{t('title', language)}</h1>
        <p className="muted small">{t('tagline', language)}</p>
        <section className="legend">
          <h2>{t('fiction', language)}</h2>
          {KINDS.filter(kind => markerPoints.some(m => m.kind === kind)).map(kind => (
            <label key={kind}><input type="checkbox" checked={shown[kind]} onChange={e => setShown({...shown, [kind]: e.target.checked})} />
              <i className="swatch dot" style={{background: KIND_STYLE[kind].fill}} />{KIND_STYLE[kind].label[language]}
              <span className="muted"> {markerPoints.filter(m => m.kind === kind).length}</span></label>
          ))}
          <label><input type="checkbox" checked={discs} onChange={e => setDiscs(e.target.checked)} />
            <i className="swatch dot disc" />{language === 'zh' ? '定位精度范围' : 'Placement precision'}</label>
          <p className="muted small">{language === 'zh'
            ? '只定位到县、州省、国家或海域的点画成虚线圆盘，半径取该精度的典型值（40、200、500 公里），只是示意，不是原文给出的范围。'
            : 'Points placed only to a county, state, country or sea get a dashed disc of that precision’s typical radius (40, 200 or 500 km): illustrative, not an extent the pages state.'}</p>
          <h2>{t('measured', language)}</h2>
          <label><i className="swatch" style={{background: COLORS.landHeld}} />{language === 'zh' ? '有设施的国家' : 'Countries with facilities'}</label>
          <label><input type="checkbox" checked={subregions} onChange={e => setSubregions(e.target.checked)} />{language === 'zh' ? '联合国次区域界线' : 'UN subregion outlines'}</label>
          <p className="muted small">Natural Earth 1:50m · {language === 'zh' ? '公有领域' : 'public domain'}</p>
          <label className="select">{t('projection', language)}
            <select value={projection} onChange={e => void chooseProjection(e.target.value as ProjectionId)}>
              {projectionChoices.map(choice => <option key={choice.id} value={choice.id}>{choice.name[language]}</option>)}
            </select>
          </label>
        </section>
        <section className="pick" aria-live="polite">
          {selection?.type === 'marker' && (
            <ul className="pick-list">
              {selection.markers.slice(0, 30).map(m => (
                <li key={m.kind + m.id}>
                  <i className="swatch dot" style={{background: KIND_STYLE[m.kind].fill}} />
                  <a href={`/e/${encodeURIComponent(m.id)}`} onClick={e => {e.preventDefault(); navigate(`/e/${encodeURIComponent(m.id)}`)}}>{name(m)}</a>
                  <span className="muted small"> · {KIND_STYLE[m.kind].label[language]}</span>
                </li>
              ))}
            </ul>
          )}
          {selection?.type === 'country' && (
            <div>
              <h3>{selection.name[language]} <span className="muted small">· {t('measured', language)}</span></h3>
              {countryFacilities.length
                ? <><p className="small">{countryFacilities.length} {t('facilitiesHere', language)}</p>
                  <ul className="pick-list">{countryFacilities.map(m => <li key={m.id}><a href={`/e/${encodeURIComponent(m.id)}`} onClick={e => {e.preventDefault(); navigate(`/e/${encodeURIComponent(m.id)}`)}}>{name(m)}</a></li>)}</ul></>
                : <p className="muted small">{language === 'zh' ? '此国没有已定位的设施。' : 'No placed facilities here.'}</p>}
            </div>
          )}
          {!selection && <p className="muted small">{language === 'zh' ? '点按标记或国家查看详情；拖动平移，滚轮或双指缩放。' : 'Tap a marker or a country for details; drag to pan, scroll or pinch to zoom.'}</p>}
        </section>
      </aside>
    </div>
  )
}

const markDrawn = createDrawMarker('map-drawn', 'page')
