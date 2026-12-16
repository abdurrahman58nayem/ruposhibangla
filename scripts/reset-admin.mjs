#!/usr/bin/env node
/**
 * অ্যাডমিন রিসেট — ডেটাবেজ থেকে সব অ্যাডমিন অ্যাকাউন্ট মুছে ফেলে, যাতে `/setup` আবার খোলা যায়।
 *
 *   DATABASE_URL="postgresql://..." npm run reset:admin -- --yes
 *
 * কখন লাগে: অ্যাডমিন পাসওয়ার্ড ভুলে গেলে, অথবা পুরোনো অ্যাকাউন্ট মুছে নতুন ইমেইল দিয়ে শুরু করতে।
 *
 * কী করে:
 *   ১) `admin` / `super_admin` / `editor` রোলের সব ইউজার মুছে ফেলে (প্রজাতি, পোস্ট, কমেন্ট অক্ষত থাকে);
 *   ২) তাদের পোস্টের author_id ও ফলো রেকর্ড পরিষ্কার করে;
 *   ৩) একক-অ্যাডমিন ইনডেক্স (`users_single_admin_idx`) নিশ্চিত করে।
 * এরপর সাইটে `/setup` খুলে নতুন ইমেইল ও পাসওয়ার্ড দিন — সেটিই একমাত্র অ্যাডমিন হবে।
 *
 * লোকাল (JSON) রেপো: সার্ভার বন্ধ করে `rm -rf .data` — পরের রিকোয়েস্টে সিড থেকে আবার তৈরি হয়।
 */
import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL || ''
if (!url) {
  console.error('❌ DATABASE_URL সেট করা নেই।')
  console.error('   Neon:   DATABASE_URL="postgresql://..." npm run reset:admin -- --yes')
  console.error('   লোকাল:  সার্ভার বন্ধ করে `rm -rf .data`')
  process.exit(1)
}
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error('❌ DATABASE_URL সঠিক নয় — postgresql:// দিয়ে শুরু হতে হবে।')
  process.exit(1)
}
if (!process.argv.includes('--yes')) {
  console.error('⚠️ এটি সব অ্যাডমিন অ্যাকাউন্ট মুছে ফেলবে (পোস্ট/প্রজাতি অক্ষত থাকবে)।')
  console.error('   নিশ্চিত হলে চালান:  npm run reset:admin -- --yes')
  process.exit(1)
}

const sql = neon(url)
console.log(`🔌 Neon-এ সংযোগ হচ্ছে… (${url.replace(/\/\/[^@]*@/, '//***@')})`)

try {
  const admins = await sql`
    select id, username, email, role
    from users
    where role in ('admin', 'super_admin', 'editor')
    order by created_at
  `

  if (!admins.length) {
    console.log('ℹ️ কোনো অ্যাডমিন অ্যাকাউন্ট নেই — /setup ইতিমধ্যে খোলা।')
  } else {
    console.log(`🗑️ ${admins.length}টি অ্যাডমিন অ্যাকাউন্ট মোছা হচ্ছে:`)
    for (const a of admins) console.log(`   • @${a.username} <${a.email || '—'}> (${a.role})`)

    for (const a of admins) {
      // পোস্ট/কমেন্ট থেকে যায়; শুধু লেখক-সংযোগ ও ফলো রেকর্ড পরিষ্কার করা হয়
      try {
        await sql`update posts set author_id = null where author_id = ${a.id}`
      } catch (e) {
        console.warn(`   (পোস্টের author_id পরিষ্কার করা যায়নি: ${e?.message || e})`)
      }
      try {
        await sql`delete from follows where user_id = ${a.id} or follower_key = ${a.id}`
      } catch (e) {
        console.warn(`   (ফলো রেকর্ড পরিষ্কার করা যায়নি: ${e?.message || e})`)
      }
      await sql`delete from users where id = ${a.id}`
    }
    console.log(`✅ ${admins.length}টি অ্যাডমিন অ্যাকাউন্ট মুছে ফেলা হয়েছে।`)
  }

  await sql`create unique index if not exists users_single_admin_idx on users (role) where role = 'admin'`
  console.log('✅ একক-অ্যাডমিন ইনডেক্স প্রস্তুত।')
  console.log('\nএখন সাইটে /setup খুলে নতুন অ্যাডমিনের ইমেইল ও পাসওয়ার্ড দিন — সেটিই একমাত্র অ্যাডমিন হবে।')
} catch (e) {
  console.error('❌ রিসেট ব্যর্থ:', e?.message || e)
  process.exit(1)
}
