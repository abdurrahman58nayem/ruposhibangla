import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'ব্যবহারের শর্তাবলি',
  alternates: { canonical: '/terms' },
}

export default function Page() {
  return (
    <div className="container-pb py-8">
      <div className="mx-auto max-w-3xl card p-6">
        <h1 className="text-2xl font-bold text-forest-900">ব্যবহারের শর্তাবলি</h1>
        <div className="prose-bn mt-4">
          <p>
            এই সাইটের উদ্দেশ্য শুধুমাত্র বাংলাদেশের প্রকৃতি, প্রাণী, উদ্ভিদ ও মানুষের কথা তুলে ধরা। অন্য কোনো বিষয়ের
            কনটেন্ট এখানে গ্রহণযোগ্য নয়।
          </p>
          <p>
            শেয়ার করার সময় নিশ্চিত করুন যে ছবি বা ভিডিওটি আপনার নিজের তোলা অথবা শেয়ারের অনুমতি আপনার আছে। অন্যের
            কপিরাইট করা ছবি শেয়ার করবেন না।
          </p>
          <p>
            বন্যপ্রাণী শিকার, নির্যাতন, বিপন্ন প্রজাতির অবৈধ ব্যবসা বা পরিবেশবিরোধী যেকোনো কনটেন্ট সরিয়ে দেওয়া হবে এবং
            প্রয়োজনে অ্যাকাউন্ট বন্ধ করা হবে।
          </p>
          <p>
            তথ্যভাণ্ডারের তথ্য নিয়মিত হালনাগাদ করা হয়, তবুও কোনো ভুল থাকলে আমাদের জানান — আমরা সংশোধন করব।
          </p>
        </div>
      </div>
    </div>
  )
}
