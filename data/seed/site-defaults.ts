import type { SiteSettings } from '@/lib/types'

/**
 * সাইটের ডিফল্ট সেটিংস — পুরো সিড-বারেল ছাড়াও লাগে (লগইন-পূর্ব রিড, মাইগ্রেশন)।
 *
 * কেন আলাদা ফাইল: `data/seed/index.ts` ১৩৪টি বৃহৎ সিড-ফাইলের বারেল — সেটি স্থিরভাবে
 * ইম্পোর্ট করলে প্রতিটি সার্ভার রুটের কোল্ড-স্টার্টে পুরো ~৬০ এমবি JS পার্স হয়।
 * তাই অনুরোধ-পাথে লাগে এমন ছোট কনস্ট্যান্টগুলো এখানে আলাদা করে রাখা।
 * (বারেল থেকে এটি রি-এক্সপোর্ট করা থাকে — পুরনো `from '@/data/seed'` কলারা অপরিবর্তিত।)
 */
export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'রূপসী বাংলা',
  siteNameEn: 'Ruposhi Bangla',
  tagline: 'বাংলাদেশের প্রকৃতি ও জীববৈচিত্র্যের ডিজিটাল মিলনমেলা',
  logoUrl: '/brand/logo-mark.png',
  headerNotice: 'বাংলাদেশের প্রাণী ও উদ্ভিদের তথ্য জানুন, ছবি শেয়ার করুন — সব এক জায়গায়।',
  headerNoticeActive: true,
  about:
    'রূপসী বাংলা বাংলাদেশের প্রাণী, পাখি, উদ্ভিদ, গ্রাম-প্রকৃতি ও মানুষের এক জীবন্ত ডিজিটাল আর্কাইভ। এখানে দেশের জীববৈচিত্র্য সম্পর্কে তথ্য পাবেন, নিজের তোলা ছবি-ভিডিও শেয়ার করতে পারবেন এবং দেশ ও প্রকৃতি নিয়ে কাজ করা মানুষদের সাথে যুক্ত হতে পারবেন।',
  socials: [
    { label: 'Facebook', url: 'https://facebook.com/', icon: 'facebook' },
    { label: 'YouTube', url: 'https://youtube.com/', icon: 'youtube' },
    { label: 'X', url: 'https://x.com/', icon: 'x' },
    { label: 'Instagram', url: 'https://instagram.com/', icon: 'instagram' },
  ],
  contactEmail: 'hello@ruposhibangla.org',
  aiName: 'রূপসী সহচর',
  aiIntro:
    'আমি এই সাইটের নিজস্ব সহকারী। বাংলাদেশের প্রাণী, পাখি, উদ্ভিদ, গ্রামবাংলা ও প্রকৃতি-সংরক্ষণ — যেকোনো বিষয়ে জিজ্ঞেস করুন।',
  footerNote: 'রূপসী বাংলা — বাংলাদেশের প্রকৃতি ও জীববৈচিত্র্যের জন্য একটি উন্মুক্ত উদ্যোগ।',
}
