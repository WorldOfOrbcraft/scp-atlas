// The atlas's world: Earth (orbcraft earthWorld, the present-day frame, years before 1950 as the time axis) with a
// vocabulary for the SCP Wiki's fiction on top of the core and setting profiles. Measured geography and the fiction
// share the frame but not their claims: country boundaries cite Natural Earth, everything else cites wiki pages.
import {coreProfile, earthWorld, gregorianCalendar, settingProfile, type ContentProfile, type LocalizedText, type TimeAxis} from '@dajiaohuang/orbcraft/content'

const L = (en: string, zh: string): LocalizedText => ({en, zh})
/** Places as the pages word them, and the editors' notes on what is redacted, uncertain or contradictory. */
const common = {
  stated: {kind: 'list' as const, label: L('Places as the pages state them', '原文所述地点')},
  notes: {kind: 'list' as const, label: L('Editors’ notes', '编者注')},
}

export const PRODUCER = 'scp-atlas'

export const scpProfile: ContentProfile = {
  id: 'scp', label: L('SCP Wiki fiction', 'SCP Wiki 虚构设定'), uses: [coreProfile, settingProfile],
  entityTypes: [
    {id: 'facility', label: L('Facility', '设施'), extends: 'place', attributes: {
      designation: {kind: 'string', required: true, label: L('Designation', '编号')},
      stated: {kind: 'string', label: L('Location as the page states it', '原文所述位置')},
      country: {kind: 'string'},
      holds: {kind: 'list', label: L('Holds (per the page)', '收容（据原页）')},
      notes: common.notes,
    }},
    {id: 'anomaly', label: L('Anomaly (SCP object)', '异常（SCP 项目）'), extends: 'object', attributes: {
      designation: {kind: 'string', required: true, label: L('Item number', '项目编号')},
      objectClass: {kind: 'string', label: L('Object class', '项目等级')},
      ...common,
    }},
    {id: 'goi', label: L('Group of Interest', '相关组织'), extends: 'organization', attributes: {...common}},
    {id: 'tale', label: L('Tale or hub', '故事或枢纽页'), extends: 'work', attributes: {...common}},
  ],
  relationTypes: [
    {id: 'contained-at', label: L('contained at', '收容于'), inverse: {id: 'contains-anomaly', label: L('holds', '收容')}, from: ['anomaly'], to: ['facility']},
    {id: 'mentions', label: L('named together with', '同页提及'), symmetric: true},
  ],
  eventKinds: [
    {id: 'breach', label: L('Containment breach', '收容失效')},
    {id: 'discovery', label: L('Discovery or recovery', '发现与回收')},
    {id: 'incident', label: L('Incident', '事故')},
    {id: 'operation', label: L('Operation', '行动')},
    {id: 'founding', label: L('Founding', '建立')},
    {id: 'loss', label: L('Loss or destruction', '损毁')},
    {id: 'other', label: L('Other', '其他')},
  ],
  roles: [
    {id: 'subject', label: L('subject', '主体')}, {id: 'site', label: L('site', '地点')},
    {id: 'actor', label: L('actor', '行动方')}, {id: 'affected', label: L('affected', '受影响')},
  ],
  metrics: [{id: 'casualties', label: L('Casualties', '伤亡'), unit: 'people', higherIsSevere: true}],
  // The atlas's wording for how finely a place is placed (the built-in ranks, radii and meanings stay): read by
  // precisionLabel with world.registry.
  relabel: {placementPrecisions: {
    site: L('the named site', '具体地点'), city: L('city', '城市'), county: L('county or district', '县/区'),
    region: L('state, province or region', '州/省/地区'), country: L('country', '国家'), sea: L('sea or coast', '海域/近岸'),
  }},
}

export const WORLD_OPTIONS = {id: 'scp-earth', title: L('Earth of the SCP Wiki', 'SCP Wiki 中的地球'), profiles: [coreProfile, settingProfile, scpProfile]}
export const world = earthWorld(WORLD_OPTIONS)

/** In-story years as plain Common Era years (no digit grouping: "1998 CE"), for the ledger and the evidence lists. */
export const YEARS: TimeAxis = {kind: 'system', system: {id: 'scp-ce', nature: 'earth', label: L('Common Era', '公元纪年'),
  calendars: [{...gregorianCalendar, grouping: false} as typeof gregorianCalendar]}}
