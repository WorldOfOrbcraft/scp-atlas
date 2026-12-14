// Language of the page: ?lang=en|zh, else the reader's last choice, else the browser's language.
import {localized, type LocalizedText} from '@dajiaohuang/orbcraft/content'

export type Language = 'zh' | 'en'

export function initialLanguage(): Language {
  const query = new URLSearchParams(location.search).get('lang')
  if (query === 'en' || query === 'zh') return query
  try {
    const kept = localStorage.getItem('scp-atlas:lang')
    if (kept === 'en' || kept === 'zh') return kept
  } catch {}
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}
export function keepLanguage(language: Language) {
  try {localStorage.setItem('scp-atlas:lang', language)} catch {}
}

/** Text in the language, falling back to English (required in every record): the library's `localized`. */
export const tx = (text: LocalizedText | undefined, language: Language): string => localized(text, language)

const strings = {
  title: {en: 'SCP Atlas', zh: 'SCP 地图集'},
  tagline: {en: 'Facilities, anomalies and incidents of the SCP Wiki on a real-world map', zh: '在真实地球上标注 SCP Wiki 的设施、异常与事件'},
  map: {en: 'Map', zh: '地图'},
  facilities: {en: 'Facilities', zh: '设施'},
  entries: {en: 'Entries', zh: '条目'},
  ledger: {en: 'Incident ledger', zh: '事件账本'},
  credits: {en: 'Credits & licence', zh: '署名与许可'},
  search: {en: 'Search', zh: '搜索'},
  searchPlaceholder: {en: 'Search: SCP-3000, Site-19, Yellowstone…', zh: '搜索：SCP-3000、Site-19、黄石…'},
  noResults: {en: 'Nothing found.', zh: '没有结果。'},
  loading: {en: 'Loading…', zh: '加载中…'},
  notice: {
    en: 'Unofficial, non-commercial fan project, not affiliated with the SCP Wiki. Content is derived from the SCP Wiki (scp-wiki.wikidot.com) and licensed CC BY-SA 3.0; each entry credits its authors. Country boundaries: Natural Earth (public domain).',
    zh: '非官方、非商业的爱好者项目，与 SCP Wiki 无关联。内容衍生自 SCP Wiki（scp-wiki.wikidot.com），以 CC BY-SA 3.0 授权，各条目逐条署名原作者。国界：Natural Earth（公有领域）。',
  },
  fiction: {en: 'Setting (fiction from the SCP Wiki)', zh: '作者设定（SCP Wiki 虚构内容）'},
  measured: {en: 'Geography (measured data)', zh: '地理底图（测量数据）'},
  sources: {en: 'Based on', zh: '依据'},
  revision: {en: 'revision', zh: '修订'},
  edited: {en: 'last edited', zh: '最后编辑'},
  by: {en: 'by', zh: '作者'},
  located: {en: 'Location as stated', zh: '原文所述位置'},
  placement: {en: 'Placed at', zh: '定位精度'},
  holds: {en: 'Holds (per the page)', zh: '收容（据原页）'},
  related: {en: 'Related', zh: '相关'},
  evidence: {en: 'Evidence', zh: '证据链'},
  when: {en: 'When', zh: '时间'},
  where: {en: 'Where', zh: '地点'},
  kind: {en: 'Kind', zh: '类型'},
  notes: {en: 'Editors’ notes', zh: '编者注'},
  objectClass: {en: 'Object class', zh: '项目等级'},
  all: {en: 'All', zh: '全部'},
  notFound: {en: 'No such entry.', zh: '没有这个条目。'},
  redacted: {en: 'Location redacted or not on Earth', zh: '位置被涂黑或不在地球上'},
  projection: {en: 'Projection', zh: '投影'},
  layers: {en: 'Layers', zh: '图层'},
  supports: {en: 'supports', zh: '支持'},
  contradicts: {en: 'contradicts', zh: '矛盾'},
  contextualizes: {en: 'context', zh: '背景'},
  confidence: {en: 'Confidence', zh: '可信度'},
  sortAge: {en: 'By date', zh: '按时间'},
  sortSeverity: {en: 'By casualties', zh: '按伤亡'},
  openOnWiki: {en: 'Read on the SCP Wiki', zh: '在 SCP Wiki 阅读原文'},
  license: {en: 'Licence: CC BY-SA 3.0', zh: '许可：CC BY-SA 3.0'},
  country: {en: 'Country', zh: '国家'},
  facilitiesHere: {en: 'facilities', zh: '个设施'},
} satisfies Record<string, LocalizedText>

export type StringKey = keyof typeof strings
export const t = (key: StringKey, language: Language) => strings[key][language]
