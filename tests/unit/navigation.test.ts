import { describe, expect, it } from 'vitest'
import {
  CATEGORY_IDS,
  VILLAGE_TOPIC_IDS,
  canonicalPublicPath,
  categoryId,
  categoryName,
  decodeQuery,
  encodeQuery,
  safeInternalPath,
  searchHref,
  villageTopicId,
  villageTopicName,
} from '@/lib/navigation'
import {
  IMAGE_MIME_TYPES,
  VIDEO_UPLOAD_NOTICE,
  VIDEO_UPLOADS_ENABLED,
  isSafeMediaUrl,
  isVideoSubmission,
  postCategoryForGroup,
} from '@/lib/publishing'

describe('ক্যাটাগরি আইডি ↔ লেবেল (ASCII URLs)', () => {
  it('সব CATEGORY_IDS একটির সঙ্গে অন্যটির রাউন্ডট্রিপ করে', () => {
    for (const [id, label] of Object.entries(CATEGORY_IDS)) {
      expect(categoryName(id)).toBe(label)
      expect(categoryId(label)).toBe(id)
    }
  })

  it('ইউনিকোড ফর্ম-ভিন্নতা (ড় precomposed/decomposed) একই আইডি দেয়', () => {
    // U+09DC (ড়) composition exclusion — NFC দুটোকে মেলায় না, norm() মেলায়।
    const decomposed = 'পাহাড়' // ড + ় (রচনাগত)
    const precomposed = decomposed.replace('\u09A1\u09BC', '\u09DC') // একক U+09DC
    expect(categoryId(precomposed)).toBe('hill')
    expect(categoryId(decomposed)).toBe('hill')
  })

  it('ASCII আইডি সরাসরি থাকে, অজানা লেবেল encodeQuery হয়', () => {
    expect(categoryId('forest')).toBe('forest')
    expect(categoryId('জলপথ')).toMatch(/^~/)
  })
})

describe('encodeQuery / decodeQuery — বাংলা সার্চ', () => {
  it('বাংলা টেক্সট রাউন্টট্রিপ করে', () => {
    for (const text of ['শাপলা', 'ধানখেতের সবুজ', 'পাহাড়', 'কমা, সহ টেক্সট']) {
      expect(decodeQuery(encodeQuery(text))).toBe(text)
    }
  })

  it('ASCII সরাসরি যায় (কোনো এনকোডিং ছাড়া)', () => {
    expect(encodeQuery('shapla')).toBe('shapla')
    expect(decodeQuery('shapla')).toBe('shapla')
  })

  it('ক্ষতিগ্রস্ত এনকোডিং ফাঁকা দেয়', () => {
    expect(decodeQuery('~!!!')).toBe('')
    expect(decodeQuery('~not-base64!!')).toBe('')
  })

  it('searchHref লিংক decodeQuery দিয়ে ফিরে পাওয়া যায়', () => {
    const href = searchHref('শাপলা')
    expect(href.startsWith('/search?q=')).toBe(true)
    const q = new URL(href, 'https://x.invalid').searchParams.get('q')
    expect(decodeQuery(q)).toBe('শাপলা')
  })
})

describe('গ্রামবাংলা টপিক — ASCII id ↔ বাংলা সার্চ', () => {
  it('সব VILLAGE_TOPIC_IDS রাউন্টট্রিপ করে', () => {
    for (const [id, label] of Object.entries(VILLAGE_TOPIC_IDS)) {
      expect(villageTopicName(id)).toBe(label)
      expect(villageTopicId(label)).toBe(id)
    }
  })

  it('পুরনো বাংলা topic URL-ও সঠিক লেবেল দেয়', () => {
    expect(villageTopicName('মেঠোপথ')).toBe('মেঠোপথ')
    expect(villageTopicId('মেঠোপথ')).toBe('path')
  })
})

describe('safeInternalPath — ওপেন রিডাইরেক্ট রোধ', () => {
  it('বাইরের ডোমেইন ও protocol-relative বাতিল', () => {
    expect(safeInternalPath('//evil.example')).toBe('/')
    expect(safeInternalPath('https://evil.example/phish')).toBe('/')
    expect(safeInternalPath('/\\evil.example')).toBe('/')
    expect(safeInternalPath('javascript:alert(1)')).toBe('/')
    expect(safeInternalPath(undefined)).toBe('/')
    expect(safeInternalPath('')).toBe('/')
  })

  it('নিজস্ব পথ অক্ষত থাকে', () => {
    expect(safeInternalPath('/feed?x=1')).toBe('/feed?x=1')
    expect(safeInternalPath('/prani/shapla#diet')).toBe('/prani/shapla#diet')
  })
})

describe('canonicalPublicPath — পুরনো বাংলা URL একটানা', () => {
  const url = (path: string) => new URL(path, 'https://ruposhibangla.example')

  it('sthan cat বাংলা থেকে ASCII-তে', () => {
    expect(canonicalPublicPath(url('/sthan?cat=%E0%A6%AA%E0%A6%BE%E0%A6%B9%E0%A6%BE%E0%A6%A1%E0%A6%BC'))).toBe('/sthan?cat=hill')
  })

  it('ইতিমধ্যে canonical হলে null (কোনো redirect নেই)', () => {
    expect(canonicalPublicPath(url('/sthan?cat=hill'))).toBeNull()
    expect(canonicalPublicPath(url('/prani'))).toBeNull()
  })

  it('grambangla টপিক বাংলা থেকে ASCII id-তে, অজানা টপিক encode হয়', () => {
    const topic = encodeURIComponent('মেঠোপথ')
    expect(canonicalPublicPath(url(`/grambangla?topic=${topic}`))).toBe('/grambangla?topic=path')
    const unknown = encodeURIComponent('অজানা টপিক')
    // URLSearchParams serializer '~' → %7E (encodeURIComponent সেটি করে না)
    const expected = '/grambangla?' + new URLSearchParams({ topic: encodeQuery('অজানা টপিক') }).toString()
    expect(canonicalPublicPath(url(`/grambangla?topic=${unknown}`))).toBe(expected)
  })

  it('jeno topic encode হয় (reverse-map নয়)', () => {
    const topic = encodeURIComponent('ভুল তথ্য')
    const next = canonicalPublicPath(url(`/jeno?topic=${topic}`))
    expect(next).toBe('/jeno?' + new URLSearchParams({ topic: encodeQuery('ভুল তথ্য') }).toString())
  })

  it('search q এনকোডিং স্থিতিশীল — বারবার একই ফল', () => {
    const first = canonicalPublicPath(url(`/search?q=${encodeURIComponent('শাপলা')}`))
    expect(first).not.toBeNull()
    expect(canonicalPublicPath(url(first!))).toBeNull()
    expect(decodeQuery(new URL(first!, 'https://x.invalid').searchParams.get('q'))).toBe('শাপলা')
  })

  it('নন-লিস্টেড পাথে কোনো পরিবর্তন হয় না', () => {
    expect(canonicalPublicPath(url('/post/abc?x=1'))).toBeNull()
    expect(canonicalPublicPath(url('/khobor/some-news'))).toBeNull()
  })
})

describe('publishing — ভিডিও নিষেধ ও মিডিয়া নিরাপত্তা', () => {
  it('ভিডিও আপলোড বন্ধ ও নোটিশ সহ', () => {
    expect(VIDEO_UPLOADS_ENABLED).toBe(false)
    expect(VIDEO_UPLOAD_NOTICE.length).toBeGreaterThan(10)
    expect(IMAGE_MIME_TYPES).toContain('image/jpeg')
  })

  it('isVideoSubmission ধরন, মিডিয়াটাইপ ও ফাইল-এক্সটেনশন চেনে', () => {
    expect(isVideoSubmission({ kind: 'video' })).toBe(true)
    expect(isVideoSubmission({ kind: 'reel' })).toBe(true)
    expect(isVideoSubmission({ mediaType: 'video' })).toBe(true)
    expect(isVideoSubmission({ mediaUrl: '/uploads/x.mp4' })).toBe(true)
    expect(isVideoSubmission({ mediaUrl: 'https://youtu.be/abc' })).toBe(true)
    expect(isVideoSubmission({ kind: 'photo', mediaType: 'image', mediaUrl: '/seed/village/paddy-2.jpg' })).toBe(false)
    expect(isVideoSubmission({ kind: 'note', mediaUrl: '' })).toBe(false)
  })

  it('isSafeMediaUrl বাইরের ও প্রোটোকল-হুমকি বাতিল করে', () => {
    expect(isSafeMediaUrl('/seed/prani/shapla.jpg')).toBe(true)
    expect(isSafeMediaUrl('//evil.example/x.jpg')).toBe(false)
    // নিরপেক্ষ https ঠিকানা ব্রাউজার-নিরাপদ (javascript:/credentials/protocol-relative নয়) —
    // দূরের ছবি হটলিংক SmartImage/allowlist পর্যায়ে আলাদা করা হয়।
    expect(isSafeMediaUrl('https://evil.example/x.jpg')).toBe(true)
    expect(isSafeMediaUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeMediaUrl('https://user:pass@evil.example/x.jpg')).toBe(false)
    expect(isSafeMediaUrl('')).toBe(true)
  })

  it('postCategoryForGroup প্রতিটি GroupId-কে বৈধ PostCategory-তে মোড়ে', () => {
    expect(postCategoryForGroup('pranijogot')).toBe('prani')
    expect(postCategoryForGroup('pakhi')).toBe('prani')
    expect(postCategoryForGroup('stanapayi')).toBe('prani')
    expect(postCategoryForGroup('udbhidful')).toBe('udbhid')
    expect(postCategoryForGroup('gachhbon')).toBe('udbhid')
    expect(postCategoryForGroup('nadi')).toBe('grambangla')
    expect(postCategoryForGroup('pahar')).toBe('grambangla')
    expect(postCategoryForGroup('grambangla')).toBe('grambangla')
    expect(postCategoryForGroup('songrokkhon')).toBe('songrokkhon')
    expect(postCategoryForGroup('sahitto')).toBe('other')
    // পুরনো/ভুল id (legacyCategory-এর মতো) নয় — সব অজানো 'other'
    expect(postCategoryForGroup('stonyopayi')).toBe('other')
    expect(postCategoryForGroup('nodi')).toBe('other')
  })
})
