#!/usr/bin/env python3
"""Build the Bangladesh vascular-plant and insect checklist seed files.

Inputs (all produced by the fetch scripts in this directory):
  out/cvpb-plants/plants.json            CVPB checklist rows
  out/gbif-families/families.json        family -> class / order (GBIF backbone)
  out/wiki-plants-*/wikimedia.json        Wikidata labels, IUCN status, Commons images
  out/gbif-insects/species.json           GBIF occurrence-based species list
  out/inat-insects/species.json           iNaturalist species counts
  out/inat-butterflies/species.json       iNaturalist butterflies
  out/gbif-match-insects/matches.json     GBIF species-match for iNaturalist-only names
  out/gbif-match-insect-genera/matches.json
  out/gbif-resolve-insects/matches.json   accepted usage for doubtful names
  out/wiki-insects-*/wikimedia.json
  out/seed-index/seed-index.json          slugs / names already in the seed
  out/gbif-details-*/details.json         GBIF backbone match, vernacular names, synonyms
  out/wd-facts-*/facts.json               Wikidata statements (use, habitat, host, wingspan, synonyms …)
  out/wp-*/extracts.json                  Bengali / English Wikipedia lead paragraphs
  out/gbif-bulk-*/bulk.json               Bangladesh occurrence evidence (version 2)
  out/media-*/media.json                  freely licensed GBIF / iNaturalist images
  in/real-photos.json                     real photographs found online, checked by hand (credit + licence)
  in/media-rejects.json                   image candidates that must not be used (identity doubts)
  out/commons-*/commons.json              Commons title / category search for species without a picture
  out/inat-*/inat.json                   iNaturalist CC0 / CC BY photographs for species without a picture

Outputs (data/seed/):
  checklist-plants-N.ts, checklist-insects-N.ts   Species[] records
  checklist-media.ts                               MediaLicense[] for every Commons / GBIF image
  checklist-gaps.ts                                SpeciesImageGap[] for records without an image
  checklist-status.ts                              UNVERIFIED_REASONS entries (dataStatus: 'partial')
and out/checklist/report.json with counts and decisions.
"""
from __future__ import annotations

import hashlib
import glob
import json
import os
import re
import sys
import unicodedata
from urllib.parse import unquote

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "biodiversity-work", "out")
SEED_DIR = os.path.join(ROOT, "data", "seed")
sys.path.insert(0, HERE)
import species_fields as sf  # noqa: E402
from translit import bad_bangla, first_name, translit, translit_en, translit_latin  # noqa: E402

BN_DIGITS = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")
THUMB_STEPS = {20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840}
BN_RE = re.compile(r"[\u0980-\u09FF]")
LATIN_RE = re.compile(r"[A-Za-z]")


def load(*parts):
    with open(os.path.join(OUT, *parts), encoding="utf-8") as fh:
        return json.load(fh)


def bn_num(n: int) -> str:
    return str(n).translate(BN_DIGITS)


def ts(value: str) -> str:
    """A TypeScript string literal."""
    return json.dumps(value, ensure_ascii=False).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def is_bangla(name: str | None) -> bool:
    return bool(name) and bool(BN_RE.search(name)) and not LATIN_RE.search(name)


def wikidata_name(label: str | None) -> str:
    """A Wikidata label is only usable when it is one plain Bangla name.

    Labels such as "ভুতভৈরব | গ্রন্থিকা | খেজুরছড়ি | মধুচুষি" are lists of synonyms: the first part is taken.
    Disambiguators ("তাল (ফল)") are dropped; labels with a spaced dash or more than three words are rejected.
    """
    name = nfc(label)
    if "|" in name:
        name = name.split("|")[0].strip()
    name = re.sub(r"\s*\([^)]*\)\s*$", "", name).strip()
    name = name.replace("\u2010", "-").replace("\u2011", "-")
    name = re.sub(r"\u09cd(?=-)", "", name)      # "ডট্-ড্যাশ" -> "ডট-ড্যাশ": a hasanta with nothing to join
    # a hyphen inside a compound is a name (লতা-বেগুন); a spaced dash or an en/em dash is not
    if not is_bangla(name) or len(name) > 30 or re.search(r"[–—]|\s-\s", name) or len(name.split()) > 3:
        return ""
    return name


def clean_voucher(text: str) -> str:
    """A voucher label sometimes carries an unmatched bracket ("Rahman 8701 HCU)")."""
    t = re.sub(r"\s+", " ", text or "").strip()
    for opener, closer in ((")", "("), ("(", ")")):
        while t.count(opener) > t.count(closer) and opener in t:
            t = t.replace(opener, "", 1)
    return re.sub(r"\s+", " ", t).strip()


def nfc(text: str | None) -> str:
    return unicodedata.normalize("NFC", text or "").strip()


def clean_html(text: str | None) -> str:
    text = re.sub(r"<[^>]+>", " ", text or "")
    text = text.replace("&amp;", "&").replace("&nbsp;", " ").replace("&quot;", '"').replace("&#039;", "'")
    return re.sub(r"\s+", " ", text).strip()


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower().replace("×", "")
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def commons_url_ok(url: str) -> bool:
    """Mirror of scripts/check-commons-urls.cjs."""
    try:
        from urllib.parse import urlsplit

        parts = urlsplit(url)
    except ValueError:
        return False
    if parts.query or parts.hostname not in ("upload.wikimedia.org", "thumb.wikimedia.org"):
        return False
    seg = [s for s in parts.path.split("/") if s]
    is_thumb = len(seg) > 2 and seg[2] == "thumb"
    if seg[0] != "wikipedia" or seg[1] != "commons":
        return False
    if len(seg) != (7 if is_thumb else 5):
        return False
    name = seg[5] if is_thumb else seg[4]
    try:
        decoded = unquote(name)
    except Exception:  # noqa: BLE001
        return False
    md5 = hashlib.md5(decoded.encode("utf-8")).hexdigest()
    h1, h2 = (seg[3], seg[4]) if is_thumb else (seg[2], seg[3])
    if h1 != md5[0] or h2 != md5[:2]:
        return False
    if is_thumb:
        last = seg[6]
        m = re.match(r"^(\d+)px-(.+)$", last)
        if not m or int(m.group(1)) not in THUMB_STEPS or m.group(2) != name:
            return False
    return True


# ---------------------------------------------------------------------------------------------
# List 1 (the user's detailed list) — Bangla names given there win over transliterations
# ---------------------------------------------------------------------------------------------
def list1_pairs() -> list[tuple[str, str]]:
    path = os.path.join(ROOT, "biodiversity-work", "in", "list1.cjs")
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as fh:
        text = fh.read()
    return [(bn, sci.strip()) for bn, sci in re.findall(r"\[\s*'([^']+)'\s*,\s*'([^']*)'\s*\]", text)]


# তালিকা-১-এর যে নামগুলোর বৈজ্ঞানিক নাম ভুল বা সমার্থক-সংঘাতপূর্ণ — বাল্ক চেকলিস্টে বসানো হয় না;
# তালিকা-১ বাস্তবায়নের সময় আলাদা যাচাই করে যোগ করা হবে।
LIST1_BLOCK = {"কালোবিষ", "বিষকাঁটালি", "তমাল", "চাপালিশ", "মাল্টা"}

LIST1 = list1_pairs()
LIST1_BY_SCI: dict[str, str] = {}
LIST1_ALIASES: dict[str, list[str]] = {}
_seen_bn: dict[str, str] = {}
for _bn, _sci in LIST1:
    if not _sci or " " not in _sci:
        continue
    if _sci in LIST1_BY_SCI:
        if _bn not in LIST1_ALIASES.setdefault(_sci, []) and _bn != LIST1_BY_SCI[_sci]:
            LIST1_ALIASES[_sci].append(_bn)
        continue
    if _bn in _seen_bn and _seen_bn[_bn] != _sci:
        continue
    LIST1_BY_SCI[_sci] = _bn
    _seen_bn[_bn] = _sci

# ---------------------------------------------------------------------------------------------
# Seed index
# ---------------------------------------------------------------------------------------------
SEED = load("seed-index", "seed-index.json")
SEED_SLUGS = {r["slug"] for r in SEED} | {s for r in SEED for s in r["synonyms"]}
SEED_BY_SCI = {r["scientificName"].strip().lower(): r for r in SEED if r["scientificName"] and " " in r["scientificName"]}
SEED_NAMES: dict[str, set[str]] = {"udbhid": set(), "prani": set()}
SEED_PRIMARY: dict[str, set[str]] = {"udbhid": set(), "prani": set()}
for r in SEED:
    if r["type"] not in SEED_NAMES:
        continue
    for n in [r["nameBn"], *r["otherNames"]]:
        if n:
            SEED_NAMES[r["type"]].add(nfc(n))
    if r["nameBn"]:
        SEED_PRIMARY[r["type"]].add(nfc(r["nameBn"]))

IUCN_BN = {
    "LC": "তুলনামূলক কম ঝুঁকিতে", "NT": "নিকট ভবিষ্যতে ঝুঁকিতে পড়তে পারে", "VU": "ঝুঁকিপূর্ণ",
    "EN": "বিপন্ন", "CR": "অত্যন্ত সংকটাপন্ন", "DD": "ঝুঁকি নির্ধারণের মতো তথ্য অপর্যাপ্ত",
    "NE": "এখনো মূল্যায়ন করা হয়নি", "EW": "বন্য পরিবেশে বিলুপ্ত", "EX": "বিলুপ্ত",
}

# ---------------------------------------------------------------------------------------------
# Plants
# ---------------------------------------------------------------------------------------------
HABIT_CANON = [
    ("Aquatic", "Aquatic herb"), ("Helophyte", "Aquatic herb"), ("Hydro", "Aquatic herb"),
    ("Bamboo", "Bamboo"), ("Palm", "Palm"), ("Epiphyt", "Epiphyte"), ("Lithophyt", "Lithophyte"),
    ("Geophyte", "Geophyte"), ("Tree", "Tree"), ("Shrub", "Shrub"), ("Climber", "Climber"),
    ("Creeper", "Climber"), ("liana", "Climber"), ("Parasite", "Parasite"), ("Herb", "Herb"),
]
HABIT_BN = {
    "Herb": "ভেষজ", "Tree": "বৃক্ষ", "Climber": "লতানো", "Shrub": "গুল্ম", "Shrub+Tree": "গুল্ম বা বৃক্ষ",
    "Epiphyte": "পরাশ্রয়ী", "Aquatic herb": "জলজ ভেষজ", "Geophyte": "কন্দজ", "Palm": "পামজাতীয়",
    "Bamboo": "বাঁশজাতীয়", "Lithophyte": "শিলাবাসী", "Parasite": "পরজীবী", "Unknown": "অজানা বৃদ্ধির ধরন",
}


def canon_habit(raw: str) -> str:
    text = (raw or "").strip()
    found = []
    for key, canon in HABIT_CANON:
        if key.lower() in text.lower():
            if canon not in found:
                found.append(canon)
    if "Tree" in found and "Shrub" in found:
        return "Shrub+Tree"
    return found[0] if found else "Unknown"


def genus_set(words: str) -> set[str]:
    return {w.strip() for w in words.split(",") if w.strip()}


CROP = genus_set("""Oryza, Triticum, Zea, Sorghum, Pennisetum, Eleusine, Hordeum, Avena, Secale, Panicum, Setaria,
Echinochloa, Paspalum, Coix, Vigna, Phaseolus, Pisum, Cicer, Lens, Cajanus, Glycine, Arachis, Vicia, Lathyrus,
Sesamum, Helianthus, Ricinus, Linum, Corchorus, Gossypium, Saccharum, Camellia, Coffea, Hevea, Nicotiana,
Manihot, Cyamopsis, Guizotia, Carthamus, Crambe, Papaver, Solanum, Ipomoea, Dioscorea, Brassica, Hibiscus,
Amaranthus, Chenopodium, Fagopyrum, Triticale, Lupinus, Trifolium, Medicago, Melilotus, Crotalaria, Sesbania,
Tephrosia, Indigofera, Cyamopsis, Ricinus, Simmondsia, Vernicia, Aleurites, Jatropha, Camelina, Sinapis,
Eruca, Lepidium, Nasturtium, Rorippa, Spinacia, Beta, Lactuca, Cichorium, Foeniculum, Cuminum, Coriandrum,
Trachyspermum, Nigella, Trigonella, Anethum, Apium, Petroselinum, Asparagus, Cynara, Fragaria, Rubus, Vitis""")
VEG = genus_set("""Abelmoschus, Cucurbita, Lagenaria, Cucumis, Momordica, Trichosanthes, Luffa, Citrullus, Benincasa, Coccinia,
Sechium, Cyclanthera, Raphanus, Basella, Moringa, Cnidoscolus, Sauropus, Gnetum, Rumex, Portulaca, Telfairia,
Colocasia, Alocasia, Xanthosoma, Amorphophallus, Psophocarpus, Lablab, Hygrophila, Enhydra, Marsilea, Trapa,
Euryale, Zizania, Eleocharis, Sagittaria, Limnocharis, Ottelia, Aponogeton, Nelumbo, Nymphaea, Acmella,
Spilanthes, Diplazium, Stenochlaena, Helminthostachys, Diplazium, Brassica, Solanum, Ipomoea, Amaranthus,
Spinacia, Coriandrum, Mentha, Allium, Capsicum, Coccinia, Momordica, Lagenaria, Cucurbita, Cucumis""")
FRUIT = genus_set("""Mangifera, Musa, Artocarpus, Syzygium, Psidium, Annona, Citrus, Aegle, Limonia, Ziziphus, Grewia, Carissa,
Punica, Tamarindus, Spondias, Averrhoa, Carica, Ananas, Litchi, Nephelium, Dimocarpus, Garcinia, Diospyros,
Manilkara, Chrysophyllum, Mimusops, Cordia, Elaeocarpus, Flacourtia, Salacca, Baccaurea, Bouea, Monoon,
Polyalthia, Miliusa, Feronia, Limonia, Vitis, Rubus, Fragaria, Cocos, Areca, Phoenix, Borassus, Nephelea,
Lepisanthes, Mimusops, Madhuca, Mimusops, Spondias, Clausena, Triphasia, Fortunella, Poncirus, Cydonia,
Malus, Prunus, Pyrus, Eriobotrya, Diospyros, Achras, Manilkara, Synsepalum, Chrysophyllum, Pouteria""")
SPICE = genus_set("""Curcuma, Zingiber, Elettaria, Amomum, Aframomum, Alpinia, Piper, Cinnamomum, Coriandrum, Cuminum, Foeniculum,
Trachyspermum, Nigella, Trigonella, Mentha, Cymbopogon, Laurus, Myristica, Illicium, Murraya, Allium, Capsicum,
Vanilla, Syzygium, Kaempferia, Hedychium, Boesenbergia, Curcuma, Zanthoxylum, Garcinia, Pandanus, Ocimum""")
SPICE_SPECIES = {"Syzygium aromaticum", "Murraya koenigii", "Illicium verum", "Cinnamomum verum",
                 "Cinnamomum tamala", "Cinnamomum cassia", "Myristica fragrans", "Vanilla planifolia",
                 "Piper nigrum", "Piper longum", "Piper betle", "Piper cubeba", "Curcuma longa", "Zingiber officinale",
                 "Elettaria cardamomum", "Amomum aromaticum", "Amomum subulatum", "Coriandrum sativum",
                 "Cuminum cyminum", "Foeniculum vulgare", "Trachyspermum ammi", "Nigella sativa",
                 "Trigonella foenum-graecum", "Mentha arvensis", "Mentha spicata", "Cymbopogon citratus",
                 "Capsicum annuum", "Capsicum frutescens", "Allium cepa", "Allium sativum", "Allium porrum",
                 "Allium schoenoprasum", "Ocimum basilicum", "Pandanus amaryllifolius"}
FRUIT_SPECIES = {"Syzygium cumini", "Syzygium samarangense", "Syzygium jambos", "Syzygium aqueum",
                 "Syzygium malaccense", "Artocarpus heterophyllus", "Artocarpus lacucha", "Artocarpus chama",
                 "Artocarpus chaplasha", "Artocarpus altilis", "Artocarpus nobilis", "Diospyros peregrina",
                 "Diospyros discolor", "Diospyros kaki", "Ficus carica", "Ficus racemosa", "Cocos nucifera", "Areca catechu", "Phoenix sylvestris", "Borassus flabellifer", "Mangifera indica",
                 "Musa acuminata", "Musa balbisiana", "Musa ×paradisiaca", "Psidium guajava", "Annona squamosa",
                 "Annona reticulata", "Annona muricata", "Citrus aurantifolia", "Citrus reticulata", "Citrus sinensis",
                 "Citrus maxima", "Citrus medica", "Citrus limon", "Citrus aurantium", "Citrus ×taitensis",
                 "Aegle marmelos", "Limonia acidissima", "Ziziphus mauritiana", "Ziziphus jujuba", "Ziziphus rugosa",
                 "Grewia asiatica", "Grewia microcos", "Carissa carandas", "Punica granatum", "Tamarindus indica",
                 "Spondias dulcis", "Spondias pinnata", "Averrhoa carambola", "Averrhoa bilimbi", "Carica papaya",
                 "Ananas comosus", "Litchi chinensis", "Nephelium lappaceum", "Dimocarpus longan", "Garcinia mangostana",
                 "Garcinia dulcis", "Garcinia xanthochymus", "Manilkara zapota", "Chrysophyllum cainito",
                 "Mimusops elengi", "Cordia dichotoma", "Elaeocarpus serratus", "Flacourtia indica", "Salacca zalacca",
                 "Baccaurea motleyana", "Baccaurea ramiflora", "Bouea macrophylla", "Monoon longifolium",
                 "Polyalthia longifolia", "Miliusa velutina", "Feronia limonia", "Vitis vinifera", "Rubus ellipticus",
                 "Fragaria ×ananassa", "Madhuca longifolia", "Clausena lansium", "Triphasia trifolia", "Malus domestica",
                 "Prunus persica", "Prunus domestica", "Prunus avium", "Pyrus communis", "Eriobotrya japonica",
                 "Diospyros lotus", "Achras zapota", "Synsepalum dulcificum", "Pouteria sapota", "Garcinia indica",
                 "Garcinia cambogia", "Nephelium mutabile", "Artocarpus odoratissimus", "Durio zibethinus",
                 "Garcinia pedunculata", "Baccaurea polyneura", "Spondias mombin", "Spondias purpurea",
                 "Aegle marmelos", "Mimusops elengi", "Grewia subinaequalis", "Ziziphus oenoplia", "Ziziphus nummularia"}
ORNAMENTAL = genus_set("""Rosa, Jasminum, Nyctanthes, Cestrum, Nerium, Plumeria, Ixora, Tagetes, Dahlia, Gladiolus, Polianthes,
Chrysanthemum, Cosmos, Zinnia, Petunia, Clitoria, Hiptage, Bougainvillea, Celosia, Gomphrena, Catharanthus, Vinca,
Impatiens, Canna, Zephyranthes, Crinum, Hippeastrum, Lilium, Tulipa, Narcissus, Iris, Freesia, Heliconia,
Strelitzia, Ravenala, Roystonea, Cycas, Thuja, Juniperus, Araucaria, Pinus, Cupressus, Callistemon, Melaleuca,
Eucalyptus, Delonix, Peltophorum, Lagerstroemia, Tabebuia, Spathodea, Jacaranda, Kigelia, Millingtonia, Duranta,
Codiaeum, Cordyline, Dracaena, Yucca, Agave, Sansevieria, Chlorophytum, Tradescantia, Zebrina, Caladium, Calathea,
Maranta, Dieffenbachia, Anthurium, Spathiphyllum, Monstera, Philodendron, Epipremnum, Syngonium, Hoya, Schefflera,
Brassaiopsis, Phalaenopsis, Dendrobium, Vanda, Cattleya, Oncidium, Spathoglottis, Phaius, Arundina, Portulaca,
Hibiscus, Gardenia, Tabernaemontana, Thevetia, Allamanda, Caesalpinia, Bauhinia, Cassia, Senna, Lagerstroemia,
Terminalia, Polyalthia, Monoon, Murraya, Koelreuteria, Grevillea, Jacaranda, Peltophorum, Spathodea, Tecoma,
Campsis, Pyrostegia, Wisteria, Lonicera, Hydrangea, Camellia, Rhododendron, Azalea, Bougainvillea, Fuchsia,
Pelargonium, Begonia, Gloxinia, Sinningia, Saintpaulia, Cyclamen, Primula, Viola, Dianthus, Silene, Gypsophila,
Lathyrus, sweet, Antirrhinum, Digitalis, Petunia, Nicotiana, Salvia, Coleus, Plectranthus, Alternanthera,
Iresine, Amaranthus, Celosia, Gomphrena, Portulaca, Talinum, Sedum, Kalanchoe, Echeveria, Crassula, Aeonium,
Sempervivum, Haworthia, Gasteria, Stapelia, Hoya, Dischidia, Ceropegia, Asclepias, Passiflora, Aristolochia,
Thunbergia, Allamanda, Mandevilla, Dipladenia, Stephanotis, Trachelospermum, Jasminum, Gardenia, Ixora,
Mussaenda, Hamelia, Lantana, Verbena, Clerodendrum, Holmskioldia, Congea, Petrea, Tecomanthe, Pyrostegia""")
MEDICINAL = genus_set("""Andrographis, Rauvolfia, Swertia, Terminalia, Withania, Centella, Bacopa, Convolvulus, Tinospora, Ocimum,
Calotropis, Datura, Cannabis, Cissus, Gymnema, Moringa, Aloe, Kalanchoe, Bryophyllum, Coleus, Costus, Kaempferia,
Hedychium, Tribulus, Achyranthes, Boerhavia, Commelina, Cardiospermum, Leucas, Vitex, Adhatoda, Justicia, Mimosa,
Azadirachta, Phyllanthus, Emblica, Cassia, Senna, Sida, Abutilon, Helicteres, Ailanthus, Brucea, Picrorhiza,
Gentiana, Canscora, Eclipta, Wedelia, Spilanthes, Vernonia, Elephantopus, Sphaeranthus, Caesalpinia, Pterocarpus,
Desmodium, Uraria, Alysicarpus, Pongamia, Semecarpus, Crateva, Cleome, Gynandropsis, Polanisia, Argemone,
Lawsonia, Acacia, Albizia, Adenanthera, Bauhinia, Hemidesmus, Ichnocarpus, Pergularia, Tylophora, Alstonia,
Holarrhena, Wrightia, Vallaris, Beaumontia, Chonemorpha, Anodendron, Trachelospermum, Gloriosa, Pancratium,
Curculigo, Hypoxis, Smilax, Myristica, Litsea, Persea, Streblus, Antiaris, Broussonetia, Morus, Debregeasia,
Laportea, Girardinia, Pilea, Pouzolzia, Cyathula, Aerva, Alternanthera, Mirabilis, Plumbago, Limonium, Plantago,
Lindernia, Scoparia, Verbascum, Leonurus, Origanum, Thymus, Anisomeles, Ageratum, Chromolaena, Mikania, Tridax,
Synedrella, Galinsoga, Parthenium, Xanthium, Achillea, Artemisia, Blumea, Gnaphalium, Helichrysum, Acmella,
Physalis, Hyoscyamus, Atropa, Lycium, Browallia, Schizanthus, Cestrum, Anethum, Apium, Petroselinum, Asparagus,
Cynara, Silybum, Cnicus, Saussurea, Picrorhiza, Fumaria, Corydalis, Nigella, Delphinium, Aconitum, Berberis,
Tinospora, Cocculus, Stephania, Cyclea, Cissampelos, Aristolochia, Asarum, Peperomia, Houttuynia, Saururus,
Gynura, Crassocephalum, Emilia, Sonchus, Lactuca, Taraxacum, Cichorium, Scorzonera, Tragopogon, Urospermum,
Canscora, Centaurium, Exacum, Hoppea, Schinziophyton, Cotylanthera, Gentiana, Swertia, Halenia, Nymphoides,
Villarsia, Limnanthemum, Menyanthes, Polemonium, Phlox, Gilia, Collomia, Navarretia, Ipomoea, Merremia, Operculina,
Argyreia, Porana, Calystegia, Cuscuta, Evolvulus, Cressa, Wilsonia, Dichondra, Hydrolea, Nama, Wigandia, Solanum,
Capsicum, Withania, Datura, Brugmansia, Nicotiana, Petunia, Nierembergia, Salpiglossis, Schizanthus, Browallia,
Streptosolen, Cestrum, Vestia, Fabiana, Latua, Phrodus, Acnistus, Athenaea, Aureliana, Brunfelsia, Capsicum,
Solandra, Jaborosa, Mandragora, Scopolia, Physochlaina, Przewalskia, Atropa, Hyoscyamus, Anisodus, Atropanthe,
Scopolia, Physalis, Margaranthus, Chamaesaracha, Jaltomata, Leucophysalis, Oryctes, Quincula, Salpichroa,
Nectouxia, Petunia, Calibrachoa, Fabiana, Nierembergia, Bouchetia, Hunzikeria, Leptoglossis, Reyesia, Salpiglossis,
Schizanthus, Streptosolen, Browallia, Brunfelsia, Cestrum, Vestia, Solandra, Juanulloa, Markea, Trianaea,
Athenaea, Aureliana, Acnistus, Witheringia, Brachistus, Capsicum, Lycianthes, Oestrum""")
MANGROVE = genus_set("""Rhizophora, Bruguiera, Ceriops, Kandelia, Sonneratia, Avicennia, Xylocarpus, Heritiera, Excoecaria,
Aegiceras, Conocarpus, Laguncularia, Acrostichum, Scyphiphora, Osbornia, Pemphis, Cynometra, Dolichandrone,
Acanthus, Nypa""")
AQUATIC_FAMILIES = {"Nymphaeaceae", "Nelumbonaceae", "Hydrocharitaceae", "Potamogetonaceae", "Aponogetonaceae",
                    "Zosteraceae", "Ceratophyllaceae", "Salviniaceae", "Marsileaceae", "Azollaceae", "Lemnaceae",
                    "Pontederiaceae", "Trapaceae", "Haloragaceae", "Menyanthaceae", "Najadaceae", "Zannichelliaceae",
                    "Hydrocharitaceae", "Sphagnaceae", "Isoetaceae", "Cabombaceae", "Polygonaceae"}
AQUATIC_GENERA = {"Pistia", "Ludwigia", "Trapa", "Euryale", "Nelumbo", "Nymphaea", "Nymphoides", "Ottelia",
                  "Hydrilla", "Vallisneria", "Elodea", "Egeria", "Myriophyllum", "Ceratophyllum", "Utricularia",
                  "Aldrovanda", "Drosera", "Sagittaria", "Butomopsis", "Limnocharis", "Eichhornia", "Monochoria",
                  "Azolla", "Salvinia", "Marsilea", "Pistia", "Colocasia", "Cryptocoryne", "Lagenandra", "Anubias",
                  "Aponogeton", "Potamogeton", "Najas", "Zannichellia", "Ruppia", "Zostera", "Halophila", "Enhalus",
                  "Thalassia", "Cymodocea", "Syringodium", "Halodule", "Lemna", "Spirodela", "Wolffia", "Wolffiella",
                  "Nephrolepis", "Ceratopteris", "Acrostichum", "Pteris", "Cyperus", "Eleocharis", "Schoenoplectus",
                  "Typha", "Phragmites", "Arundo", "Saccharum", "Imperata", "Phyla", "Enhydra", "Hygrophila",
                  "Limnophila", "Rotala", "Ammannia", "Ludwigia", "Persicaria", "Polygonum", "Rumex"}
GRASS_FAMILIES = {"Poaceae", "Cyperaceae", "Juncaceae", "Restionaceae", "Eriocaulaceae", "Xyridaceae",
                  "Typhaceae", "Sparganiaceae"}
BAMBOO_GENERA = {"Bambusa", "Dendrocalamus", "Melocanna", "Schizostachyum", "Dinochloa", "Gigantochloa",
                 "Thyrsostachys", "Oxytenanthera", "Neomicrocalamus", "Pseudostachyum", "Teinostachyum",
                 "Bonia", "Cephalostachyum", "Kinabaluchloa", "Maclurochloa", "Soejatmia", "Sphaerobambos",
                 "Yushania", "Arthrostylidium", "Bambusa"}
FERN_CLASSES = {"Polypodiopsida", "Lycopodiopsida", "Pinopsida", "Cycadopsida", "Gnetopsida"}

# keyed by the CVPB spelling; re-keyed by the GBIF backbone name (CVPB writes "Apocyanaceae")
FAMILY_INFO = {v.get("family") or k: v for k, v in load("gbif-families", "families.json").items()}
# CVPB 2026 spells two families wrongly and files five species under the wrong family
# (checked 2026-12-17 against the GBIF backbone: exact species matches)
FAMILY_FIX = {"Apocyanaceae": "Apocynaceae", "Convoluvlaceae": "Convolvulaceae"}
SPECIES_FAMILY_FIX = {
    "Helixanthera cylindrica": "Loranthaceae", "Limnophila chinensis": "Plantaginaceae",
    "Diplacrum caricinum": "Cyperaceae", "Ctenanthe oppenheimiana": "Marantaceae",
    "Mesua ferrea": "Calophyllaceae",
}
PLANT_ROWS = load("cvpb-plants", "plants.json")
PLANT_WIKI = {}
for _i in range(4):
    PLANT_WIKI.update(load(f"wiki-plants-{_i}", "wikimedia.json"))


def plant_category(row: dict, habit: str, cls: str) -> tuple[str, str, str]:
    """-> (category, group, origin)"""
    genus, sci, family = row["genus"], row["accepted"], row["family"]
    if sci in SPICE_SPECIES or (genus in SPICE and sci not in FRUIT_SPECIES):
        return "মসলা", "udbhidful", "cultivated"
    if sci in FRUIT_SPECIES or genus in FRUIT:
        return "ফল গাছ", "gachhbon", "cultivated"
    if genus in CROP:
        return "ফসল", "udbhidful", "cultivated"
    if genus in VEG:
        return "শাক-সবজি", "udbhidful", "cultivated"
    if genus in MEDICINAL:
        return "ঔষধি গাছ", "gachhbon" if habit in ("Tree", "Shrub+Tree", "Shrub") else "udbhidful", ""
    if genus in ORNAMENTAL:
        return "ফুল গাছ", "gachhbon" if habit in ("Tree", "Shrub+Tree", "Palm") else "udbhidful", ""
    if genus in MANGROVE:
        return "ম্যানগ্রোভ", "gachhbon", ""
    if habit == "Aquatic herb" or family in AQUATIC_FAMILIES or genus in AQUATIC_GENERA:
        return "জলজ উদ্ভিদ", "udbhidful", ""
    if habit == "Palm" or family == "Arecaceae":
        return "তাল-জাতীয়", "gachhbon", ""
    if habit == "Bamboo" or genus in BAMBOO_GENERA:
        return "ঘাস-জাতীয়", "gachhbon", ""
    if family in GRASS_FAMILIES:
        return "ঘাস-জাতীয়", "gachhbon", ""
    if cls in FERN_CLASSES:
        return "বন গাছ", "gachhbon", ""
    if genus == "Ficus":
        return "বট-জাতীয়", "gachhbon", ""
    if habit in ("Tree", "Shrub+Tree"):
        return "বন গাছ", "gachhbon", ""
    return "ফুল গাছ", "udbhidful", ""


def unique_name(base: str, sci: str, genus_bn: str, epithet_bn: str, used: dict[str, str], kind: str) -> str:
    cand = base
    if used.get(cand, sci) != sci:
        cand = f"{base} ({genus_bn})"
        if used.get(cand, sci) != sci:
            cand = f"{base} ({genus_bn} {epithet_bn})"
        n = 2
        while used.get(cand, sci) != sci:
            cand = f"{base} ({genus_bn} {epithet_bn} {bn_num(n)})"
            n += 1
    used[cand] = sci
    return cand


def binom(name: str) -> str:
    """First two words of a scientific name (authorships and ranks dropped)."""
    m = re.match(r"^([A-Z][a-z]+)\s+(×?\s?[a-z][A-Za-z-]+)", re.sub(r"\s+", " ", (name or "").strip()))
    return f"{m.group(1)} {m.group(2).replace(' ', '')}" if m else ""


# বাংলা উইকিপিডিয়ার ভূমিকাংশে ব্যবহৃত সমার্থক নাম — POWO / WFO-তে যাচাইকৃত (২০২৬-১২-১৭)
LEAD_SYNONYMS = {
    "Bauhinia purpurea": ["Phanera purpurea"],
    "Diospyros blancoi": ["Diospyros discolor"],
}

# বানান-ভেদ (একই প্রজাতি, ভিন্ন বানান) এবং CVPB-তে না থাকা সমার্থক নাম
VARIANTS = {"citrus aurantifolia": "Citrus aurantiifolia"}
SEED_SYNONYM_OVERRIDES = {"luffa aegyptiaca": "Luffa cylindrica"}


def list1_for(mapping: dict[str, str], pairs: list[tuple[str, str]], blocked: set[str]) -> tuple[dict[str, str], dict[str, list[str]]]:
    """List-1 Bangla names keyed by the accepted name of `mapping` (exact, variant or synonym)."""
    names: dict[str, str] = {}
    aliases: dict[str, list[str]] = {}
    by_bn: dict[str, str] = {}
    for bn_name, sci_name in pairs:
        if bn_name in blocked or not sci_name or " " not in sci_name:
            continue
        key = mapping.get(nfc(sci_name).lower())
        if not key:
            continue
        if bn_name in by_bn:
            if by_bn[bn_name] == key and bn_name != names.get(key) and bn_name not in aliases.get(key, []):
                aliases.setdefault(key, []).append(bn_name)
            continue
        by_bn[bn_name] = key
        if key in names:
            aliases.setdefault(key, []).append(bn_name)
        else:
            names[key] = bn_name
    return names, aliases


def build_plants() -> tuple[list[dict], list[dict], dict]:
    used = {n: "" for n in SEED_NAMES["udbhid"]}
    records, media, gaps, illustrations = [], [], [], []
    stats = {"rows": 0, "merged_into_seed": 0, "merged_via_synonym": 0, "new": 0, "name_source": {},
             "with_image": 0, "real_photo": 0, "commons_photo": 0, "inat_photo": 0, "gbif_image": 0, "illustration": 0, "image_rejected": 0, "iucn": {}, "renamed": 0, "aliases_added": 0,
             "alias_targets": []}
    seen: set[str] = set()
    rows = [r for r in PLANT_ROWS if not r["rank"] and not r["infra"]]
    rows.sort(key=lambda r: r["accepted"])

    # সিভিপিবি সমার্থক নাম — যাতে পুরোনো নামে থাকা সিড-রেকর্ডের নকল না তৈরি হয় এবং তালিকা-১-এর
    # সমার্থক নামের নিচে দেওয়া বাংলা নামও সঠিক রেকর্ডে পৌঁছায়
    sp_acc = {nfc(r["accepted"]).lower(): r["accepted"] for r in rows}
    syn2acc: dict[str, str] = {}
    for r in PLANT_ROWS:
        for syn in r.get("synonyms") or []:
            b = binom(syn)
            if b and b.lower() != r["accepted"].lower():
                syn2acc.setdefault(b.lower(), r["accepted"])
    syn2acc.update(SEED_SYNONYM_OVERRIDES)
    seed_by_syn: dict[str, dict] = {}
    for r in SEED:
        if r["type"] != "udbhid" or not r["scientificName"] or " " not in r["scientificName"]:
            continue
        n = nfc(r["scientificName"]).lower()
        if n in sp_acc:
            continue
        b = " ".join(n.split()[:2])
        a = VARIANTS.get(n) or (b if b in sp_acc else syn2acc.get(n) or syn2acc.get(b))
        if a and a.lower() in sp_acc:
            seed_by_syn.setdefault(a.lower(), r)
    l1_map: dict[str, str] = {}
    for _, sci_name in LIST1:
        n = nfc(sci_name).lower()
        if n in sp_acc:
            l1_map[n] = sp_acc[n]
        elif n in VARIANTS and VARIANTS[n].lower() in sp_acc:
            l1_map[n] = VARIANTS[n]
        elif n in syn2acc and syn2acc[n].lower() in sp_acc:
            l1_map[n] = syn2acc[n]
    l1, l1_alias = list1_for(l1_map, LIST1, LIST1_BLOCK)

    for row in rows:
        sci = row["accepted"].strip()
        if sci in seen:
            continue
        seen.add(sci)
        stats["rows"] += 1
        wiki = PLANT_WIKI.get(sci) or {}
        family = SPECIES_FAMILY_FIX.get(sci) or FAMILY_FIX.get(row["family"], row["family"])
        fam = FAMILY_INFO.get(family) or {}
        cls = fam.get("class") or ""
        order = fam.get("order") or ""
        habit = canon_habit(row["habit"])
        category, group, origin = plant_category(row, habit, cls)
        genus_bn = translit_latin(row["genus"])
        epithet_bn = translit_latin(row["epithet"])
        roman = (row["vernacular"] or "").strip()
        aliases: list[str] = []
        if sci in l1 and used.get(l1[sci], sci) == sci:
            base = l1[sci]
            source = "তালিকা-১"
            aliases += l1_alias.get(sci, [])
        elif wikidata_name(wiki.get("bn")):
            base = wikidata_name(wiki["bn"])
            source = "Wikidata"
        elif roman and first_name(roman):
            roman = first_name(roman)
            base = translit(roman)
            source = "সিভিপিবি"
            aliases.append(roman)
        else:
            base = f"{genus_bn} {epithet_bn}"
            source = "বৈজ্ঞানিক নামের ধ্বনি-অনুবাদ"
        if roman and roman not in aliases:
            aliases.append(roman)
        for a in l1_alias.get(sci, []):
            if a not in aliases:
                aliases.append(a)
        existing = SEED_BY_SCI.get(sci.lower()) or seed_by_syn.get(sci.lower())
        if existing:
            # the seed already has this species — only pass on the user's list-1 names (never guessed ones)
            stats["merged_into_seed"] += 1
            if sci.lower() not in SEED_BY_SCI:
                stats["merged_via_synonym"] += 1
            other = {nfc(x) for x in existing["otherNames"]}
            wanted = ([base] if source == "তালিকা-১" else []) + l1_alias.get(sci, [])
            extra = [a for a in dict.fromkeys(wanted)
                     if a and nfc(a) != nfc(existing["nameBn"]) and nfc(a) not in other
                     and nfc(a) not in SEED_PRIMARY["udbhid"]]
            img = ""
            if not existing.get("image"):
                cand = (wiki.get("image") or {}).get("url")
                if cand and commons_url_ok(cand):
                    img = cand
                    media.append(media_entry(img, wiki["image"], existing["slug"], existing["nameBn"]))
            if extra or img:
                stats["aliases_added"] += len(extra)
                if extra:
                    stats["alias_targets"].append({"slug": existing["slug"], "nameBn": existing["nameBn"], "aliases": extra})
                records.append({"slug": existing["slug"], "merge": True, "scientificName": existing["scientificName"],
                                "otherNames": extra, "image": img, "nameBn": existing["nameBn"],
                                "nameEn": existing["nameEn"], "type": "udbhid", "group": existing["group"],
                                "category": existing["category"], "taxonomy": None, "summary": "", "description": "",
                                "habitat": "", "distribution": "", "conservation": existing["conservation"],
                                "colorTags": [], "sources": [], "dataStatus": existing["dataStatus"]})
            continue
        name_bn = unique_name(base, sci, genus_bn, epithet_bn, used, "udbhid")
        if name_bn != base:
            stats["renamed"] += 1
        stats["name_source"][source] = stats["name_source"].get(source, 0) + 1
        slug = "cv-" + slugify(sci)
        n = 2
        while slug in SEED_SLUGS:
            slug = f"cv-{slugify(sci)}-{n}"
            n += 1
        SEED_SLUGS.add(slug)
        image = ""
        img = wiki.get("image")
        if img and img.get("url"):
            if commons_url_ok(img["url"]):
                image = img["url"]
                media.append(media_entry(image, img, slug, name_bn))
                stats["with_image"] += 1
            else:
                stats["image_rejected"] += 1
        iucn = (wiki.get("iucn") or "").strip().upper()
        if iucn not in IUCN_BN:
            iucn = "NE"
        stats["iucn"][iucn] = stats["iucn"].get(iucn, 0) + 1
        en = (wiki.get("en") or "").strip()
        if not en or en == sci or (en.lower().startswith(sci.lower()) and len(en) > len(sci) + 3):
            en = sci          # a label that only adds the authorship ("Vincetoxicum hirsutum (Michx.) Britton") is no name
        else:
            en = re.sub(r"\s*\([^)]*\)\s*$", "", en) or en      # page-title disambiguator ("Yam (vegetable)")
        habit_bn = HABIT_BN[habit]
        name_note = {
            "তালিকা-১": "বাংলা নামটি ব্যবহারকারীর তালিকা থেকে নেওয়া।",
            "Wikidata": "বাংলা নামটি Wikidata থেকে নেওয়া।",
            "সিভিপিবি": f"বাংলা নামটি সিভিপিবি তালিকায় দেওয়া রোমানীকৃত নাম “{roman}”-এর ধ্বনি-অনুবাদ; প্রচলিত বানান যাচাই বাকি।",
            "বৈজ্ঞানিক নামের ধ্বনি-অনুবাদ": "প্রচলিত বাংলা নাম পাওয়া যায়নি; বৈজ্ঞানিক নামের ধ্বনি-অনুবাদ ব্যবহার করা হয়েছে।",
        }[source]
        summary = f"{name_bn} ({family} গোত্র) বাংলাদেশের {habit_bn} উদ্ভিদ।"
        if iucn != "NE":
            summary += f" বৈশ্বিক IUCN অবস্থা: {iucn}।"
        voucher = (f" সিভিপিবি তালিকায় উল্লিখিত ভাউচার নমুনা: {clean_voucher(row['voucher'])}।"
                   if clean_voucher(row.get("voucher")) else "")
        base_description = (
            f"বৈজ্ঞানিক নাম {sci}। সিভিপিবি (২০২৬) উদ্ভিদ তালিকায় প্রজাতিটি বাংলাদেশের উদ্ভিদ হিসেবে অন্তর্ভুক্ত।"
            f"{voucher} {name_note}"
        )
        flags = set()
        if cls in ("Polypodiopsida", "Lycopodiopsida"):
            flags.add("fern")
        elif cls in ("Pinopsida", "Cycadopsida", "Gnetopsida"):
            flags.add("gymnosperm")
        if habit == "Bamboo" or row["genus"] in BAMBOO_GENERA:
            flags.add("bamboo")
        if row["genus"] in MANGROVE:
            flags.add("mangrove")
        if habit == "Aquatic herb" or category == "জলজ উদ্ভিদ":
            flags.add("aquatic")
        extra = sf.plant_fields(
            SRC, key=sci, sci=sci, habit=habit, habit_bn=habit_bn, family=family, genus=row["genus"],
            flags=flags, iucn=iucn, base_description=base_description,
            cvpb_synonyms=[b for b in (binom(x) for x in (row.get("synonyms") or [])) if b and b != sci]
            + LEAD_SYNONYMS.get(sci, []))
        if not image:
            photo = online_photo(slug, name_bn, [sci])
            if photo:
                # a photograph found online becomes the main image; its credit goes to the licence register
                image = photo["image"]
                media.append(photo["row"])
                stats[PHOTO_STATS[photo["provider"]]] += 1
        if not image:
            own = illustration(slug, name_bn, sci)
            if own:
                # no photograph could be found: the project's own illustration stands in for one
                image = own["file"]
                illustrations.append(own)
                stats["illustration"] += 1
        rec = {
            "slug": slug, "type": "udbhid", "group": group, "category": category, "nameBn": name_bn, "nameEn": en,
            "scientificName": sci, "otherNames": aliases,
            "taxonomy": {"kingdom": "Plantae", "phylum": "Tracheophyta", "class": cls, "order": order,
                         "family": family, "genus": row["genus"], "species": sci},
            "summary": summary, "origin": origin, "conservation": iucn, "image": image,
            "dataStatus": "partial", **extra,
        }
        rec["_fetch"] = {"key": sci, "name": sci, "group": "plants", "slug": slug, "image": bool(image),
                         "synonyms": [b for b in (binom(x) for x in (row.get("synonyms") or [])) if b and b != sci],
                         "family": family, "order": order, "class": cls, "genus": row["genus"], "habit": habit,
                         "qid": wiki.get("qid") or "", "wiki_key": sci}
        records.append(rec)
        stats["new"] += 1
        if not image:
            gaps.append({"slug": slug, "nameBn": name_bn, "scientificName": sci, "reason": gap_reason(sci)})
    fetch = [r.pop("_fetch") for r in records if "_fetch" in r]
    return records, media, {"stats": stats, "gaps": gaps, "fetch": fetch, "illustrations": illustrations}


# ---------------------------------------------------------------------------------------------
# Insects
# ---------------------------------------------------------------------------------------------
ORDER_BN = {
    "Lepidoptera": "প্রজাপতি ও মথ", "Coleoptera": "গুবরে পোকা", "Hemiptera": "ছারপোকা-জাতীয় পোকা",
    "Diptera": "মাছি ও মশা", "Hymenoptera": "মৌমাছি, পিঁপড়া ও বোলতা", "Odonata": "ফড়িং",
    "Orthoptera": "ঘাসফড়িং ও ঝিঁঝিঁ", "Thysanoptera": "থ্রিপস", "Blattodea": "তেলাপোকা ও উইপোকা",
    "Psocodea": "উকুন-জাতীয় পোকা", "Phasmida": "কাঠি পোকা", "Mantodea": "ম্যান্টিস", "Neuroptera": "লেসউইং",
    "Trichoptera": "ক্যাডিসফ্লাই", "Ephemeroptera": "মেফ্লাই", "Dermaptera": "কানপিঁপড়া", "Isoptera": "উইপোকা",
    "Siphonaptera": "মাছি-জাতীয় পরজীবী", "Thysanura": "রুপালি মাছি", "Embioptera": "ওয়েবস্পিনার",
    "Megaloptera": "ডবসনফ্লাই", "Raphidioptera": "স্নেকফ্লাই", "Mecoptera": "স্কর্পিয়নফ্লাই",
    "Plecoptera": "স্টোনফ্লাই", "Zoraptera": "জোরাপ্টেরা", "Grylloblattodea": "গ্রিলোব্লাটিডিয়া",
    "Mantophasmatodea": "ম্যান্টোফাসমাটিডিয়া", "Strepsiptera": "স্ট্রেপসিপ্টেরা", "Archaeognatha": "আর্কিওগনাথা",
    "Zygentoma": "রুপালি মাছি", "Psocoptera": "বই উকুন", "Phthiraptera": "উকুন",
}

GBIF = {r["canonicalName"]: r for r in load("gbif-insects", "species.json")["species"] if r["rank"] == "SPECIES"}
INAT = {r["name"]: r for r in load("inat-insects", "species.json")["species"] if r["rank"] == "species"}
BUTTERFLIES = {r["name"] for r in load("inat-butterflies", "species.json")["species"] if r["rank"] == "species"}
MATCH = load("gbif-match-insects", "matches.json")
GENUS_MATCH = load("gbif-match-insect-genera", "matches.json")
RESOLVE = load("gbif-resolve-insects", "matches.json")
try:
    INAT_TAXA = load("inat-taxa", "taxa.json")      # fetch_inat_taxa.py — only when that job has run
except (OSError, ValueError):
    INAT_TAXA = {}
INSECT_WIKI = {}
for _f in sorted(glob.glob(os.path.join(OUT, "wiki-insects-*", "wikimedia.json"))):
    with open(_f, encoding="utf-8") as _fh:
        INSECT_WIKI.update(json.load(_fh))

# তালিকা-১-এর যে প্রজাতিগুলো বাল্ক পাসে পাওয়া যায়নি: ইনপুট ও fetch_gbif_evidence.py-র ফল
try:
    EXTRA = load("gbif-extra-insects", "evidence.json")
except (OSError, ValueError):
    EXTRA = {}
EXTRA_INPUT: dict[str, dict] = {}
_extra_path = os.path.join(ROOT, "biodiversity-work", "in", "extras-insects.json")
if os.path.exists(_extra_path):
    with open(_extra_path, encoding="utf-8") as _fh:
        EXTRA_INPUT = {e["key"]: e for e in json.load(_fh)}

# GBIF details, Wikidata facts, Wikipedia leads, Bangladesh occurrence evidence and GBIF images
SRC = sf.Sources()
GAP_REASON = ("Wikimedia Commons (শিরোনাম ও বিভাগ অনুসন্ধান), iNaturalist এবং GBIF-এ (বাংলাদেশের উপস্থিতি রেকর্ড ও অন্যান্য উৎস) "
              "এই প্রজাতির মুক্ত-লাইসেন্স (CC0/PD/CC BY) ছবি পাওয়া যায়নি (২০২৬-১২-১৮ অনুসন্ধান)।")
GAP_REASONS = {
    "sa_only": ("Wikimedia Commons-এ ছবি নেই; GBIF-এ শুধু CC BY-SA (share-alike) লাইসেন্সের ছবি পাওয়া গেছে, "
                "যা এই প্রকল্পে ব্যবহারের সিদ্ধান্ত হয়নি (২০২৬-১২-১৬ অনুসন্ধান)।"),
    "broken": ("Wikimedia Commons-এ ছবি নেই; GBIF-এ পাওয়া ছবির ঠিকানাগুলো অকার্যকর (২০২৬-১২-১৬ যাচাই)।"),
    "unusable": ("Wikimedia Commons-এ পাওয়া ফাইলগুলো এই প্রজাতির ব্যবহারযোগ্য ছবি নয় — চিত্র, কাঠের নমুনা, "
                 "অথবা অন্য প্রজাতির ছবি (২০২৬-১২-১৮ যাচাই)।"),
}


def gap_reason_for(names: list[str]) -> str:
    """Why a record has no image — the first name the sources know something about decides."""
    for n in names:
        status = sf.gbif_image_status(SRC, n)
        if status != "none":
            return GAP_REASONS.get(status, GAP_REASON)
    return GAP_REASON


def gap_reason(key: str) -> str:
    """Why a record has no image — specific to what the sources offered."""
    return GAP_REASONS.get(sf.gbif_image_status(SRC, key), GAP_REASON)


def evidence(name: str) -> dict:
    g = GBIF.get(name)
    i = INAT.get(name)
    return {
        "gbif": g["occurrences"] if g and g["taxonomicStatus"] == "ACCEPTED" else 0,
        "gbif_status": g["taxonomicStatus"] if g else "",
        "inat": i["count"] if i else 0,
        "rg": i["count_research"] if i else 0,
        "butterfly": name in BUTTERFLIES,
        "en": (i.get("name_en") or "").strip() if i else "",
    }


def included(ev: dict) -> bool:
    return ev["gbif"] >= 2 or ev["rg"] >= 1 or ev["butterfly"]


# তালিকা-১-এর বৈজ্ঞানিক নাম -> GBIF/iNaturalist-এর বাংলাদেশ তালিকায় থাকা সমার্থক নাম
LIST1_SYNONYMS = {
    "Antheraea assamensis": "Antheraea assama",   # মুগা রেশম পোকা
    "Spindasis vulcanus": "Cigaritis vulcanus",   # কমন সিলভারলাইন
}

BUTTERFLY_FAMILIES = {"Papilionidae", "Pieridae", "Nymphalidae", "Lycaenidae", "Riodinidae", "Hesperiidae",
                      "Hedylidae", "Libytheidae"}


def doubtful_family(name: str, family: str, order: str) -> tuple[str, str, str]:
    """GBIF নিজেই নামটিকে সন্দেহজনক বলছে এবং প্রজাপতিকে প্রজাপতির গোত্রে রাখেনি — উইকিপিডিয়ার
    প্রথম বাক্যে প্রজাপতির গোত্র থাকলে সেটিই নেওয়া হয় (যেমন Abisara bifasciata: Lycaenidae নয়, Riodinidae)।"""
    if not family:
        return family, order, ""
    wf = sf.other_family(*SRC.extract(name))
    if wf in BUTTERFLY_FAMILIES and wf != family:
        return wf, "Lepidoptera", (" সেখানকার গোত্রটি উইকিপিডিয়ার বিবরণের সঙ্গে মেলে না; "
                                   "উইকিপিডিয়ার বিবরণ অনুযায়ী গোত্র দেওয়া হয়েছে।")
    return family, order, ""


def inat_family(name: str) -> dict | None:
    """Taxonomy from iNaturalist for a name GBIF cannot place (homonym or synonym genus)."""
    row = INAT_TAXA.get(name) or {}
    if not row.get("family"):
        return None
    return {"sci": name, "order": row.get("order") or "", "family": row["family"],
            "genus": row.get("genus") or name.split()[0], "wiki_key": name, "inat_taxa": True,
            "note": "GBIF ব্যাকবোনে প্রজাতি-স্তরে নামটি পাওয়া যায়নি; iNaturalist-এর শ্রেণিবিন্যাস অনুযায়ী গোত্র দেওয়া হয়েছে।"}


def resolve_insect(name: str) -> dict:
    """Accepted scientific name + taxonomy + notes for one union name."""
    g = GBIF.get(name)
    if g:
        if g["taxonomicStatus"] == "DOUBTFUL":
            r = RESOLVE.get(name) or {}
            acc = r.get("accepted") or {}
            if acc.get("rank") == "SPECIES" and acc.get("canonicalName") and acc.get("family") == g.get("family"):
                return {"sci": acc["canonicalName"], "order": acc.get("order") or g.get("order") or "",
                        "family": acc.get("family") or "", "genus": acc.get("genus") or acc["canonicalName"].split()[0],
                        "note": f"GBIF ব্যাকবোনে নামটি সন্দেহজনক (doubtful); গৃহীত নাম {acc['canonicalName']}।", "wiki_key": name}
            family, order, extra = doubtful_family(name, g.get("family") or "", g.get("order") or "")
            return {"sci": g["canonicalName"], "order": order, "family": family,
                    "genus": g.get("genus") or "", "note": "GBIF ব্যাকবোনে নামটির অবস্থা সন্দেহজনক (doubtful)।" + extra,
                    "wiki_key": name}
        return {"sci": g["canonicalName"], "order": g.get("order") or "", "family": g.get("family") or "",
                "genus": g.get("genus") or "", "note": "", "wiki_key": name}
    m = MATCH.get(name) or {}
    if m.get("rank") == "SPECIES" and m.get("class") != "Insecta":
        # the match API found a species outside the insects (a fish, a snail) or could not place
        # the name in a class at all — without an insect family the record cannot be built
        m = {}
    if m.get("rank") == "SPECIES":
        sci = m.get("species") or m.get("canonicalName") or name
        if m.get("status") == "SYNONYM" and sci != name:
            return {"sci": sci, "order": m.get("order") or "", "family": m.get("family") or "",
                    "genus": m.get("genus") or sci.split()[0], "note": f"iNaturalist-এর নাম “{name}” GBIF ব্যাকবোনে {sci}-এর সমার্থক।",
                    "wiki_key": name}
        if m.get("status") == "DOUBTFUL":
            r = RESOLVE.get(name) or {}
            acc = r.get("accepted") or {}
            if acc.get("rank") == "SPECIES" and acc.get("canonicalName") and acc.get("family") == m.get("family"):
                return {"sci": acc["canonicalName"], "order": acc.get("order") or m.get("order") or "",
                        "family": acc.get("family") or "", "genus": acc.get("genus") or acc["canonicalName"].split()[0],
                        "note": f"GBIF ব্যাকবোনে নামটি সন্দেহজনক (doubtful); গৃহীত নাম {acc['canonicalName']}।", "wiki_key": name}
            family, order, extra = doubtful_family(name, m.get("family") or "", m.get("order") or "")
            return {"sci": name, "order": order, "family": family,
                    "genus": m.get("genus") or name.split()[0],
                    "note": "GBIF ব্যাকবোনে নামটির অবস্থা সন্দেহজনক (doubtful)।" + extra, "wiki_key": name}
        return {"sci": name, "order": m.get("order") or "", "family": m.get("family") or "",
                "genus": m.get("genus") or name.split()[0], "note": "", "wiki_key": name}
    # not placed at species level by the match API
    gm = GENUS_MATCH.get(name.split()[0]) or {}
    if gm.get("class") not in (None, "", "Insecta"):
        gm = {}          # the genus match landed in another class (a snail, a fish) — a homonym, not this insect
    family = gm.get("family") or ""
    order = gm.get("order") or ""
    genus_note = ("GBIF ব্যাকবোনে প্রজাতি-স্তরে নামটি পাওয়া যায়নি; গণ-স্তরের মিল অনুযায়ী গোত্র দেওয়া হয়েছে।")
    if family and name in BUTTERFLIES and family not in BUTTERFLY_FAMILIES:
        # a butterfly whose genus name GBIF matches to a moth genus (homonym) — take the family from the Wikipedia lead
        wf = sf.other_family(*SRC.extract(name))
        if wf in BUTTERFLY_FAMILIES:
            family, order = wf, "Lepidoptera"
            genus_note = ("GBIF ব্যাকবোনে প্রজাতি-স্তরে নামটি পাওয়া যায়নি এবং গণ-স্তরের মিলটি মথের গণে গেছে (সমনাম); "
                          "উইকিপিডিয়ার বিবরণ অনুযায়ী গোত্র দেওয়া হয়েছে।")
    r = RESOLVE.get(name) or {}
    acc = r.get("accepted") or {}
    if acc.get("rank") == "SPECIES" and acc.get("canonicalName") and family and acc.get("family") == family:
        return {"sci": acc["canonicalName"], "order": acc.get("order") or order, "family": family,
                "genus": acc.get("genus") or acc["canonicalName"].split()[0],
                "note": f"iNaturalist-এর নাম “{name}” GBIF ব্যাকবোনে {acc['canonicalName']}-এর সমার্থক।", "wiki_key": name}
    if acc.get("rank") == "SPECIES" and acc.get("canonicalName") and not family:
        return inat_family(name) or {"sci": name, "order": "", "family": "", "genus": name.split()[0], "note": "",
                                     "wiki_key": name, "skip": True}
    if family:
        return {"sci": name, "order": order, "family": family, "genus": name.split()[0],
                "note": genus_note, "wiki_key": name}
    return inat_family(name) or {"sci": name, "order": "", "family": "", "genus": name.split()[0], "note": "",
                                 "wiki_key": name, "skip": True}


def build_insects() -> tuple[list[dict], list[dict], dict]:
    used = {n: "" for n in SEED_NAMES["prani"]}
    stats = {"union": len(set(GBIF) | set(INAT)), "included": 0, "excluded": 0, "skipped_unplaced": 0,
             "merged_into_seed": 0, "merged_via_synonym": 0, "new": 0, "name_source": {}, "with_image": 0,
             "image_rejected": 0, "real_photo": 0, "commons_photo": 0, "inat_photo": 0, "gbif_image": 0, "illustration": 0, "iucn": {}, "renamed": 0, "synonym_resolved": 0, "orders": {},
             "notes": 0, "rule_counts": {}, "aliases_added": 0, "alias_targets": []}
    union = set(GBIF) | set(INAT)
    for label, rule in {
        "gbif>=2 | inatRG": lambda e: e["gbif"] >= 2 or e["rg"] >= 1,
        "gbif>=2 | inatRG | butterfly": included,
        "gbif>=2 | inatRG | butterfly | (gbif=1 & inat>=1)": lambda e: included(e) or (e["gbif"] == 1 and e["inat"] >= 1),
        "gbif>=1 | inatRG": lambda e: e["gbif"] >= 1 or e["rg"] >= 1,
        "gbif>=2 | inat>=1": lambda e: e["gbif"] >= 2 or e["inat"] >= 1,
    }.items():
        stats["rule_counts"][label] = sum(1 for n in union if rule(evidence(n)))

    # seed records stored under a name that the evidence lists treat as a synonym of the accepted name
    seed_by_syn: dict[str, dict] = {}
    for r in SEED:
        if r["type"] != "prani" or not r["scientificName"] or " " not in r["scientificName"]:
            continue
        if r["scientificName"] in union:
            res = resolve_insect(r["scientificName"])
            if not res.get("skip") and res["sci"].lower() != r["scientificName"].lower():
                seed_by_syn.setdefault(res["sci"].lower(), r)
    l1_map: dict[str, str] = {}
    for name in union:
        res = resolve_insect(name)
        if not res.get("skip"):
            l1_map[name.lower()] = res["sci"]
    # তালিকা-১-এর কয়েকটি বৈজ্ঞানিক নাম GBIF/iNaturalist-এ অন্য নামে (সমার্থক) নথিভুক্ত — মিলিয়ে দেওয়া হলো
    l1_syn: dict[str, list[str]] = {}
    for l1_sci, union_name in LIST1_SYNONYMS.items():
        res = resolve_insect(union_name) if union_name in union else {}
        if res and not res.get("skip") and l1_sci.lower() not in l1_map:
            l1_map[l1_sci.lower()] = res["sci"]
            l1_syn.setdefault(res["sci"], []).append(l1_sci)
    l1i, l1i_alias = list1_for(l1_map, LIST1, set())
    l1_targets = set(l1i) | set(l1i_alias)      # প্রজাতি যেগুলো তালিকা-১-এ নাম দিয়ে আছে

    groups: dict[str, dict] = {}
    for name in sorted(union):
        ev = evidence(name)
        res = resolve_insect(name)
        if res.get("skip"):
            stats["skipped_unplaced"] += 1
            stats.setdefault("skipped_names", []).append(name)
            continue
        if res.get("inat_taxa"):
            stats["inat_taxa"] = stats.get("inat_taxa", 0) + 1
        if not included(ev):
            # ব্যবহারকারীর তালিকা-১-এ নাম দিয়ে থাকা প্রজাতি বাংলাদেশে অন্তত একটি রেকর্ড থাকলেই অন্তর্ভুক্ত
            if res["sci"] in l1_targets and (ev["gbif"] or ev["inat"]):
                stats.setdefault("list1_override", []).append(name)
            else:
                stats["excluded"] += 1
                continue
        if res["sci"] != name:
            stats["synonym_resolved"] += 1
        g = groups.setdefault(res["sci"], {"res": res, "names": [], "ev": dict(ev)})
        g["names"].append(name)
        for k in ("gbif", "inat", "rg"):
            g["ev"][k] = max(g["ev"][k], ev[k])
        g["ev"]["butterfly"] = g["ev"]["butterfly"] or ev["butterfly"]
        if not g["ev"]["en"] and ev["en"]:
            g["ev"]["en"] = ev["en"]
        if not g["res"]["family"] and res["family"]:
            g["res"].update(family=res["family"], order=res["order"] or g["res"]["order"])
    # তালিকা-১-এর যে প্রজাতিগুলো বাল্ক পাসে পাওয়া যায়নি, সেগুলো GBIF ব্যাকবোনে মিলিয়ে যোগ করা হয়
    for key, row in EXTRA.items():
        m = row.get("match") or {}
        sci = row.get("sci") or key
        family, order = m.get("family") or "", m.get("order") or ""
        if not family or not order:
            stats["skipped_unplaced"] += 1
            stats.setdefault("skipped_names", []).append(key)
            continue
        if sci in groups or sci.lower() in SEED_BY_SCI or sci.lower() in seed_by_syn:
            continue
        entry = EXTRA_INPUT.get(key) or {}
        names = list(dict.fromkeys([key] + list(entry.get("synonyms") or []) + [sci]))
        groups[sci] = {
            "res": {"sci": sci, "order": order, "family": family, "genus": m.get("genus") or sci.split()[0],
                    "note": "", "wiki_key": key, "data_key": key, "extra": True},
            "names": names,
            "ev": {"gbif": max(0, int((row.get("bd") or {}).get("count") or 0)), "gbif_status": m.get("status") or "",
                   "inat": 0, "rg": 0, "butterfly": family in BUTTERFLY_FAMILIES, "en": ""},
        }
        if key in LIST1_BY_SCI:
            l1i.setdefault(sci, LIST1_BY_SCI[key])
            for a in LIST1_ALIASES.get(key, []):
                if a not in l1i_alias.setdefault(sci, []):
                    l1i_alias[sci].append(a)
        stats["list1_extra"] = stats.get("list1_extra", 0) + 1

    records, media, gaps, illustrations = [], [], [], []
    for sci in sorted(groups):
        g = groups[sci]
        res, ev = g["res"], g["ev"]
        stats["included"] += 1
        wiki = {}
        for n in g["names"]:
            if INSECT_WIKI.get(n) and (INSECT_WIKI[n].get("image") or INSECT_WIKI[n].get("bn")):
                wiki = INSECT_WIKI[n]
                break
        if not wiki:
            wiki = INSECT_WIKI.get(g["names"][0]) or {}
        family, order = res["family"], res["order"]
        genus, epithet = sci.split(" ")[0], sci.split(" ")[-1]
        genus_bn, epithet_bn = translit_latin(genus), translit_latin(epithet)
        aliases: list[str] = []
        if sci in l1i and used.get(l1i[sci], sci) == sci:
            base, source = l1i[sci], "তালিকা-১"
            aliases += l1i_alias.get(sci, [])
        elif wikidata_name(wiki.get("bn")):
            base, source = wikidata_name(wiki["bn"]), "Wikidata"
        elif ev["en"] and not bad_bangla(translit_en(ev["en"])):
            base, source = translit_en(ev["en"]), "ইংরেজি নামের ধ্বনি-অনুবাদ"
        else:
            base, source = f"{genus_bn} {epithet_bn}", "বৈজ্ঞানিক নামের ধ্বনি-অনুবাদ"
        for n in g["names"]:
            if n != sci and n not in aliases:
                aliases.append(n)
        for a in l1i_alias.get(sci, []):
            if a not in aliases:
                aliases.append(a)
        existing = SEED_BY_SCI.get(sci.lower()) or seed_by_syn.get(sci.lower())
        if existing:
            # the seed already has this species — only pass on the user's list-1 names (never guessed ones)
            stats["merged_into_seed"] += 1
            if sci.lower() not in SEED_BY_SCI:
                stats["merged_via_synonym"] += 1
            other = {nfc(x) for x in existing["otherNames"]}
            wanted = ([base] if source == "তালিকা-১" else []) + l1i_alias.get(sci, [])
            extra = [a for a in dict.fromkeys(wanted)
                     if a and nfc(a) != nfc(existing["nameBn"]) and nfc(a) not in other
                     and nfc(a) not in SEED_PRIMARY["prani"]]
            img = ""
            if not existing.get("image"):
                cand = (wiki.get("image") or {}).get("url")
                if cand and commons_url_ok(cand):
                    img = cand
                    media.append(media_entry(img, wiki["image"], existing["slug"], existing["nameBn"]))
            if extra or img:
                stats["aliases_added"] += len(extra)
                if extra:
                    stats["alias_targets"].append({"slug": existing["slug"], "nameBn": existing["nameBn"], "aliases": extra})
                records.append({"slug": existing["slug"], "merge": True, "scientificName": existing["scientificName"],
                                "otherNames": extra, "image": img, "nameBn": existing["nameBn"],
                                "nameEn": existing["nameEn"], "type": "prani", "group": existing["group"],
                                "category": existing["category"], "taxonomy": None, "summary": "", "description": "",
                                "habitat": "", "distribution": "", "conservation": existing["conservation"],
                                "colorTags": [], "sources": [], "dataStatus": existing["dataStatus"]})
            continue
        name_bn = unique_name(base, sci, genus_bn, epithet_bn, used, "prani")
        if name_bn != base:
            stats["renamed"] += 1
        stats["name_source"][source] = stats["name_source"].get(source, 0) + 1
        slug = "ci-" + slugify(sci)
        n = 2
        while slug in SEED_SLUGS:
            slug = f"ci-{slugify(sci)}-{n}"
            n += 1
        SEED_SLUGS.add(slug)
        image = ""
        img = wiki.get("image")
        if img and img.get("url"):
            if commons_url_ok(img["url"]):
                image = img["url"]
                media.append(media_entry(image, img, slug, name_bn))
                stats["with_image"] += 1
            else:
                stats["image_rejected"] += 1
        iucn = (wiki.get("iucn") or "").strip().upper()
        if iucn not in IUCN_BN:
            iucn = "NE"
        stats["iucn"][iucn] = stats["iucn"].get(iucn, 0) + 1
        stats["orders"][order or "—"] = stats["orders"].get(order or "—", 0) + 1
        en = ev["en"] or (wiki.get("en") or "").strip() or sci
        if en.lower().startswith(sci.lower()) and len(en) > len(sci) + 3:
            en = sci
        order_bn = ORDER_BN.get(order, "কীটপতঙ্গ")
        name_note = {
            "তালিকা-১": "বাংলা নামটি ব্যবহারকারীর তালিকা থেকে নেওয়া।",
            "Wikidata": "বাংলা নামটি Wikidata থেকে নেওয়া।",
            "ইংরেজি নামের ধ্বনি-অনুবাদ": f"বাংলা নামটি ইংরেজি নাম “{ev['en']}”-এর ধ্বনি-অনুবাদ; প্রচলিত বাংলা নাম যাচাই বাকি।",
            "বৈজ্ঞানিক নামের ধ্বনি-অনুবাদ": "প্রচলিত বাংলা বা ইংরেজি নাম পাওয়া যায়নি; বৈজ্ঞানিক নামের ধ্বনি-অনুবাদ ব্যবহার করা হয়েছে।",
        }[source]
        bits = []
        if ev["gbif"]:
            bits.append(f"GBIF-এ বাংলাদেশ থেকে এ প্রজাতির {bn_num(ev['gbif'])}টি উপস্থিতির রেকর্ড রয়েছে")
        if ev["inat"]:
            rg = f" (এর মধ্যে {bn_num(ev['rg'])}টি গবেষণা-মানের)" if ev["rg"] else ""
            bits.append(f"iNaturalist-এ বাংলাদেশ থেকে {bn_num(ev['inat'])}টি পর্যবেক্ষণ{rg} নথিভুক্ত")
        if res.get("extra") and not bits:
            bits.append("GBIF বা iNaturalist-এ বাংলাদেশ থেকে এ প্রজাতির কোনো উপস্থিতির রেকর্ড পাওয়া যায়নি; "
                        "ব্যবহারকারীর তালিকা-১-এ থাকায় যোগ করা হয়েছে")
        evidence_text = "; ".join(bits) + "।" if bits else ""
        note = f" {res['note']}" if res["note"] else ""
        if res["note"]:
            stats["notes"] += 1
        is_extra = bool(res.get("extra"))
        if is_extra and not ev["gbif"]:
            summary = (f"{name_bn} ({family or 'অনির্ধারিত'} গোত্রের {order_bn}) তালিকা-১-এ থাকা একটি কীটপতঙ্গ প্রজাতি; "
                       "বাংলাদেশে এর উপস্থিতির রেকর্ড এখনো পাওয়া যায়নি।")
        else:
            summary = f"{name_bn} ({family or 'অনির্ধারিত'} গোত্রের {order_bn}) বাংলাদেশে নথিভুক্ত একটি কীটপতঙ্গ প্রজাতি।"
        base_description = f"বৈজ্ঞানিক নাম {sci}। {evidence_text}{note} {name_note}"
        dist_base = None
        if is_extra:
            dist_base = (f"GBIF-এ বাংলাদেশ থেকে এ প্রজাতির {bn_num(ev['gbif'])}টি উপস্থিতির রেকর্ড আছে।" if ev["gbif"] else
                         "ব্যবহারকারীর তালিকা-১-এ থাকা প্রজাতি; GBIF বা iNaturalist-এ বাংলাদেশ থেকে কোনো উপস্থিতির রেকর্ড পাওয়া যায়নি।")
        extra = sf.insect_fields(
            SRC, key=res.get("data_key") or sci, sci=sci, family=family, order=order, order_bn=order_bn,
            butterfly=bool(ev["butterfly"]), iucn=iucn, base_description=base_description,
            extra_synonyms=[n for n in g["names"] if n != sci] + l1_syn.get(sci, []),
            wiki_key=wiki.get("key") or g["names"][0],
            distribution_base=dist_base, sources=["GBIF", "IUCN"] if is_extra else None)
        if not image:
            photo = online_photo(slug, name_bn, [sci] + g["names"], group="insects")
            if photo:
                # a photograph found online becomes the main image; its credit goes to the licence register
                image = photo["image"]
                media.append(photo["row"])
                stats[PHOTO_STATS[photo["provider"]]] += 1
        if not image:
            own = illustration(slug, name_bn, sci)
            if own:
                # no photograph could be found: the project's own illustration stands in for one
                image = own["file"]
                illustrations.append(own)
                stats["illustration"] += 1
        rec = {
            "slug": slug, "type": "prani", "group": "kitpotongo", "category": "কীটপতঙ্গ", "nameBn": name_bn, "nameEn": en,
            "scientificName": sci, "otherNames": aliases,
            "taxonomy": {"kingdom": "Animalia", "phylum": "Arthropoda", "class": "Insecta", "order": order,
                         "family": family, "genus": genus, "species": sci},
            "summary": summary, "origin": "", "conservation": iucn, "image": image,
            "dataStatus": "partial", **extra,
        }
        fetch_key = res.get("data_key") or sci
        rec["_fetch"] = {"key": fetch_key, "name": fetch_key, "group": "insects", "slug": slug, "image": bool(image),
                         "synonyms": [n for n in g["names"] if n != fetch_key],
                         "family": family, "order": order, "class": "Insecta", "genus": genus,
                         "qid": wiki.get("qid") or "", "wiki_key": wiki.get("key") or g["names"][0],
                         "gbif_key": (GBIF.get(sci) or {}).get("key")}
        records.append(rec)
        stats["new"] += 1
        if not image:
            gaps.append({"slug": slug, "nameBn": name_bn, "scientificName": sci, "reason": gap_reason_for([sci] + g["names"])})
    fetch = [r.pop("_fetch") for r in records if "_fetch" in r]
    return records, media, {"stats": stats, "gaps": gaps, "fetch": fetch, "illustrations": illustrations}


# ---------------------------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------------------------
ILLUSTRATION_ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "illustrations")
ILLUSTRATION_LICENSE = "প্রকল্পের নিজস্ব চিত্রণ"
ILLUSTRATION_STYLES = (
    # folder, credit, source, subject suffix, note — the same wording as data/seed/media-illustrations.ts
    ("species-realistic",
     "রূপসী বাংলা — প্রকল্পের জন্য তৈরি রিয়েলস্টিক চিত্রণ (AI-সহায়তায়; প্রকৃত আলোকচিত্র নয়)",
     "/illustrations/species-realistic/README.md", "রিয়েলস্টিক চিত্রণ, প্রকৃত ছবি নয়",
     "রিয়েলস্টিক চিত্রণ (AI-সহায়তায় তৈরি) — আসল আলোকচিত্রের মতো দেখতে হলেও এটি কোনো প্রকৃত ছবি বা নির্দিষ্ট নমুনার ছবি নয়; "
     "প্রজাতির সাধারণ চেহারা বোঝার জন্য প্রকল্পের নিজস্ব সৃষ্টি। ছবির দৃশ্যপট (বন, মাঠ, গাছের ডাল) কাল্পনিক। "
     "মুক্ত-লাইসেন্সের প্রকৃত ছবি পাওয়া গেলে একই পথে ফাইলটি প্রতিস্থাপন করুন।"),
    ("species",
     "রূপসী বাংলা — প্রকল্পের জন্য তৈরি প্রতিনিধিত্বমূলক চিত্রণ (AI-সহায়তায়)",
     "/illustrations/species/README.md", "প্রতিনিধিত্বমূলক চিত্রণ",
     "প্রতিনিধিত্বমূলক চিত্রণ (AI-সহায়তায় তৈরি) — কোনো নির্দিষ্ট নমুনার প্রকৃত ছবি নয়, প্রজাতির সাধারণ চেহারা বোঝার জন্য। "
     "প্রকল্পের নিজস্ব সৃষ্টি, তাই লাইসেন্স-রেকর্ড যাচাইকৃত। মুক্ত-লাইসেন্সের প্রকৃত ছবি পাওয়া গেলে একই পথে ফাইলটি প্রতিস্থাপন করুন।"),
)


def illustration(slug: str, name_bn: str, sci: str) -> dict | None:
    """The project's own picture of a species (`public/illustrations/<style>/<slug>.jpg`), when there is one.

    A text prompt written from the species record (scientific name, family, order, growth form) is
    all the picture is based on — it is an AI-made illustration, not a photograph of a specimen.
    """
    if not slug.startswith(("cv-", "ci-")):
        return None
    for folder, credit, source, suffix, note in ILLUSTRATION_STYLES:
        if os.path.isfile(os.path.join(ILLUSTRATION_ROOT, folder, slug + ".jpg")):
            return {"file": f"/illustrations/{folder}/{slug}.jpg", "subject": f"{name_bn} ({sci}) — {suffix}",
                    "slug": slug, "kind": "image", "credit": credit, "source": source,
                    "license": ILLUSTRATION_LICENSE, "verified": True, "note": note}
    return None


REAL_PHOTOS_FILE = os.path.join(ROOT, "biodiversity-work", "in", "real-photos.json")
REAL_PHOTO_CHECKED = "২০২৬-১২-১৮"


def load_real_photos() -> dict[str, dict]:
    """Real photographs found online for species that had no picture (checked by hand, see the file)."""
    if not os.path.isfile(REAL_PHOTOS_FILE):
        return {}
    with open(REAL_PHOTOS_FILE, encoding="utf-8") as fh:
        photos = json.load(fh).get("photos", [])
    slugs = [p["slug"] for p in photos]
    assert len(slugs) == len(set(slugs)), "real-photos.json: a slug is listed twice"
    return {p["slug"]: p for p in photos}


REAL_PHOTOS = load_real_photos()


def hand_candidate(slug: str) -> dict | None:
    """The hand-checked photograph of a species as a candidate of `sf.media_image`."""
    p = REAL_PHOTOS.get(slug)
    if not p:
        return None
    return {**p, "url": p["image"], "ok": True,
            "scope": "BD" if p.get("place", "").startswith("বাংলাদেশ") else "global",
            "basisOfRecord": "PRESERVED_SPECIMEN" if "হার্বেরিয়াম" in p.get("basis", "") else "HUMAN_OBSERVATION"}


def real_photo_row(p: dict, slug: str, name_bn: str) -> dict:
    """The credit row of a hand-checked photograph."""
    if p["provider"] == "Wikimedia Commons":
        assert commons_url_ok(p["image"]), f"real-photos.json: not a valid Commons URL: {p['image']}"
    where = ", ".join(x for x in (p.get("place"), p.get("date")) if x)
    note = (f"{p['provider']} ({p.get('basis') or 'আলোকচিত্র'}{', ' + where if where else ''}) — "
            f"লাইসেন্স, লেখক ও উৎস {REAL_PHOTO_CHECKED} তারিখে API থেকে যাচাইকৃত")
    if p.get("identifiedAs"):
        note += f"; ছবির শনাক্তকরণ: {p['identifiedAs']}"
    return {"file": p["image"], "subject": name_bn, "slug": slug, "kind": "image",
            "credit": p["credit"], "source": p["page"], "license": p["license"], "licenseUrl": p["licenseUrl"],
            "verified": True, "note": note}


PHOTO_STATS = {"hand": "real_photo", "commons": "commons_photo", "inat": "inat_photo", "gbif": "gbif_image"}


def online_photo(slug: str, name_bn: str, names: list[str], group: str = "plants") -> dict | None:
    """The photograph the online sources have for a species: `{"image", "row", "provider"}`.

    The hand-checked register, the Commons title / category search, the iNaturalist search and the
    GBIF occurrence media are compared in one list — a Bangladesh record first.
    """
    found = sf.media_image(SRC, names, hand=hand_candidate(slug), url_ok=commons_url_ok, group=group)
    if not found:
        return None
    provider, c = found["provider"], found["candidate"]
    if provider == "hand":
        row = real_photo_row(c, slug, name_bn)
    elif provider == "commons":
        row = media_entry(found["image"], c, slug, name_bn, checked=sf.MEDIA_CHECKED)
        how = {"category": "ফাইলের বিভাগে", "description": "ফাইলের বিবরণে", "title": "ফাইলের নামে"}[c["identity"]]
        row["note"] += f"; প্রজাতির নাম {how} পাওয়া গেছে" + ("; সংরক্ষিত নমুনা" if c.get("kind") == "specimen" else "")
    else:
        row = {**found["license"], "subject": name_bn, "slug": slug, "kind": "image", "verified": True}
    return {"image": found["image"], "row": row, "provider": provider}


def media_entry(url: str, img: dict, slug: str, subject: str, checked: str = "২০২৬-১২-১৬") -> dict:
    return {
        "file": url, "subject": subject, "slug": slug, "kind": "image",
        "credit": clean_html(img.get("artist")) or "Wikimedia Commons (লেখক উল্লেখ নেই)",
        "source": img.get("descriptionUrl") or img.get("file") or "",
        "license": img.get("license") or "", "licenseUrl": img.get("licenseUrl") or "", "verified": True,
        "note": f"Wikimedia Commons — {checked} তারিখে Commons API থেকে উৎস ও লাইসেন্স যাচাইকৃত",
    }


TEXT_FIELDS = [
    "summary", "description", "physical", "identification", "diet", "behavior", "reproduction", "habitat",
    "distribution", "whereToSee", "season", "sizeOrHeight", "ecologicalRole", "conservationBn", "threats",
    "conservationActions",
]
LIST_FIELDS = ["otherNames", "synonyms"]


def tj(value) -> str:
    """A TypeScript literal for a JSON value."""
    return json.dumps(value, ensure_ascii=False).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def write_records(path: str, const: str, records: list[dict], source_names: list[str], header: str) -> None:
    used = [n for n in source_names if any(n in (r.get("sources") or []) for r in records)]
    lines = ["import type { Species } from '@/lib/types'"]
    if used:
        lines.append(f"import {{ {', '.join(used)} }} from './sources'")
    lines += ["", header, "", f"export const {const}: Species[] = ["]
    for r in records:
        lines.append("  {")
        tax_str = ", ".join(f"{k}: {ts(v)}" for k, v in r["taxonomy"].items() if v)
        lines.append(f"    slug: {ts(r['slug'])}, type: {ts(r['type'])}, group: {ts(r['group'])}, category: {ts(r['category'])},")
        lines.append(f"    nameBn: {ts(r['nameBn'])}, nameEn: {ts(r['nameEn'])}, scientificName: {ts(r['scientificName'])},")
        for key in LIST_FIELDS:
            if r.get(key):
                lines.append(f"    {key}: [{', '.join(ts(a) for a in r[key])}],")
        lines.append(f"    taxonomy: {{ {tax_str} }},")
        for key in TEXT_FIELDS:
            if r.get(key):
                lines.append(f"    {key}: {ts(r[key])},")
        if r.get("origin"):
            lines.append(f"    origin: {ts(r['origin'])},")
        lines.append(f"    conservation: {ts(r['conservation'])}, colorTags: [{', '.join(ts(c) for c in r['colorTags'])}],")
        lines.append(f"    image: {ts(r['image'])},")
        if r.get("media"):
            lines.append(f"    media: {tj(r['media'])},")
        if r.get("conflictingInfo"):
            lines.append(f"    conflictingInfo: {ts(r['conflictingInfo'])},")
        lines.append(f"    dataStatus: 'partial', sources: [{', '.join(r['sources'])}],")
        lines.append("  },")
    lines.append("]")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")


def write_merges(path: str, records: list[dict]) -> int:
    """Patches for species the seed already has: only the user's list-1 names and, where the
    seed record has no picture, a Commons image. They are never spread into the species list —
    `data/seed/index.ts` applies them to the existing record by slug."""
    merges = [r for r in records if r.get("merge")]
    lines = ["import type { Species } from '@/lib/types'", "",
             "/**", " * সিডে আগে থেকেই থাকা প্রজাতির সংযোজন — কেবল তালিকা-১-এর নাম ও (সিডে ছবি না থাকলে) একটি",
             " * Wikimedia Commons ছবি। `data/seed/index.ts` স্লাগ দেখে বিদ্যমান রেকর্ডে যোগ করে; রেকর্ডের",
             " * যাচাই-অবস্থা বা অন্য কোনো তথ্য বদলায় না।",
             " *", " * ফাইলটি `scripts/biodiversity/build_checklist_seed.py` দিয়ে তৈরি — হাতে সম্পাদনা করলে",
             " * পরের পুনর্নির্মাণে তা হারাবে।", " */",
             "export const CHECKLIST_MERGES: Pick<Species, 'slug' | 'otherNames' | 'image'>[] = ["]
    for r in merges:
        lines.append(f"  {{ slug: {ts(r['slug'])}, otherNames: [{', '.join(ts(a) for a in r['otherNames'])}], image: {ts(r['image'])} }},")
    lines.append("]")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    return len(merges)


def write_chunks(prefix: str, const: str, records: list[dict], source_names: list[str], header: str, size: int) -> list[str]:
    names = []
    records = [r for r in records if not r.get("merge")]
    chunks = [records[i:i + size] for i in range(0, len(records), size)] or [[]]
    for idx, chunk in enumerate(chunks, 1):
        name = f"{prefix}-{idx}"
        write_records(os.path.join(SEED_DIR, name + ".ts"), f"{const}{idx}", chunk, source_names, header)
        names.append(name)
    return names


def coverage(records: list[dict]) -> dict:
    """How many new records carry a value for each field."""
    new = [r for r in records if not r.get("merge")]
    keys = TEXT_FIELDS + LIST_FIELDS + ["colorTags", "image", "media", "sources", "conflictingInfo"]
    return {k: sum(1 for r in new if r.get(k)) for k in keys}


def main() -> None:
    global SEED_DIR
    import argparse

    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=SEED_DIR, help="where the checklist-*.ts files go")
    ap.add_argument("--no-fetch", action="store_true", help="do not rewrite biodiversity-work/in/fetch-species.json")
    args = ap.parse_args()
    SEED_DIR = args.out_dir
    os.makedirs(SEED_DIR, exist_ok=True)
    # পুরোনো চাংক ফাইল (আগের পুনর্নির্মাণে বেশি ফাইল লেখা হয়ে থাকলে) মুছে ফেলা হয়, নইলে index.ts-এ না থাকা ফাইলও থেকে যায়
    for stale in glob.glob(os.path.join(SEED_DIR, "checklist-*.ts")):
        os.remove(stale)
    plants, plant_media, plant_info = build_plants()
    insects, insect_media, insect_info = build_insects()
    header_plants = (
        "/**\n"
        " * বাংলাদেশের সংবহনী উদ্ভিদের চেকলিস্ট (CVPB ২০২৬ থেকে স্বয়ংক্রিয়ভাবে তৈরি)।\n"
        " *\n"
        " * প্রতিটি রেকর্ড `dataStatus: 'partial'` — নাম, শ্রেণিবিন্যাস, ছবির উৎস ও উপস্থিতির রেকর্ড যাচাইকৃত;\n"
        " * বিস্তারিত বিবরণ সিভিপিবি, Wikidata, উইকিপিডিয়া ও GBIF রেকর্ড থেকে নেওয়া, কিন্তু মাঠপর্যায়ে যাচাই করা হয়নি।\n"
        " * যে তথ্য কোনো উৎসে পাওয়া যায়নি, সেখানে তা স্পষ্টভাবে লেখা আছে। বাংলা নাম যেখানে অনুমান\n"
        " * (ধ্বনি-অনুবাদ), সেখানে মূল রোমানীকৃত নাম `otherNames`-এ রাখা হয়েছে।\n"
        " *\n"
        " * ফাইলটি `scripts/biodiversity/build_checklist_seed.py` দিয়ে তৈরি — হাতে সম্পাদনা করলে\n"
        " * পরের পুনর্নির্মাণে তা হারাবে।\n"
        " */"
    )
    header_insects = (
        "/**\n"
        " * বাংলাদেশের কীটপতঙ্গের প্রমাণভিত্তিক চেকলিস্ট (GBIF উপস্থিতি রেকর্ড ও iNaturalist পর্যবেক্ষণ)।\n"
        " *\n"
        " * অন্তর্ভুক্তির নিয়ম: GBIF-এ বাংলাদেশ থেকে অন্তত ২টি উপস্থিতির রেকর্ড, অথবা iNaturalist-এ\n"
        " * অন্তত ১টি গবেষণা-মানের পর্যবেক্ষণ, অথবা iNaturalist-এর প্রজাপতি তালিকায় উপস্থিতি।\n"
        " * প্রতিটি রেকর্ড `dataStatus: 'partial'`।\n"
        " *\n"
        " * ফাইলটি `scripts/biodiversity/build_checklist_seed.py` দিয়ে তৈরি — হাতে সম্পাদনা করলে\n"
        " * পরের পুনর্নির্মাণে তা হারাবে।\n"
        " */"
    )
    plant_files = write_chunks("checklist-plants", "CHECKLIST_PLANTS_", plants,
                               ["CVPB", "POWO", "GBIF", "WIKIPEDIA", "WIKIDATA"], header_plants, 1200)
    insect_files = write_chunks("checklist-insects", "CHECKLIST_INSECTS_", insects,
                                ["GBIF", "INAT", "IUCN", "WIKIPEDIA", "WIKIDATA"], header_insects, 1200)

    merges = write_merges(os.path.join(SEED_DIR, "checklist-merges.ts"), plants + insects)

    media = plant_media + insect_media
    lines = ["import type { MediaLicense } from './media-licenses'", "",
             "/** চেকলিস্ট রেকর্ডের Wikimedia Commons ও GBIF ছবির ক্রেডিট — `scripts/biodiversity/build_checklist_seed.py` দিয়ে তৈরি। */",
             "export const CHECKLIST_MEDIA_LICENSES: MediaLicense[] = ["]
    for m in media:
        lines.append("  {")
        lines.append(f"    file: {ts(m['file'])},")
        lines.append(f"    subject: {ts(m['subject'])}, slug: {ts(m['slug'])}, kind: 'image',")
        lines.append(f"    credit: {ts(m['credit'])},")
        lines.append(f"    source: {ts(m['source'])},")
        lines.append(f"    license: {ts(m['license'])}, licenseUrl: {ts(m['licenseUrl'])}, verified: true,")
        lines.append(f"    note: {ts(m['note'])},")
        lines.append("  },")
    lines.append("]")
    with open(os.path.join(SEED_DIR, "checklist-media.ts"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")

    own = plant_info["illustrations"] + insect_info["illustrations"]
    lines = ["import type { MediaLicense } from './media-licenses'", "",
             "/** চেকলিস্ট রেকর্ডের নিজস্ব চিত্রণের ক্রেডিট (`public/illustrations/species-realistic/<slug>.jpg`) — "
             "`scripts/biodiversity/build_checklist_seed.py` দিয়ে তৈরি; ছবিগুলো টেক্সট প্রম্পট থেকে AI-সহায়তায় তৈরি, প্রকৃত আলোকচিত্র নয়। */",
             "export const CHECKLIST_ILLUSTRATION_LICENSES: MediaLicense[] = ["]
    for m in own:
        lines.append("  {")
        lines.append(f"    file: {ts(m['file'])},")
        lines.append(f"    subject: {ts(m['subject'])}, slug: {ts(m['slug'])}, kind: 'image',")
        lines.append(f"    credit: {ts(m['credit'])},")
        lines.append(f"    source: {ts(m['source'])},")
        lines.append(f"    license: {ts(m['license'])}, verified: true,")
        lines.append(f"    note: {ts(m['note'])},")
        lines.append("  },")
    lines.append("]")
    with open(os.path.join(SEED_DIR, "checklist-illustrations.ts"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")

    gaps = plant_info["gaps"] + insect_info["gaps"]
    lines = ["import type { SpeciesImageGap } from './image-gaps'", "",
             "/** চেকলিস্ট রেকর্ড যাদের মুক্ত-লাইসেন্স ছবি পাওয়া যায়নি — `scripts/biodiversity/build_checklist_seed.py` দিয়ে তৈরি। */",
             "export const CHECKLIST_IMAGE_GAPS: SpeciesImageGap[] = ["]
    for g in gaps:
        lines.append(f"  {{ slug: {ts(g['slug'])}, nameBn: {ts(g['nameBn'])}, scientificName: {ts(g['scientificName'])}, reason: {ts(g['reason'])} }},")
    lines.append("]")
    with open(os.path.join(SEED_DIR, "checklist-gaps.ts"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")

    plant_reason = ("চেকলিস্ট-ভিত্তিক রেকর্ড: সিভিপিবি (২০২৬) উদ্ভিদ তালিকা থেকে নাম ও শ্রেণিবিন্যাস নেওয়া হয়েছে; "
                    "বিস্তারিত বিবরণ সিভিপিবি, Wikidata, উইকিপিডিয়া ও GBIF রেকর্ড থেকে সংকলিত, কিন্তু মাঠপর্যায়ে যাচাই করা হয়নি; "
                    "বাংলা নামের প্রচলিত বানানও যাচাই বাকি।")
    insect_reason = ("চেকলিস্ট-ভিত্তিক রেকর্ড: GBIF উপস্থিতি রেকর্ড ও iNaturalist পর্যবেক্ষণ থেকে নাম ও শ্রেণিবিন্যাস নেওয়া হয়েছে; "
                     "বিস্তারিত বিবরণ GBIF, Wikidata ও উইকিপিডিয়া থেকে সংকলিত, কিন্তু মাঠপর্যায়ে যাচাই করা হয়নি; "
                     "অনেক ক্ষেত্রে গোত্র-স্তরের সাধারণ তথ্য দেওয়া হয়েছে।")
    slugs = sorted({r["slug"] for r in plants + insects if not r.get("merge")})
    with open(os.path.join(SEED_DIR, "checklist-status.ts"), "w", encoding="utf-8") as fh:
        fh.write("import type { DataStatus } from '@/lib/types'\n\n")
        fh.write("/** চেকলিস্ট রেকর্ডগুলো কেন এখনো `verified` নয় — `scripts/biodiversity/build_checklist_seed.py` দিয়ে তৈরি। */\n")
        fh.write("type ChecklistReason = { status: Exclude<DataStatus, 'verified'>; category: string; reason: string }\n\n")
        fh.write(f"const PLANT_REASON: ChecklistReason = {{ status: 'partial', category: 'চেকলিস্ট-ভিত্তিক রেকর্ড', reason: {ts(plant_reason)} }}\n")
        fh.write(f"const INSECT_REASON: ChecklistReason = {{ status: 'partial', category: 'চেকলিস্ট-ভিত্তিক রেকর্ড', reason: {ts(insect_reason)} }}\n\n")
        fh.write("const PLANT_SLUGS = [\n")
        for r in plants:
            if not r.get("merge"):
                fh.write(f"  {ts(r['slug'])},\n")
        fh.write("]\n\nconst INSECT_SLUGS = [\n")
        for r in insects:
            if not r.get("merge"):
                fh.write(f"  {ts(r['slug'])},\n")
        fh.write("]\n\n")
        fh.write("export const CHECKLIST_UNVERIFIED: Record<string, ChecklistReason> = {\n")
        fh.write("  ...Object.fromEntries(PLANT_SLUGS.map((slug) => [slug, PLANT_REASON])),\n")
        fh.write("  ...Object.fromEntries(INSECT_SLUGS.map((slug) => [slug, INSECT_REASON])),\n")
        fh.write("}\n")
        fh.write("\nexport const CHECKLIST_SLUGS = new Set([...PLANT_SLUGS, ...INSECT_SLUGS])\n")

    # ফেচ স্ক্রিপ্টগুলোর (GBIF ছবি, GBIF বিস্তারিত তথ্য, Wikidata তথ্য, উইকিপিডিয়া অংশ) ইনপুট
    fetch_all = plant_info["fetch"] + insect_info["fetch"]
    if not args.no_fetch:
        os.makedirs(os.path.join(ROOT, "biodiversity-work", "in"), exist_ok=True)
        with open(os.path.join(ROOT, "biodiversity-work", "in", "fetch-species.json"), "w", encoding="utf-8") as fh:
            json.dump(fetch_all, fh, ensure_ascii=False, separators=(",", ":"))
        # GBIF যে নামগুলো গোত্রে স্থাপন করতে পারেনি — fetch_inat_taxa.py সেগুলোর শ্রেণিবিন্যাস iNaturalist থেকে আনে
        unplaced = [{"name": n, "id": INAT[n]["id"], "ancestry": INAT[n].get("ancestry") or ""}
                    for n in insect_info["stats"].get("skipped_names", []) if n in INAT and n not in INAT_TAXA]
        with open(os.path.join(ROOT, "biodiversity-work", "in", "unplaced-insects.json"), "w", encoding="utf-8") as fh:
            json.dump(unplaced, fh, ensure_ascii=False, indent=1)
        print("unplaced names for iNaturalist:", len(unplaced))
    print("fetch input:", len(fetch_all), "species;", sum(1 for e in fetch_all if not e["image"]), "without image")

    report = {
        "plants": plant_info["stats"], "insects": insect_info["stats"],
        "files": {"plants": plant_files, "insects": insect_files, "media": len(media), "illustrations": len(own), "gaps": len(gaps),
                  "status_slugs": len(slugs),
                  "merges": merges},
        "coverage": {"plants": coverage(plants), "insects": coverage(insects)},
    }
    os.makedirs(os.path.join(OUT, "checklist"), exist_ok=True)
    with open(os.path.join(OUT, "checklist", "report.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=2)
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
