import type { Species } from '@/lib/types'

/**
 * সিডে আগে থেকেই থাকা প্রজাতির সংযোজন — কেবল তালিকা-১-এর নাম ও (সিডে ছবি না থাকলে) একটি
 * Wikimedia Commons ছবি। `data/seed/index.ts` স্লাগ দেখে বিদ্যমান রেকর্ডে যোগ করে; রেকর্ডের
 * যাচাই-অবস্থা বা অন্য কোনো তথ্য বদলায় না।
 *
 * ফাইলটি `scripts/biodiversity/build_checklist_seed.py` দিয়ে তৈরি — হাতে সম্পাদনা করলে
 * পরের পুনর্নির্মাণে তা হারাবে।
 */
export const CHECKLIST_MERGES: Pick<Species, 'slug' | 'otherNames' | 'image'>[] = [
  { slug: "shirish", otherNames: ["শিরীষ"], image: "" },
  { slug: "durba", otherNames: ["দুর্বা"], image: "" },
  { slug: "kaun", otherNames: ["রাগি"], image: "" },
  { slug: "dumur", otherNames: ["শ্যাওড়া"], image: "" },
  { slug: "rangan", otherNames: ["রঙন"], image: "" },
  { slug: "beli-mollika", otherNames: ["বেলি"], image: "" },
  { slug: "kash", otherNames: ["কাশফুল"], image: "" },
  { slug: "rain-tree", otherNames: ["রেইনট্রি"], image: "" },
  { slug: "common-emigrant", otherNames: ["কমন এমিগ্র্যান্ট"], image: "" },
  { slug: "striped-tiger", otherNames: ["কমন টাইগার"], image: "" },
  { slug: "peacock-pansy", otherNames: ["পিকক প্যান্সি"], image: "" },
  { slug: "chocolate-pansy", otherNames: ["চকলেট প্যান্সি"], image: "" },
  { slug: "lemon-pansy", otherNames: ["লেমন প্যান্সি"], image: "" },
  { slug: "lime-butterfly", otherNames: ["লাইম বাটারফ্লাই"], image: "" },
  { slug: "projapoti-mormi", otherNames: ["কমন মর্মন"], image: "" },
]
