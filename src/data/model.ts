// The authored content of the atlas, as the editors keep it under content/ (CC BY-SA 3.0). scripts/build-data.ts
// turns it into an orbcraft content pack (orbcraft.content/v1) and the files the site loads. Fiction from the SCP
// Wiki and measured geography are kept apart: every authored record cites SCP Wiki pages (content/sources.json);
// country boundaries cite Natural Earth.
import type {LocalizedText} from '@dajiaohuang/orbcraft/content'

/**
 * How closely a point stands for the place the page names: `site` a named building, park or small feature;
 * `city` a city or town; `county` a county or district; `region` a state, province or larger area; `country` only a
 * country; `sea` a sea or stretch of coast.
 */
export type Precision = 'site' | 'city' | 'county' | 'region' | 'country' | 'sea'

/** A place on Earth that a page names, placed by the editors. */
export interface PlaceNote {
  /** The place as the page words it, kept short (a place name, not a passage). */
  stated: string
  label: LocalizedText
  /** [longitude, latitude] in degrees, east and north positive; null when the page names no real place. */
  position: [number, number] | null
  precision: Precision | null
  /** Natural Earth (world-atlas) name of the country the point lies in; checked against the boundaries. */
  country: string | null
  /** Pages that state it (slugs in content/sources.json). */
  sources: string[]
}

export type FacilityKind = 'site' | 'area' | 'other'

export interface Facility {
  /** `site-19`, `area-12`. */
  id: string
  designation: string
  kind: FacilityKind
  name: LocalizedText
  summary: LocalizedText
  place: PlaceNote
  /** Item numbers the page says the facility holds (`scp-173`), as slugs. */
  holds?: string[]
  sources: string[]
}

export type EntryType = 'anomaly' | 'group' | 'facility-topic' | 'tale'

export interface Entry {
  /** The page slug for an article (`scp-3000`), or an editorial id for a group (`goi-chaos-insurgency`). */
  id: string
  type: EntryType
  /** `SCP-3000`; groups leave it out. */
  designation?: string
  name: LocalizedText
  /** Object class as the page gives it, untranslated (`Keter`, `Thaumiel`, `Esoteric: Archon`). */
  objectClass?: string
  summary: LocalizedText
  /** Markdown, written for the site: a few paragraphs, never copied passages. */
  body: LocalizedText
  places?: PlaceNote[]
  /** Facility ids the page says hold it. */
  heldAt?: string[]
  /** Other entries the page itself links to or names, by id. */
  related?: string[]
  /** Points the editors are unsure of, or that pages disagree on. */
  notes?: LocalizedText[]
  sources: string[]
}

/**
 * Something that happens in the fiction at a dated time and a place. `date` is the in-universe date as the page
 * gives it; when a page masks digits (199█), `from`/`to` hold the years it can still be.
 */
export interface StoryEvent {
  id: string
  kind: 'breach' | 'discovery' | 'incident' | 'operation' | 'founding' | 'loss' | 'other'
  title: LocalizedText
  summary: LocalizedText
  date: {from: number; to: number; stated: string} | null
  place: PlaceNote | null
  /** Entry and facility ids that take part. */
  participants: {id: string; role: 'subject' | 'site' | 'actor' | 'affected'}[]
  /** Each statement with the page that makes it; several pages may be cited, and they may disagree. */
  evidence: {source: string; says: LocalizedText; relation: 'supports' | 'contradicts' | 'contextualizes'}[]
  confidence: 'high' | 'medium' | 'low' | 'contested'
}

/** Record of a page read for the atlas (content/sources.json). */
export interface PageSource {
  slug: string
  title: string
  url: string
  authors: string[]
  contributors?: {name: string; role: string}[]
  revision: number | null
  lastEdited: string | null
  accessed: string
  license: 'CC BY-SA 3.0'
}
