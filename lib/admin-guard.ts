import { notFound, redirect } from 'next/navigation'
import { getSession, type Session } from '@/lib/auth'

/**
 * অ্যাডমিন প্যানেলে ঢোকার অনুমতি শুধু `admin`-এর — একজনই, `/setup` দিয়ে তৈরি।
 * `super_admin`/`editor` রোল আর প্যানেলে ঢুকতে পারে না (অ্যাডমিন API-ও শুধু `admin` মানে)।
 */
export const ADMIN_ROLES: readonly string[] = ['admin']

/**
 * প্রতিটি অ্যাডমিন পাতার শুরুতেই ডাকতে হয় — লেআউটের চেক যথেষ্ট নয়।
 *
 * কারণ: Next.js-এ লেআউট ও পাতা সমান্তরালে রেন্ডার হয়। লেআউট “লগইন করুন” বার্তা
 * দেখালেও (বা redirect করলেও) পাতার সার্ভার-কোড চলে এবং তার ডেটা রেসপন্স বডির
 * RSC পেলোডে ঢুকে যায় — যেমন /admin/species-এ ৩০০টি প্রজাতি, /admin/users-এ
 * ব্যবহারকারীর তালিকা। পাতার শুরুতে এই গার্ড থাকলে অনুমতি ছাড়া পাতা রেন্ডারই হয় না।
 *
 * - লগইন না থাকলে → /login?next=/admin
 * - লগইন আছে কিন্তু অ্যাডমিন নন → 404 (পাতার কোনো ডেটা যায় না)
 */
export async function requireAdminSession(): Promise<Session> {
  const session = await getSession()
  if (!session) redirect('/login?next=/admin')
  if (!ADMIN_ROLES.includes(session.role)) notFound()
  return session
}
