# Species illustrations — realistic style, still not photographs

The first ten images here are AI-assisted illustrations made for this project (second batch,
2026-12-10); seven more were added on 2026-12-18 (see “List-1 species” below).
They were made to look like real photographs, but each one is an **illustration** of a species for
which no usable free-licensed (CC0 / CC BY / CC BY-SA) photograph could be found. They are **not**
documentary photographs of any specimen and must never be presented as such.

Every file is a 1200×800 JPEG, generated from a text prompt only — no existing photograph or
illustration was supplied as input. For the first ten, the prompts were written from the diagnostic
features recorded in the species record and from the description in the Marine Biodiversity Portal of
Bangladesh (body shape, fin counts, colour pattern); for *Bembrops caudimacula*, which has no portal
page, from FishBase. The original renders (1376×768, one 1408×768) were scaled to 1200 px wide and
placed on a 1200×800 canvas; the remaining strip is a blurred, feathered extension of the picture
itself.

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

## List-1 species (from 2026-12-18)

Seven more files were made for species added from list 1. For each of them the search of 2026-12-18
found no usable free-licensed photograph.

| File | Species | Record |
|---|---|---|
| `tera.jpg` | টেরা *Barbonymus terio* | species |
| `kakile.jpg` | কাকিলে *Acanthocobitis botia* | species |
| `tara-bain.jpg` | তারা বাইন *Macrognathus aculeatus* | species |
| `ostar.jpg` | ওস্টার *Crassostrea* | genus (no single species) |
| `tara-machh.jpg` | তারা মাছ *Asterias* | genus (no single species) |
| `octopus.jpg` | অক্টোপাস *Octopus* | genus (no single species) |
| `millipede.jpg` | মিলিপিড *Julus* | genus (no single species) |

Each is a 1200×800 JPEG made the same way as the first ten: the picture was generated from a text
prompt alone, written from the diagnostic features in the species record (body shape, colour pattern,
habitat), and the scene around the animal (water, bottom, plants) is invented. For the four
genus-level records the picture shows the general form of the genus, not a particular species.

## Checklist species (from 2026-12-17)

The bulk import of the Bangladesh checklists (`cv-…` plants, `ci-…` insects) brought species for
which no free-licensed photograph could be found. Each of them gets the same kind of picture as
above: one 1200×800 JPEG per species, `public/illustrations/species-realistic/<slug>.jpg`.

- The prompt of every picture is written by `scripts/biodiversity/illustration_prompts.py` from the
  species record (scientific name, family, order, growth form of a plant, English name when there is
  one); the prompts are kept in `biodiversity-work/in/illustration-prompts.json`.
- The picture is generated from that prompt alone — no photograph or drawing is supplied as input.
  One picture shows one species, in a scene that is invented.
- `scripts/biodiversity/finish_illustrations.py` places the whole picture on the canvas and fills
  the remaining strip with a blurred copy of the picture itself: a wide render is scaled to the
  canvas width (strip above and below), a taller picture is scaled to fit (strip left and right).
- Ninety-two pictures were not generated one by one: they were cut from ten labelled atlases of
  ten panels each, supplied on 2026-12-17, with `scripts/biodiversity/cut_atlas.py`. Those show
  the panel's photograph with a small circular close-up in its corner. The atlases themselves
  say that they are AI-generated and that the identification is not fully verified.
- `scripts/biodiversity/build_checklist_seed.py` points the species' `image` at the file and writes
- A picture is used only while the species has no photograph. When a freely licensed real photograph
  is found later — in the hand-checked register `biodiversity-work/in/real-photos.json` or among the
  GBIF / iNaturalist candidates — the builder gives the record that photograph and the illustration is
  moved to `biodiversity-work/illustrations-superseded/` (five files on 2026-12-18: `cv-acacia-sirissa`,
  `cv-acanthephippium-sylhetense`, `cv-acanthus-leucostachyus`, `cv-astilbe-khasiana`,
  `cv-bothriospermum-zeylanicum`).
  its credit record to `data/seed/checklist-illustrations.ts` (the list of these files is there,
  not in the table above).

The image tool makes at most ten pictures per turn, so the rest of this set grows ten species
at a time. `scripts/biodiversity/place_atlas.py` puts the panels of a supplied atlas in place;
a panel is used only when its label names one species that still has no picture.
