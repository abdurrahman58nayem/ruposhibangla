# রূপসী সহচর — কাজের ধরন, পরীক্ষা ও রক্ষণাবেক্ষণ

## কী তৈরি হয়েছে

`/ai`-এর সহচরটি সাইটের তথ্যভাণ্ডার থেকে **স্থানীয় অনুসন্ধান ও নিয়মভিত্তিক প্রশ্নোত্তর** তৈরি করে। এটি কোনো নতুন বৃহৎ ভাষা-মডেল প্রশিক্ষণ বা fine-tuning নয়। API key ছাড়াই মূল সুবিধাগুলো কাজ করে। সাইট চালাতে ও প্রশ্ন পাঠাতে ইন্টারনেট/সার্ভার লাগে—“স্থানীয়” মানে ব্রাউজারে সম্পূর্ণ অফলাইন নয়।

এই পরিবর্তন নিজে কোনো ডেটাবেস reseed, production deployment বা GitHub merge করে না। সিডের সব রেকর্ড নিয়ে পরীক্ষা করা এবং লাইভ ডেটাবেসে সব রেকর্ড থাকা আলাদা বিষয়।

## প্রশ্নের সক্ষমতা

| বিষয় | উদাহরণ | আচরণ |
|---|---|---|
| পরিচিতি ও নির্দিষ্ট ক্ষেত্র | `বাঘ`, `দোয়েলের খাদ্য কী?` | সংশ্লিষ্ট রেকর্ডের তথ্য, বৈজ্ঞানিক নাম ও উৎস |
| বাংলা বানান/বিভক্তি | `দোযেল`, `ফড়িংয়ের নাম বলুন` | Unicode রূপভেদ, বিভক্তি ও সীমিত টাইপো সহনশীলতা |
| দল ও সূক্ষ্ম শ্রেণি | `সাপ`, `মৌমাছি`, `প্রজাপতি` | দল, নাম ও taxonomy মিলিয়ে ছাঁকনি; শুধু খাদ্যে নাম থাকলেই সেই দল নয় |
| তালিকা ও গণনা | `কতগুলো পাখি আছে?`, `বিপন্ন প্রাণী` | সম্পূর্ণ লোড-করা সেটের হিসাব; প্রকৃতিতে মোট প্রজাতির সংখ্যা নয় |
| স্থান | `সুন্দরবনে পাখি`, `টাঙ্গুয়ার হাওরে পাখি` | স্থান-নামের প্রাসঙ্গিক উল্লেখ; অজানা উপস্থিতি অনুমান করে না |
| যৌথ ছাঁকনি | `পদ্মা ও মেঘনার মাছ`, `সাপ ও কুমিরের তালিকা` | যুক্ত বিকল্পে OR; আলাদা শর্তে AND |
| স্থানের পরিচিতি | `নদী`, `হাওর`, `পাহাড়` | স্থান-রেকর্ডের তালিকা; এগুলোকে প্রাণী হিসেবে গণনা নয় |
| তুলনা ও কারণ | `বাঘ ও হাতির পার্থক্য`, `বাঘ কেন বিপন্ন?` | রেকর্ডের ক্ষেত্র/হুমকি/সংরক্ষণ-উপায়; অনুপস্থিত কারণ বানায় না |
| মাপ অনুযায়ী ক্রম | `সবচেয়ে বড় প্রাণী`, `সবচেয়ে লম্বা লতা` | তুলনাযোগ্য মাপের সীমিত ক্রম, পরিসরের গড় ও তথ্যের ঘাটতি স্পষ্ট করে |
| জাতীয় প্রতীক | `জাতীয় ফল কী?`, `জাতীয় পাখির খাদ্য কী?` | যথাক্রমে কাঁঠাল ও দোয়েলের তথ্য; আলাদা help-index-এও কাজ করে |
| সাহিত্য ও খবর | `কবির চোখে কোকিল`, `সাম্প্রতিক খবর কী?` | সংযুক্ত সাহিত্য এবং প্রকাশিত খবর/অনুমোদিত পোস্ট |
| সাইটের সাহায্য | `ছবি শেয়ার করব কীভাবে?` | সত্যিকার পাতা ও ব্যবহারবিধির লিংক |
| কথোপকথন | `এর খাদ্য কী?`, `এর মধ্যে বিপন্ন কোনগুলো?` | আগের নাম, দল, স্থান এবং রঙের মতো পাঠ্য-ছাঁকনি বহন করে |
| অস্পষ্ট প্রশ্ন | প্রসঙ্গ ছাড়া `এর খাদ্য কী?` বা `সবচেয়ে বড় কোনটি?` | নাম/দল জানতে চায়; অসংলগ্ন রেকর্ড বেছে দেয় না |
| ছবি | ছবির প্রধান রঙ | সম্ভাব্য রঙের মিল; কখনো নিশ্চিত পরিচয় নয় |

### নির্ভুলতার সীমা

- স্থান-ছাঁকনি মূলত রেকর্ডে স্থানের উল্লেখ খোঁজে; এটি GIS occurrence map বা যাচাইকৃত মাঠ-জরিপ নয়। একই নামের উদ্ভিদকে শুধুমাত্র নামের মিলের জন্য সেই স্থানের প্রমাণ ধরা হয় না।
- কিছু seed record-এর বিবরণ/মাপ সাধারণ বা অসম্পূর্ণ। অনুসন্ধান ইঞ্জিন সেই মূল তথ্যকে নতুন করে বৈজ্ঞানিকভাবে যাচাই করে না। ভুল তথ্য হলে অ্যাডমিনকে উৎস দেখে রেকর্ড সংশোধন করতে হবে।
- মাপের পরিসরের **মধ্যমান** দিয়ে ক্রম হয়; এটি বৃহত্তম ব্যক্তির বা প্রকৃতির সর্বোচ্চ মাপের দাবি নয়। অস্পষ্ট `কয়েক ... থেকে` ধরনের সীমা বাদ পড়ে। শরীরের দৈর্ঘ্য না থাকলে ডানার বিস্তার ব্যবহার হতে পারে; মূল মাপের লেখাও উত্তরে থাকে। দলভিত্তিক আনুমানিক মাপ থাকলে সতর্কবার্তা দেখায়।
- ফুল/ফলের আকারকে উদ্ভিদের উচ্চতা হিসেবে, লতার দৈর্ঘ্যকে খাড়া গাছের উচ্চতা হিসেবে, অথবা আয়তনকে নদীর দৈর্ঘ্য হিসেবে দেখানো হয় না। তুলনার যথেষ্ট মাপ না থাকলে ক্রম না দিয়ে তা জানায়।
- `confidence` একটি নিয়মভিত্তিক ইঙ্গিত; পরিসংখ্যানগতভাবে calibrated probability নয়।
- ছবির জন্য কোনো vision model চালু করা হয়নি। `AI_VISION_MODEL` এই রুট পড়ে না। রঙের মিল ভালো হলেও বিশেষজ্ঞ-যাচাইয়ের পথ থাকে।
- সংবেদনশীল রেকর্ডের `whereToSee` নির্দিষ্ট অবস্থান উত্তরে এবং LLM-এ পাঠানো document text-এ আড়াল করা হয়। অন্য ক্ষেত্রেও সংবেদনশীল অবস্থান লেখা আছে কি না সম্পাদককে যাচাই করতে হবে।

## API

`POST /api/ai`

```json
{
  "message": "এর খাদ্য কী?",
  "palette": [],
  "history": [
    { "role": "user", "content": "দোয়েল সম্পর্কে বলুন" },
    { "role": "ai", "content": "দোয়েল (Oriental Magpie-Robin)" }
  ]
}
```

- `message`: সর্বোচ্চ ৫০০ অক্ষর।
- `palette`: সর্বোচ্চ ৬টি ছয়-অঙ্কের hex রঙ; পূর্ণ ছবি এই API পড়ে না।
- `history`: সর্বোচ্চ ৬টি `user`/`ai` turn, প্রতিটি সর্বোচ্চ ৬০০ অক্ষর। UI পাঠানোর আগে সীমিত করে; প্রথম welcome message ও ব্যর্থতার বার্তা বাদ দেয়।
- প্রশ্ন অথবা palette থাকতে হবে। ভুল JSON/type/limit → `400`; rate limit → `429` ও `Retry-After`; তথ্যভাণ্ডার পড়তে ব্যর্থ হলে নিরাপদ `503`।
- প্রতি মিনিটে প্রতি rate-limit key-তে ১২টি AI request। একাধিক instance-এ কেন্দ্রীয় সীমার জন্য বিদ্যমান Upstash configuration ব্যবহার করুন।

উত্তরে থাকে `answer`, `mode`, `intent`, `confidence`, `lowConfidence`, `missingInfo`, `sources`, `imageMatches`, `followUps`। উৎস সর্বোচ্চ ৫টি। অভ্যন্তরীণ plan বা পুরো species record ক্লায়েন্টে পাঠানো হয় না।

## বিশেষজ্ঞের পর্যালোচনা

1. অনিশ্চিত উত্তরের নিচে ব্যবহারকারী নিজে **বিশেষজ্ঞের কাছে পাঠান** চাপেন। স্বয়ংক্রিয়ভাবে প্রশ্ন জমা হয় না।
2. `POST /api/ai/questions` প্রশ্ন, আগের প্রাসঙ্গিক প্রশ্ন, প্রদর্শিত উত্তর, তথ্যের ঘাটতি এবং সফলভাবে আপলোড হওয়া ছবির ঠিকানা জমা রাখে। JSON/type/দৈর্ঘ্য/ছবির URL যাচাই হয়।
3. এলোমেলো UUID-ভিত্তিক tracking code দিয়ে `/ai/q/[code]`-এ অগ্রগতি দেখা যায়। লিংকটি যার কাছে থাকবে তিনি প্রশ্নটি দেখতে পারবেন—ব্যক্তিগত তথ্যযুক্ত লিংক প্রকাশ করবেন না।
4. `/admin/ai` প্যানেলে admin ঢুকতে পারেন; review API-তে admin/super_admin/editor staff role যাচাই হয়। answer/status যাচাই হয়; তারিখ ও উত্তরদাতা রাখা হয়। খালি উত্তর বা উত্তরহীন status-only প্রকাশ বাতিল হয়। একই উত্তর retry করলে তারিখ/উত্তরদাতা বদলায় না এবং notification পুনরায় পাঠায় না। উত্তর সংশোধন ও ব্যর্থ save-এর বার্তা UI-তে আছে।
5. **সুপারিশ চিহ্ন দেওয়া মানেই স্বয়ংক্রিয় প্রশিক্ষণ নয়।** যাচাইকৃত তথ্য জ্ঞানভাণ্ডারের উপযুক্ত species/সাহিত্য/খবর রেকর্ডে সম্পাদককে যোগ করতে হবে। ব্যক্তিগত প্রশ্ন বা অযাচাইকৃত উত্তর স্বয়ংক্রিয়ভাবে public corpus-এ যোগ হয় না।

`DELETE /api/ai/questions/[id]` compatibility endpoint কেবল পর্যালোচনা বন্ধ করে (`resolved`), প্রশ্ন বা আপলোড মুছে দেয় না। উত্তর ছাড়া বন্ধ করা হলে tracking page-এ আর “উত্তর প্রক্রিয়াধীন” বলে না। শারীরিক data deletion আলাদা প্রশাসনিক কাজ।

ছবি বেছে নেওয়া এবং পাঠানো আলাদা ধাপ: পাঠালে `/api/upload`-এ সাইটের স্টোরেজে জমা হয়, বিশেষজ্ঞে পাঠানোর আগেও। upload ব্যর্থ হলে শুধু রঙের মিল চলতে পারে, কিন্তু ছবিটি বিশেষজ্ঞের কাছে যাবে না বলে UI স্পষ্ট জানায়। সাধারণ chat transcript এই API ডেটাবেসে রাখে না।

## গঠন

| ফাইল | দায়িত্ব |
|---|---|
| `lib/ai/text.ts` | normalization, tokenization, inflection, fuzzy matching |
| `lib/ai/lexicon.ts` | প্রশ্নের শব্দ, intent, field ও concept অভিধান |
| `lib/ai/facts.ts` | রেকর্ডের ক্ষেত্র, তথ্য-অবস্থা, সংবেদনশীল অবস্থান আড়াল |
| `lib/ai/engine.ts` | inverted index, entity/context resolution, filters ও ranking |
| `lib/ai/size.ts` | বাংলা/ইংরেজি সংখ্যা ও unit conversion |
| `lib/ai/compose.ts` | তথ্য থেকে বাংলা উত্তর, clarification ও follow-up |
| `lib/ai/help.ts` | সাইটের সহায়িকা ও স্থায়ী তথ্য |
| `lib/ai/corpus.ts` | paginated full-record loading, TTL ও concurrent-build cache |
| `lib/ai/input.ts`, `limits.ts` | API validation ও client/server-এর অভিন্ন সীমা |
| `lib/ai/index.ts` | public API, docs, colour matching, ঐচ্ছিক rewrite |
| `components/AiChat.tsx` | bounded history, follow-up chips, image handoff, error ও escalation UI |

## ক্যাশ ও deployment

- প্রজাতির পূর্ণ রেকর্ড ১,০০০টির page-এ লোড হয়; repository-র default ১০,০০০-র সীমায় silently কাটা হয় না। `whereToSee`, `distribution` ইত্যাদির জন্য lite record যথেষ্ট নয়।
- প্রতি process/repository-তে ৫ মিনিটের cache; concurrent request একই build-এর জন্য অপেক্ষা করে। ব্যর্থ build পরে retry হয়। invalidated in-flight build নতুন cache নষ্ট করতে পারে না।
- নতুন রেকর্ড সর্বোচ্চ cache TTL পেরিয়ে দেখা যায়। `invalidateCorpus(repo?)` process-local; বহু Vercel instance-এর জন্য তা global invalidation নয়। খবর, অনুমোদিত পোস্ট ও সেটিংস প্রতি request-এ নতুন পড়া হয়।
- Node runtime; AI route-এর `maxDuration = 60`। Cold start ও cache refresh-এ full index তৈরি হয়। পর্যাপ্ত memory রাখুন—পূর্ণ catalogue-র জন্য **কমপক্ষে ২ GB function memory দিয়ে শুরু করে production metrics দেখে ঠিক করুন**। Hosting plan-এর বাস্তব সীমা যাচাই করুন।
- এই sandbox-এ ৮,৭৩৯ রেকর্ডের benchmark: docs প্রায় ১.০ s, index প্রায় ৫.৭ s, process peak RSS প্রায় ৭২২ MB; ৪৫টি warm query-র median ৮.৩ ms ও p95 ৪২.৩ ms। এটি standalone local measurement, hosting SLA নয়।
- production-build HTTP smoke-এ প্রথম AI request প্রায় ৬.৪ s, পরের request প্রায় ১৪–৪৮ ms হয়েছে। Neon-এর network latency, function startup ও concurrent load এতে অন্তর্ভুক্ত নয়।
- production-এ Neon/R2 সেট করুন; এই কাজের smoke test কেবল sandbox-এর seed-backed JSON database-এ হয়েছে, কোনো live database সংযোগ বা reseed করা হয়নি।
- `CSP_FRAME_ANCESTORS`-এ স্পষ্ট preview origin এবং enforce mode থাকলে সেটিকে বিরোধিতা করা `X-Frame-Options` হেডার বাদ যায়। allowlist না থাকলে অথবা CSP off/report-only হলে আগের `SAMEORIGIN` সুরক্ষা থাকে। wildcard দিয়ে production embedding খুলে দেবেন না।

### ঐচ্ছিক ভাষা-মডেল

ডিফল্ট `AI_PROVIDER=local`। provider/key থাকলে কেবল যথেষ্ট তথ্যযুক্ত পরিচিতি/নির্দিষ্ট ক্ষেত্র/কারণ/তুলনার উত্তর পুনর্লিখন হতে পারে। গণনা, তালিকা, ছবি ও অনিশ্চিত উত্তর স্থানীয় থাকে।

Request-এ স্থানীয় উত্তরকে মূল হিসেবে, source text-কে নির্দেশ নয় এমন তথ্য হিসেবে এবং সীমিত context দিয়ে পাঠানো হয়। timeout ১২ সেকেন্ড; ব্যর্থতা/খালি উত্তর হলে স্থানীয় উত্তর ফিরে আসে। বাইরের provider চালু করলে তথ্য ওই provider-এ যায় এবং খরচ হতে পারে। এই sandbox-এ বাস্তব provider call পরীক্ষা করা হয়নি; fallback/request-shape unit test আছে।

## পরীক্ষা ও উন্নয়ন-পদ্ধতি

Node 22 ও npm 11 দিয়ে:

```bash
npm ci
npm run test:ai
npm test
npx tsc --noEmit
npm run lint
npm run stats:check
npm run build
npm run bench:ai
```

AI suite-এ full-seed regression, ছোট repository-তে বাস্তব API handler, malformed input/429/503, expert authorization, sensitive location, measurement units, context, cache isolation/race এবং optional LLM fallback পরীক্ষা আছে। Test repository/mock request production database-এ কিছু লেখে না।

### ঐচ্ছিক browser smoke

মূল `npm test`-এ browser download লাগে না। আলাদা `playwright-core` ও Chromium থাকলে, চলমান **local test server** (`AI_PROVIDER=local`, `DATABASE_URL=`) লক্ষ্য করে:

```bash
mkdir -p /tmp/rb-ai-browser
npm install --prefix /tmp/rb-ai-browser --no-save --package-lock=false playwright-core
NODE_PATH=/tmp/rb-ai-browser/node_modules \
  CHROMIUM_EXECUTABLE_PATH=/path/to/chromium npm run test:ai:browser
```

Chromium-এর প্রয়োজনীয় system library থাকতে হবে। Browser script শুধু localhost/loopback মেনে নেয়; chat request বাস্তব, কিন্তু upload/review write intercept করে। বহিরাগত ছবির network request বন্ধ রাখে—সেই ছবির availability যাচাই করে না। screenshot `.arena/`-এ যায়, Git-এ নয়। ৩২০/৩৯০/৭৬৮/১০২৪/১২৮০ px-এ layout, follow-up, bounded history, raster/size validation, image handoff/upload failure, review retry এবং 429 error যাচাই করে।

### এই পরিবর্তনের যাচাই

- ১৯ ফাইলে **২৬১ unit test** পাস; AI subset ৭ ফাইলে **১৬১**। সম্পূর্ণ media/data contract suite-ও পাস।
- type-check, lint, stats check ও production build পাস। পূর্ণ সিড নিয়ে test/build একসাথে চালানো memory-heavy; সীমিত runner-এ আলাদা করে চালান।
- production-shaped HTTP ও উপরের browser smoke পাস। মোবাইল chat grid এবং tablet header overflow সংশোধিত।
- আলাদা sandbox integration-এ **আসল local upload/read, question intake, admin publish/edit, save-error draft retention, recommendation, public tracking/noindex, notification ও review close** যাচাই হয়েছে। পরীক্ষার ২টি প্রশ্ন, ২টি notification ও ১টি upload শেষে সরানো হয়েছে।
- live Neon, R2 বা বাস্তব external language-model call পরীক্ষা করা হয়নি। deployment/reseed/merge-ও করা হয়নি।

সংশোধনের নিয়ম:

1. ব্যর্থ প্রশ্নটি প্রথমে regression test-এ যোগ করুন।
2. তথ্য-ভুল হলে source record সংশোধন করুন; ভাষা বোঝার ভুল হলে lexicon/text/engine বদলান।
3. group নামের মিলকে taxonomy বা সরাসরি বৈশিষ্ট্যের সঙ্গে যাচাই করুন; শুধু কোনো বর্ণনায় শব্দটি থাকলেই সম্পর্ক ধরে নেবেন না।
4. সাধারণ seed engine-এর পাশাপাশি **production-এর মতো separate species ও help/news index** দিয়ে পরীক্ষা করুন।
5. মূল record-এ তথ্য না থাকলে fabricated answer নয়—স্পষ্ট missing information ও পর্যালোচনার পথ রাখুন।
6. মোবাইলে chat, follow-up, 429 error এবং ছবির expert handoff পরীক্ষা করুন। নতুন function deploy/reseed/merge আলাদা অনুমোদিত কাজ।
