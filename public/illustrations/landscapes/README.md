# Landscape illustrations — not photographs of named places

## Temporary landscape placeholders

`river-placeholder.jpg`, `forest-placeholder.jpg` and `hills-placeholder.jpg` are AI-generated generic
illustrative stand-ins for the homepage's river, forest, and hill cards. They are not documentary
photographs of named places. Replace the files with your own or properly licensed location photos when
they are ready; the paths are listed in `PLACE_HIGHLIGHTS` in `app/page.tsx`.

## Place illustrations (from 2026-12-18)

Three more files in this folder are illustrations made for one named place each:

| File | Place | What the picture shows |
|---|---|---|
| `khowai-nodi.jpg` | খোয়াই নদী | a muddy river between green hills, with a country boat |
| `satbhai-khum.jpg` | সাতভাইখুম | a waterfall in a forested gorge |
| `debota-pahar.jpg` | দেবতার পাহাড় | a forested hill slope with a rocky stream at its foot |

Each is a 1200×800 JPEG generated from a text prompt only — no photograph was supplied as input. They
are **not** photographs of these places. The prompt described the kind of scenery the place's record
describes (a hill river, a hill waterfall, a forested slope beside a rocky stream), and the scene
itself is invented. They are used because the search of 2026-12-18 found no usable free-licensed
photograph of these places. They must never be presented as documentary photographs.

`khowai-nodi` has a Wikimedia Commons category (`Khowai_River`), so its page also shows a live Commons
gallery. The other two have no Commons category; their page note says that the picture is an
illustration and not a photograph of the place.

How the site treats them:

- Each file has a credit record in `data/seed/media-illustrations.ts` (license “প্রকল্পের নিজস্ব চিত্রণ”,
  `verified: true`, note that it is not a real photograph of the place).
- The card and the gallery show a “প্রতিনিধিত্বমূলক ইলাস্ট্রেশন” badge.

When a real, freely licensed photograph becomes available, point the place's `image` at it, then delete
the illustration file and its credit record.
