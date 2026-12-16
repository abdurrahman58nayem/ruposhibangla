# Species illustrations — representative, not photographs

These ten images are AI-assisted illustrations made for this project (first batch, 2026-12-10).
Each one is a **representative illustration** of a species for which no free-licensed
(CC0 / CC BY / CC BY-SA) photograph could be found. They are **not** documentary photographs
of any specimen and must never be presented as such.

Every file is a 1200×800 JPEG in a field-guide style. Each was generated from a text prompt only —
no existing photograph or illustration was supplied as input. The prompts were written from the
diagnostic features recorded in the species record and, for the fishes, from the description in the
Marine Biodiversity Portal of Bangladesh (body shape, fin counts, colour pattern).

| File | Species | Why there was no photograph |
|---|---|---|
| `lomshomukhi-badur.jpg` | লোমশমুখী বাদুড় *Myotis annectans* | Wikimedia Commons has only a range map |
| `moru-holud-badur.jpg` | মরু হলুদ বাদুড় *Scotoecus pallidus* | Commons has no photograph of the species |
| `dormers-pipistrelle.jpg` | ডরমার্স পিপিস্ট্রেল *Scotozous dormeri* | no free-licensed photograph found |
| `redtail-scad.jpg` | রেডটেইল স্ক্যাড মাছ *Decapterus kurroides* | checklist Table-I row 365; Commons licence unresolved; portal/CSIRO images are CC BY-NC |
| `indian-deepwater-dragonet.jpg` | ইন্ডিয়ান ডিপওয়াটার ড্রাগনেট *Callionymus carebares* | row 399; only historical plates |
| `sackfish.jpg` | স্যাকফিশ *Neoepinnula orientalis* | row 405; the only exact-name image was 640×181 |
| `ganges-hairtail.jpg` | গ্যাঞ্জেস হেয়ারটেইল *Trichiurus gangeticus* | row 408; no exact-taxon free image |
| `gaper.jpg` | গ্যাপার মাছ *Champsodon capensis* | row 430; only an 1898 plate; GBIF hits are CC BY-NC |
| `doublespot-grubfish.jpg` | ডাবলস্পট গ্রাবফিশ *Parapercis diplospilus* | row 433; no exact-taxon image; Fishes of Australia image is CC BY-NC |
| `tara-gajar.jpg` | তাঁরা গজার *Uranoscopus marmoratus* | row 442; only an 1878 plate |

How the site treats them:

- Each file has a credit record in `data/seed/media-illustrations.ts`
  (license “প্রকল্পের নিজস্ব চিত্রণ”, `verified: true`, note that it is not a real photograph).
- The species card shows a “প্রতিনিধিত্বমূলক চিত্রণ” badge and the species page shows a note
  saying that the picture is not a photograph of a specimen.

When a real, freely licensed photograph becomes available, point the species' `image` at it,
then delete the illustration file and its credit record.
