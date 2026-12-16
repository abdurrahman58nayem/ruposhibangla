# Species illustrations — realistic style, still not photographs

These ten images are AI-assisted illustrations made for this project (second batch, 2026-12-10).
They were made to look like real photographs, but each one is an **illustration** of a species for
which no usable free-licensed (CC0 / CC BY / CC BY-SA) photograph could be found. They are **not**
documentary photographs of any specimen and must never be presented as such.

Every file is a 1200×800 JPEG. Each was generated from a text prompt only — no existing photograph or
illustration was supplied as input. The prompts were written from the diagnostic features recorded in
the species record and from the description in the Marine Biodiversity Portal of Bangladesh (body
shape, fin counts, colour pattern); for *Bembrops caudimacula*, which has no portal page, from
FishBase. The original renders (1376×768, one 1408×768) were scaled to 1200 px wide and placed on a
1200×800 canvas; the remaining strip is a blurred, feathered extension of the picture itself.

| File | Species | Why there was no photograph |
|---|---|---|
| `whitemouth-jack.jpg` | সাদামুখ চাঁন্দা *Uraspis uraspis* | row 387; the audit rejected the 324×137 Commons file; the second Commons file (784×452) is small, hand-held and cropped — see the note below |
| `profundus-dragonet.jpg` | প্রফান্ডাস ড্রাগনেট *Callionymus profundus* | row 402; no exact-taxon image on Commons or iNaturalist |
| `arrow-dragonet.jpg` | অ্যারো ড্রাগনেট *Callionymus sagitta* | row 403; only historical plates and scans |
| `smallhead-hairtail.jpg` | ছোটমাথা ছুরি *Eupleurogrammus muticus* | row 406; only a historical Ford plate |
| `streaked-seerfish.jpg` | স্ট্রিকড সিয়ারফিশ *Scomberomorus lineolatus* | row 422; only a public-domain drawing and historical prints |
| `whitespot-sandsmelt.jpg` | সাদাফোঁটা বাইলা মাছ *Parapercis alboguttata* | row 431; the only Commons image is 140×93 |
| `tailspot-duckbill.jpg` | চেপ্টা বাইলা *Bembrops caudimacula* | row 435; only a historical plate; no portal page |
| `two-spined-yellowtail-stargazer.jpg` | সোনালী তারামুখী *Uranoscopus cognatus* | row 438; no exact-taxon image |
| `fuscomaculatus-stargazer.jpg` | ফুসকোম্যাকুলেটাস স্টারগেজার *Uranoscopus fuscomaculatus* | row 440; no exact-taxon image |
| `guttatus-stargazer.jpg` | ফোটন মাছ *Uranoscopus guttatus* | row 441; only historical prints and unrelated figures |

“row” is the row of Supplementary Table-I in Habib & Islam (2021), *An updated checklist of Marine
Fishes of Bangladesh*, Bangladesh Journal of Fisheries 32(2): 357–367. Each species was re-checked on
2026-12-10: iNaturalist has no research-grade observation with a CC0 / CC BY / CC BY-SA photo (the
four hits for *Uraspis uraspis* are identified as *U. helvola*), and the photographs on the portal,
GBIF, Fishes of Australia and FishBase are not free-licensed.

Note on *Uraspis uraspis*: Wikimedia Commons has a real photograph, `Uraspis uraspis 2.JPG`
(Kare Kare, 784×452, CC BY-SA 3.0). It was seen only as a 250-px thumbnail: the fish is held in a
hand on a boat deck and its tail is cropped. The original file could not be downloaded in the
environment where this batch was made, and 784×452 is well below the size of the photographs the
catalogue accepts (about 1,300×900). The illustration is therefore a stand-in; when the Commons file
can be fetched, it should replace this image.

Names: five Bangla names are given by the project and are not taken from a source — প্রফান্ডাস ড্রাগনেট,
অ্যারো ড্রাগনেট, স্ট্রিকড সিয়ারফিশ, ফুসকোম্যাকুলেটাস স্টারগেজার (from the species or English name) and
চেপ্টা বাইলা (transliteration of the checklist's “Chepta bailla”). The other five come from the portal.

How the site treats them:

- Each file has a credit record in `data/seed/media-illustrations.ts`
  (license “প্রকল্পের নিজস্ব চিত্রণ”, `verified: true`, note that it is not a real photograph).
- The species card shows an “AI-চিত্রণ · প্রকৃত ছবি নয়” badge, search suggestions show the same label,
  and the species page shows a note saying that the picture is not a photograph of a specimen.

When a real, freely licensed photograph becomes available, point the species' `image` at it,
then delete the illustration file and its credit record.
