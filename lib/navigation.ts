/** Public URLs use stable ASCII identifiers; Bengali labels remain presentation/search data. */
export const CATEGORY_IDS: Record<string, string> = {
  birds: 'পাখি', mammals: 'স্তন্যপায়ী', fish: 'মাছ', reptiles: 'সরীসৃপ', amphibians: 'উভচর',
  insects: 'কীটপতঙ্গ', invertebrates: 'অন্যান্য অমেরুদণ্ডী', trees: 'বন গাছ', mangroves: 'ম্যানগ্রোভ',
  fruits: 'ফল গাছ', palms: 'তাল-জাতীয়', figs: 'বট-জাতীয়', flowers: 'ফুল গাছ', medicinal: 'ঔষধি গাছ',
  grasses: 'ঘাস-জাতীয়', aquatic: 'জলজ উদ্ভিদ', crops: 'ফসল', vegetables: 'শাক-সবজি', spices: 'মসলা',
  fungi: 'ছত্রাক', algae: 'শৈবাল', lichens: 'লাইকেন', microbes: 'অণুজীব', ornamental: 'শোভাবর্ধক গাছ',
  coastal: 'উপকূলীয় গাছ', forest: 'বনাঞ্চল', river: 'নদী', wetland: 'জলাভূমি', hill: 'পাহাড়', island: 'দ্বীপ',
  poetry: 'কবিতা', folklore: 'লোকসাহিত্য', epic: 'মহাকাব্য', novel: 'উপন্যাস', authors: 'কবি ও লেখক',
}
const norm = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim()

/** Reversible UTF-8 encoding for free-text searches, not a lossy romanisation. */
export function encodeQuery(value: string): string {
  const text = value.trim().slice(0, 500)
  if (/^[\x20-\x7e]*$/.test(text) && !text.startsWith('~')) return text
  const bytes = new TextEncoder().encode(text)
  return '~' + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function decodeQuery(value?: string | null): string {
  if (!value) return ''
  if (!value.startsWith('~')) return value.trim().slice(0, 500)
  if (!/^~[A-Za-z0-9_-]{1,3000}$/.test(value)) return ''
  try {
    const bytes = Uint8Array.from(atob(value.slice(1).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).trim().slice(0, 500)
  } catch { return '' }
}
export function categoryName(value?: string | null): string {
  return value ? CATEGORY_IDS[value] || decodeQuery(value) : ''
}
export function categoryId(label: string): string {
  if (CATEGORY_IDS[label]) return label
  return Object.entries(CATEGORY_IDS).find(([, name]) => norm(name) === norm(label))?.[0] || encodeQuery(label)
}
export function searchHref(query: string, base = '/search'): string {
  const params = new URLSearchParams({ q: encodeQuery(query) })
  return `${base}?${params}`
}

/** ASCII topic ids for গ্রামবাংলা sections → Bengali search terms (never Bengali in URLs). */
export const VILLAGE_TOPIC_IDS: Record<string, string> = {
  'paddy-field': 'ধানখেত', path: 'মেঠোপথ', mustard: 'সরিষা', palms: 'তাল খেজুর নারকেল',
  bamboo: 'বাঁশবাগান', pond: 'পুকুর', 'boat-ghat': 'নৌকা ঘাট', market: 'হাটবাজার',
  homestead: 'বাড়ি উঠান', farming: 'কৃষিজীবন', fair: 'মেলা', 'boat-race': 'নৌকাবাইচ',
  'folk-music': 'লোকসংগীত', 'harvest-festival': 'কৃষি উৎসব', boat: 'নৌকা',
  handicraft: 'কারুশিল্প', fishing: 'জেলে',
}
/** URL topic (ASCII id, legacy Bengali, or `~`-encoded) → Bengali search text. */
export function villageTopicName(value?: string | null): string {
  if (!value) return ''
  return VILLAGE_TOPIC_IDS[value] || decodeQuery(value)
}
/** Bengali topic label (or unknown free text) → ASCII id for URLs. */
export function villageTopicId(label: string): string {
  const found = Object.entries(VILLAGE_TOPIC_IDS).find(([, name]) => norm(name) === norm(label))
  return found ? found[0] : encodeQuery(label)
}

/** Never treat a return path as an arbitrary URL, including encoded slashes/control characters. */
export function safeInternalPath(raw?: string | null, fallback = '/'): string {
  if (!raw || !raw.startsWith('/') || /[\\\u0000-\u0020]/.test(raw)) return fallback
  try {
    const decoded = decodeURIComponent(raw)
    if (decoded.startsWith('//') || /[\\\u0000-\u001f]/.test(decoded)) return fallback
    const url = new URL(raw, 'https://internal.invalid')
    return url.origin === 'https://internal.invalid' ? `${url.pathname}${url.search}${url.hash}` : fallback
  } catch { return fallback }
}

/** One-time compatibility redirect for existing shared Bengali filter URLs. */
export function canonicalPublicPath(url: URL): string | null {
  if (!['/prani', '/udbhid', '/sthan', '/gyan', '/search', '/grambangla', '/observations', '/feed', '/jeno'].includes(url.pathname)) return null
  const params = new URLSearchParams(url.searchParams)
  const cat = params.get('cat')
  // Multi-category values (`cat=vegetables,crops`) map per segment.
  if (cat) params.set('cat', cat.split(',').map((part) => categoryId(categoryName(part.trim()))).join(','))
  const q = params.get('q')
  if (q) params.set('q', encodeQuery(decodeQuery(q)))
  const topic = params.get('topic')
  if (topic && /[^\x00-\x7f]/.test(topic)) {
    // গ্রামবাংলা topics reverse-map to stable ASCII ids; other topics (jeno) stay encoded.
    params.set('topic', url.pathname === '/grambangla' ? villageTopicId(decodeQuery(topic)) : encodeQuery(decodeQuery(topic)))
  }
  const query = params.toString()
  const next = `${url.pathname}${query ? `?${query}` : ''}`
  return next !== `${url.pathname}${url.search}` ? next : null
}
