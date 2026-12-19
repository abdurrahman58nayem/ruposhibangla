import type { SiteSettings, Species } from '@/lib/types'

export const AI_SETTINGS: SiteSettings = {
  siteName: 'রূপসী বাংলা', siteNameEn: 'Ruposhi Bangla', tagline: '', logoUrl: '',
  headerNotice: '', headerNoticeActive: false, about: 'বাংলাদেশের প্রকৃতি।', socials: [],
  contactEmail: '', aiName: 'রূপসী সহচর', aiIntro: 'প্রকৃতি নিয়ে প্রশ্ন করুন।', footerNote: '',
}

export function fixtureSpecies(patch: Partial<Species> = {}): Species {
  return {
    slug: 'doyel', type: 'prani', group: 'pakhi', category: 'পাখি', nameBn: 'দোয়েল',
    nameEn: 'Oriental Magpie-Robin', scientificName: 'Copsychus saularis',
    summary: 'বাংলাদেশের জাতীয় পাখি।', description: 'সাদা ও কালো রঙের ছোট পাখি।',
    habitat: 'বাগান ও বনের প্রান্ত।', distribution: 'সুন্দরবন ও সিলেটে দেখা যায়।',
    whereToSee: 'গ্রামের বাগানে।', diet: 'পোকামাকড় ও ছোট ফল।', sizeOrHeight: '১৮–২০ সেন্টিমিটার',
    taxonomy: { class: 'Aves', order: 'Passeriformes', family: 'Muscicapidae' },
    conservation: 'LC', colorTags: ['সাদা', 'কালো'], image: '/seed/doyel.jpg',
    dataStatus: 'verified', ...patch,
  }
}

export const AI_SPECIES: Species[] = [
  fixtureSpecies(),
  fixtureSpecies({ slug: 'shalik', nameBn: 'শালিক', nameEn: 'Common Myna', scientificName: 'Acridotheres tristis', summary: 'বাগানের পাখি।', sizeOrHeight: '২৩–২৫ সেন্টিমিটার' }),
  fixtureSpecies({
    slug: 'bagh', nameBn: 'বাংলার বাঘ', nameEn: 'Royal Bengal Tiger', otherNames: ['বাঘ'],
    scientificName: 'Panthera tigris', group: 'stanapayi', category: 'স্তন্যপায়ী',
    summary: 'সুন্দরবনের বড় বিড়াল।', description: 'কমলা ও কালো ডোরাকাটা প্রাণী।',
    habitat: 'সুন্দরবনের ম্যানগ্রোভ বন।', sizeOrHeight: 'দৈর্ঘ্য ২–৩ মিটার; ওজন ১২০–২০০ কেজি',
    diet: 'হরিণ ও বুনো শূকর।', conservation: 'EN', sensitive: true,
    whereToSee: 'PRIVATE-NEST-COORDINATES', taxonomy: { class: 'Mammalia', family: 'Felidae' },
    colorTags: ['কমলা', 'কালো'],
  }),
  fixtureSpecies({
    slug: 'sundarban', nameBn: 'সুন্দরবন', nameEn: 'The Sundarbans', scientificName: '—',
    type: 'sthan', group: 'pahar', category: 'বনাঞ্চল', summary: 'ম্যানগ্রোভ বন।',
    diet: undefined, taxonomy: undefined, sizeOrHeight: undefined,
  }),
  fixtureSpecies({
    slug: 'kanthal', nameBn: 'কাঁঠাল', nameEn: 'Jackfruit', scientificName: 'Artocarpus heterophyllus',
    type: 'udbhid', group: 'gachhbon', category: 'ফল গাছ', summary: 'বাংলাদেশের জাতীয় ফল।',
    diet: undefined, taxonomy: { family: 'Moraceae' }, sizeOrHeight: 'উচ্চতা ১০–২০ মিটার',
  }),
]
