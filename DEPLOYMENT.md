# ডিপ্লয়মেন্ট গাইড — Vercel + Neon + Cloudflare R2

এই প্রজেক্টটি GitHub → Vercel দিয়ে লাইভ করা যায়। নিচের ধাপগুলো অনুসরণ করুন।

---

## ০) মার্জ করার পর লাইভ করতে — ১০টি ধাপ (এই অংশটি আগে পড়ুন)

1. **main-এ মার্জ** — PR মার্জ হলে GitHub Actions-এ `CI` (Vitest + চুক্তি-পরীক্ষা + tsc + lint + build) চলবে; সবুজ হলে এগোন।
2. **GitHub-এ Neon সিক্রেট** — রিপো → *Settings → Secrets and variables → Actions → New repository secret*
   → Name: `DATABASE_URL`, Value: Neon-এর pooled connection string।
3. **টেবিল তৈরি** — *Actions → “Migrate (Neon)” → Run workflow*।
   টিক দিন **Reseed** ও `site_url`-এ লাইভ ঠিকানা দিন (যেমন `https://ruposhibangla.org`)।
   এতে `db/schema.sql`-এর সব টেবিল (ও পুরোনো ডেটাবেজের জন্য হালনাগাদ কলাম) তৈরি হবে এবং ১৪৫১টি রেকর্ডের তথ্য বসবে।
   (সিড বাড়লে নতুন রেকর্ডগুলো অ্যাপ চালু হওয়ার সময় নিজে থেকেই যোগ হয় — দেখুন `docs/SEED-SYNC.md`)
   > এরপর থেকে `db/schema.sql` বদলালে `main`-এ পুশ করলেই মাইগ্রেশন আপনি-থেকেই চলে।
4. **Vercel-এ Environment Variables** —
   `DATABASE_URL` · `AUTH_SECRET` (`openssl rand -base64 32`) · `NEXT_PUBLIC_SITE_URL`।
   (অ্যাডমিনের জন্য কোনো env লাগে না — প্রথম অ্যাকাউন্ট `/setup` পাতায় তৈরি হয়।)
   ঐচ্ছিক: `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` — একাধিক সার্ভারলেস ইনস্ট্যান্সে
   রেট-লিমিট কেন্দ্রীয় করতে (না দিলে ইন-মেমোরি, যা একক ইনস্ট্যান্সে ঠিক আছে)।
5. **Redeploy** — Vercel → *Deployments → ⋯ → Redeploy* (env যোগের পরে অবশ্যই)।
6. **প্রথম অ্যাডমিন** — সাইট খুলে `/setup`-এ ইমেইল ও পাসওয়ার্ড দিন; এটিই একমাত্র অ্যাডমিন।
   (একবারই কাজ করে — সাইটের ঠিকানা কাউকে দেওয়ার আগেই সেরে নিন। পাসওয়ার্ড scrypt-হ্যাশ করা থাকে।)
7. **সাথে সাথে পাসওয়ার্ড বদলুন** — `/admin/account` → নাম, ইমেইল ও পাসওয়ার্ড বদলানো যায়।
8. **R2 যুক্ত করুন** — `/admin/media` → *Cloudflare R2 সংযোগ* → Account ID, Bucket, Access Key, Secret
   বসিয়ে **“সংযোগ পরীক্ষা”** চাপুন। (Vercel env-এ `R2_*` দিলেও হয় — তখন env-ই কার্যকর থাকে।)
9. **লোগো ও সাইট পরিচয়** — `/admin/settings` → লোগো আপলোড (বর্গাকার PNG/SVG, ন্যূনতম ২৫৬×২৫৬),
   সাইটের নাম, ট্যাগলাইন, হেডার নোটিশ, সোশ্যাল লিংক।
10. **শেষ যাচাই** — `/admin` (ড্যাশবোর্ডের সংখ্যা সব ডেটাবেজ থেকে আসে) · `/admin/coverage` (কভারেজ) ·
    `/admin/users` (রূপসী বাংলা চ্যানেলে ব্লু টিক আছে কিনা) · `/sitemap.xml` · `/robots.txt`।

> ⚠️ Vercel-এর সার্ভারলেস পরিবেশে ফাইল-সিস্টেমে লেখা যায় না — প্রোডাকশনে **Neon ও R2 ব্যবহার করবেনই**।

---

## ১) রিপোজিটরি

```bash
git clone <আপনার-রিপো-লিংক>
cd ruposhibangla
npm install
npm run dev   # http://localhost:3000 — লোকাল JSON দিয়েই চলবে
```

GitHub-এ পুশ করুন:

```bash
git add -A
git commit -m "রূপসী বাংলা — প্রথম সংস্করণ"
git push origin main
```

---

## ২) Neon ডেটাবেজ (এডমিন প্যানেলের ডেটা)

1. https://neon.tech → নতুন প্রজেক্ট → **Connection string** কপি করুন (Pooled connection)
2. Vercel প্রজেক্ট → **Settings → Environment Variables** → যোগ করুন:

| Key | Value |
|---|---|
| `DATABASE_URL` | `postgresql://user:pass@ep-xxx.region.aws.neon.tech/ruposhibangla?sslmode=require` |
| `AUTH_SECRET` | লম্বা র‍্যান্ডম স্ট্রিং — কমপক্ষে ৩২ অক্ষর (`openssl rand -base64 32`)। না দিলে সেশন-কী `DATABASE_URL` থেকে তৈরি হয় |
| `NEXT_PUBLIC_SITE_URL` | `https://আপনার-ডোমেইন` — পাসওয়ার্ড রিসেট লিংকও এই ঠিকানায় তৈরি হয় |
| `SETUP_TOKEN` | (ঐচ্ছিক) দিলে `/setup` ফর্মে এই টোকেন দিতে হবে — সাইট প্রকাশের পর কেউ যেন অ্যাডমিন হতে না পারে |

3. টেবিল তৈরির **দুটি উপায়** — যেকোনো একটি:
   - **GitHub Workflow (সুপারিশকৃত):** রিপো → *Settings → Secrets → Actions* → `DATABASE_URL` যোগ করুন,
     তারপর *Actions → Migrate (Neon) → Run workflow*। স্কিমার উৎস `db/schema.sql` (১৭টি টেবিল)।
   - **অ্যাডমিন প্যানেল:** `/admin` → **“টেবিল তৈরি”** → এরপর **“প্রজাতির তথ্য বসানো”**।
4. লোকালে/টার্মিনালে: `DATABASE_URL="..." node scripts/migrate.mjs` (যোগ করতে পারেন `--reseed`)

> চাইলে `db/schema.sql` ফাইলটি সরাসরি Neon SQL Editor-এ রান করতেও পারেন।

---

## ৩) Cloudflare R2 (ছবি ও ভিডিও স্টোরেজ)

1. Cloudflare Dashboard → **R2 → Create bucket** (যেমন: `ruposhibangla`)
2. বাকেটে **Public access** চালু করুন (r2.dev URL) অথবা কাস্টম ডোমেইন যুক্ত করুন
3. **Manage R2 API Tokens → Create API token** (Object Read & Write)
4. Vercel Environment Variables:

| Key | Value |
|---|---|
| `R2_ACCOUNT_ID` | Cloudflare অ্যাকাউন্ট আইডি |
| `R2_ACCESS_KEY_ID` | R2 Access Key |
| `R2_SECRET_ACCESS_KEY` | R2 Secret Key |
| `R2_BUCKET_NAME` | `ruposhibangla` |
| `R2_PUBLIC_URL` | `https://pub-xxxx.r2.dev` |

এগুলো সেট থাকলে প্রতিটি আপলোড সরাসরি R2-তে যাবে; লিঙ্কও R2-এরই তৈরি হবে।
সেট না থাকলে অ্যাপটি `public/uploads`-এ জমা করে (শুধু লোকাল/ডেমোর জন্য)।

**R2 CORS (দরকার হলে):**

```json
[
  {
    "AllowedOrigins": ["https://আপনার-ডোমেইন", "http://localhost:3000"],
    "AllowedMethods": ["GET", "PUT", "POST"],
    "AllowedHeaders": ["*"]
  }
]
```

---

## ৪) Vercel-এ ডিপ্লয়

1. https://vercel.com → **Add New → Project** → GitHub রিপো ইম্পোর্ট
2. Framework: **Next.js** (অটো ডিটেক্ট)
3. Environment Variables বসান (উপরের টেবিল)
4. **Deploy**

Vercel-এর সার্ভারলেস পরিবেশে ফাইল-সিস্টেম লেখা যায় না — তাই প্রোডাকশনে **অবশ্যই** Neon ও R2 ব্যবহার করুন।

---

## ৫) এআই সহচর — স্থানীয় অনুসন্ধান ও ঐচ্ছিক পুনর্লিখন

ডিফল্ট `AI_PROVIDER=local`—কোনো ভাষা-মডেলের API key ছাড়াই সাইটের তথ্যভাণ্ডার থেকে উত্তর তৈরি হয়। এটি ব্রাউজারে সম্পূর্ণ অফলাইন নয়; সাইটের সার্ভার ও ইন্টারনেট সংযোগ লাগে।

| Key | Value |
|---|---|
| `AI_PROVIDER` | `local` (ডিফল্ট) / `openai` / `openrouter` / `gemini` |
| `AI_API_KEY` | শুধু ঐচ্ছিক বাইরের provider ব্যবহার করলে লাগে |
| `AI_MODEL` | নির্বাচিত provider-এর উপযুক্ত model ID |

Provider চালু থাকলে কিছু পরিচিতি/ক্ষেত্রভিত্তিক উত্তর পুনর্লিখন হয়; তালিকা, গণনা, ছবি ও অনিশ্চিত উত্তর স্থানীয় থাকে। পুনর্লিখনে timeout বা ব্যর্থতা হলে স্থানীয় উত্তর ফেরত আসে। বাইরের provider ব্যবহার করলে প্রশ্ন ও নির্বাচিত প্রসঙ্গ সেখানে যায়; খরচ ও গোপনীয়তার শর্ত যাচাই করুন।

**ছবি:** বর্তমানে শুধু প্রধান রঙের মিল দেখায়—নিশ্চিত শনাক্তকরণ নয়। `AI_VISION_MODEL` সেট করলেই vision analysis চালু হয় না; এই রুট সেটি ব্যবহার করে না।

**সার্ভারের মাপ:** পূর্ণ রেকর্ডের index প্রতি process-এ ৫ মিনিট cache থাকে; প্রথম request ও cache refresh তুলনামূলক ভারী। পূর্ণ catalogue-র জন্য অন্তত ২ GB function memory দিয়ে শুরু করে production metrics যাচাই করুন। রুটের `maxDuration` ৬০ সেকেন্ড; hosting plan এই সময় অনুমোদন করে কি না দেখুন।

সক্ষমতা, সীমা, API, বিশেষজ্ঞের workflow, benchmark ও পরীক্ষার বিস্তারিত: [এআই সহচর পরিচালনা](docs/AI-COMPANION.md)।

---

## ৬) ডোমেইন ও SEO

- ডোমেইন যুক্ত করুন: `ruposhibangla.org` / `.com` / `.bd`
- `NEXT_PUBLIC_SITE_URL` সঠিকভাবে সেট করুন (sitemap ও canonical লিংক এর ওপর নির্ভরশীল)
- `/sitemap.xml` ও `/robots.txt` অটোমেটিক তৈরি হয়
- Google Search Console-এ sitemap সাবমিট করুন
- প্রতি প্রজাতির পাতায় JSON-LD (`Animal`/`Plant`) স্ট্রাকচার্ড ডেটা আছে

---

## ৭) ডিপ্লয়ের পর প্রথম কাজ

1. `/setup` → ইমেইল ও পাসওয়ার্ড দিন — এটিই একমাত্র অ্যাডমিন অ্যাকাউন্ট (একবারই কাজ করে)
2. `/admin/account` → **পাসওয়ার্ড বদলুন**
3. `/admin/media` → R2 সংযোগ যুক্ত করুন (Account ID, Bucket, Access/Secret Key → “সংযোগ পরীক্ষা”)
4. `/admin/settings` → সাইটের নাম, **লোগো আপলোড**, হেডার নোটিশ, সোশ্যাল লিংক
5. `/admin/users` → রূপসী বাংলা চ্যানেলে ব্লু টিক নিশ্চিত করুন
6. `/admin/species` → নতুন প্রজাতি যোগ / বিদ্যমান তথ্য হালনাগাদ (CSV/JSON আমদানি-রপ্তানিও আছে)
7. `/admin/news` → প্রথম খবর প্রকাশ

---

## ৮) (ঐচ্ছিক) পাসওয়ার্ড রিসেট ইমেইল

“পাসওয়ার্ড ভুলে গেছেন?” ফিচারটি কাজ করতে একটি ইমেইল সার্ভিস লাগে। কোনো সার্ভিস না দিলে
রিসেট বন্ধ থাকে (পাতায় স্পষ্ট বার্তা দেখায়) — বাকি সাইট স্বাভাবিকভাবে চলে।

| Key | Value |
|---|---|
| `EMAIL_PROVIDER` | `resend` বা `brevo` (খালি রাখলে কী থাকলে সেটি বেছে নেয়) |
| `RESEND_API_KEY` | https://resend.com → API Keys (ফ্রি টিয়ার: দিনে ১০০ ইমেইল) |
| `BREVO_API_KEY` | https://brevo.com → SMTP & API → API Keys (ফ্রি টিয়ার: দিনে ৩০০ ইমেইল) |
| `EMAIL_FROM` | `Ruposhi Bangla <noreply@আপনার-ডোমেইন>` — ডোমেইনটি প্রোভাইডারে যাচাই করা থাকতে হবে |

নিরাপত্তা: লিংক ৩০ মিনিট কার্যকর ও একবারই ব্যবহারযোগ্য; ডেটাবেজে টোকেনের শুধু SHA-256 হ্যাশ থাকে;
নতুন লিংক চাইলে পুরোনোটি বাতিল হয়; ইমেইল আছে কি না তা কখনো বাইরে জানানো হয় না।
`EMAIL_PROVIDER=log` শুধু লোকাল পরীক্ষার জন্য (ইমেইল কনসোলে ছাপে) — প্রোডাকশনে দেবেন না।

---

## ৯) নিরাপত্তা ও গতি — যা জানা দরকার

**Content-Security-Policy (CSP):** প্রতি রিকোয়েস্টে ননস-ভিত্তিক CSP হেডার যায় (`middleware.ts`)।
ডিফল্ট `enforce`; সমস্যা হলে `CSP_MODE=report-only` দিয়ে শুধু রিপোর্ট দেখুন, `CSP_MODE=off` দিয়ে বন্ধ করুন।
সাইটকে অন্য ডোমেইনের iframe-এ দেখাতে চাইলে `CSP_FRAME_ANCESTORS="https://example.com"` দিন।

**ছবি অপ্টিমাইজার:** সব ছবি (সাইটের নিজস্ব `/seed`, `/uploads`, `/illustrations` এবং Wikimedia/R2-এর দূরের ছবি)
`/_next/image` দিয়ে পর্দার আকার অনুযায়ী ছোট WebP/AVIF-এ আসে — মোবাইলে সাধারণত ৩–৪ গুণ কম ডেটা।
অপ্টিমাইজার ব্যর্থ হলে (যেমন Vercel Hobby-র মাসিক কোটা শেষ হলে) ছবি স্বয়ংক্রিয়ভাবে মূল ফাইলে ফিরে যায়।
পুরোপুরি বন্ধ করতে `NEXT_IMAGE_UNOPTIMIZED=1`; R2-র নিজস্ব ডোমেইন বা অন্য হোস্ট যোগ করতে
`NEXT_PUBLIC_IMAGE_REMOTE_HOSTS="media.example.com,*.cdn.example.com"` (তালিকার বাইরের হোস্টের ছবি
অপ্টিমাইজ ছাড়াই সরাসরি দেখায়)।

**রেট লিমিট:** সব লেখার API, লগইন/রেজিস্ট্রেশন/রিসেট ও ভারী GET সীমিত। একাধিক সার্ভারলেস ইনস্ট্যান্সে
একই সীমা কার্যকর করতে Upstash Redis দিন (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`); না দিলে
প্রতিটি ইনস্ট্যান্স নিজে গোনে।

---

## সমস্যা সমাধান

| সমস্যা | সমাধান |
|---|---|
| “DATABASE_URL সেট করা নেই” বার্তা | Neon সংযোগ স্ট্রিং সঠিক কিনা দেখুন; Vercel-এ env যোগের পর Redeploy করুন |
| আপলোড লোকালে জমা হচ্ছে | R2-এর ৫টি env-এর সবগুলো পূরণ হয়েছে কিনা দেখুন |
| অ্যাডমিন প্যানেলে ঢুকতে পারছি না | শুধু `/setup`-এ তৈরি অ্যাকাউন্টই প্যানেলে ঢুকতে পারে; অন্য সবাই সাধারণ ব্যবহারকারী |
| ফন্ট/লেআউট এলোমেলো | ব্রাউজার ক্যাশ ক্লিয়ার করে আবার লোড করুন (ফন্ট এখন সাইটের ভেতর থেকেই লোড হয়) |
| Workflow-এ “DATABASE_URL সিক্রেট সেট করা নেই” | রিপো → *Settings → Secrets and variables → Actions* → `DATABASE_URL` যোগ করুন |
| `/admin` “অ্যাডমিন অনুমতি নেই” | অন্য অ্যাকাউন্ট দিয়ে ঢুকেছেন; অ্যাডমিন পাসওয়ার্ড ভুলে গেলে `npm run reset:admin` চালিয়ে আবার `/setup` খুলুন |
| পাসওয়ার্ড রিসেট লিংক আসে না | `EMAIL_PROVIDER` ও API কী বসেছেন কি না দেখুন; `EMAIL_FROM`-এর ডোমেইন প্রোভাইডারে যাচাই করা আছে কি না; স্প্যাম ফোল্ডার দেখুন |
| রিসেট লিংকে ক্লিক করলে “লিংকটি সঠিক নয়” | লিংক ৩০ মিনিট পরে বা একবার ব্যবহারের পরে অকেজো হয় — নতুন লিংক নিন |
| নতুন যোগ করা ছবি দেখাচ্ছে না | হোস্টটি অপ্টিমাইজারের তালিকায় না থাকলে ছবি সরাসরি লোড হয়; দ্রুত ও ছোট চাইলে `NEXT_PUBLIC_IMAGE_REMOTE_HOSTS`-এ হোস্টটি দিন |
| ব্রাউজার কনসোলে CSP এরর | `CSP_MODE=report-only` দিয়ে কোন রিসোর্স ব্লক হচ্ছে দেখুন; প্রয়োজনে `CSP_MODE=off` |
| লোগো বদলালেও দেখাচ্ছে না | `/admin/settings`-এ “সংরক্ষিত” বার্তা এসেছে কিনা দেখুন; ব্রাউজার হার্ড-রিফ্রেশ (Ctrl+Shift+R) করুন |
