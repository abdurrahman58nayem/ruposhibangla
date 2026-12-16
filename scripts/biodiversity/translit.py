#!/usr/bin/env python3
"""Romanised Bangla (and English) vernacular names -> Bangla script, best effort.

The vascular-plant checklist gives vernacular names only in Latin letters
("Lal shapla", "Shial buka", "Bara guthubi"). For taxa that have no Bengali label in
Wikidata / bn.wikipedia this module turns the first vernacular name into a Bangla
display name. The romanised spelling is always kept in `otherNames`, so nothing is lost,
and the record stays `partial`.

It is a phonetic transliteration with a dictionary of the common, irregular words.
"""
from __future__ import annotations

import re

# --- irregular / conventional spellings -------------------------------------------------
WORDS = {
    # adjectives and common qualifiers
    "bara": "বড়", "baro": "বড়", "bora": "বড়", "boro": "বড়", "bada": "বড়", "bodo": "বড়",
    "chhoto": "ছোট", "chhota": "ছোট", "choto": "ছোট", "soto": "ছোট", "suta": "ছোট",
    "kalo": "কালো", "kala": "কালো", "kalo-": "কালো",
    "lal": "লাল", "shada": "সাদা", "sada": "সাদা", "shet": "সাদা", "set": "সাদা", "shworgo": "স্বর্গ",
    "nil": "নীল", "neel": "নীল", "holud": "হলুদ", "halud": "হলুদ", "holde": "হলুদ", "holdey": "হলুদ",
    "shobuj": "সবুজ", "sabuj": "সবুজ", "shabuj": "সবুজ",
    "deshi": "দেশি", "desi": "দেশি", "bilati": "বিলাতি", "bilat": "বিলাতি", "bideshi": "বিদেশি",
    "jangli": "জঙ্গলি", "jongli": "জঙ্গলি", "jungli": "জঙ্গলি", "jangal": "জঙ্গল", "jongol": "জঙ্গল",
    "pahari": "পাহাড়ি", "paharia": "পাহাড়ি", "sylheti": "সিলেটি", "assami": "আসামি", "khasia": "খাসিয়া",
    "china": "চীনা", "chinese": "চীনা", "japani": "জাপানি", "java": "জাভা", "java-": "জাভা", "lanka": "লঙ্কা",
    "bangla": "বাংলা", "shamudra": "সমুদ্র", "samudra": "সমুদ্র", "shamudrik": "সামুদ্রিক",
    "bon": "বন", "ban": "বন", "bana": "বন্য", "bonya": "বন্য", "buno": "বুনো",
    "pata": "পাতা", "pat": "পাতা", "pati": "পাতি", "panti": "পাতি",
    "phul": "ফুল", "ful": "ফুল", "phool": "ফুল", "gachh": "গাছ", "gach": "গাছ", "gacch": "গাছ",
    "lata": "লতা", "lota": "লতা", "lati": "লতি", "koli": "কলি", "koli-": "কলি",
    "ghas": "ঘাস", "ghash": "ঘাস", "ghasi": "ঘাস", "gaas": "ঘাস", "gas": "ঘাস",
    "kanta": "কাঁটা", "kanta-": "কাঁটা", "kanti": "কাঁটি", "kata": "কাটা", "kati": "কাটি",
    "bish": "বিষ", "bishkatali": "বিষকাটালি", "bishkathali": "বিষকাটালি", "bishkantali": "বিষকাঁটালি",
    "bishkant": "বিষকাঁটা", "katali": "কাটালি", "kathali": "কাটালি",
    "pani": "পানি", "panir": "পানির", "panimorich": "পানিমরিচ", "pani-": "পানি",
    "morich": "মরিচ", "marich": "মরিচ", "moricha": "মরিচা",
    "shial": "শিয়াল", "shyal": "শিয়াল", "shial-": "শিয়াল",
    "buka": "বুকা", "dumur": "ডুমুর", "dhimur": "ডিমুর",
    "alu": "আলু", "alu-": "আলু", "kachu": "কচু", "kochu": "কচু", "kachua": "কচুয়া", "kachu-": "কচু",
    "begun": "বেগুন", "shim": "শিম", "sim": "শিম", "lau": "লাউ", "kumro": "কুমড়ো", "kumor": "কুমড়ো",
    "dhan": "ধান", "dhaner": "ধানের", "shak": "শাক", "sak": "শাক", "shakh": "শাক",
    "bansh": "বাঁশ", "bans": "বাঁশ", "bash": "বাঁশ", "bansh-": "বাঁশ",
    "khejur": "খেজুর", "khejurer": "খেজুরের", "supari": "সুপারি", "guya": "গুয়া", "gua": "গুয়া",
    "am": "আম", "jam": "জাম", "jamrul": "জামরুল", "lebu": "লেবু", "kola": "কলা", "amra": "আমড়া",
    "tetul": "তেঁতুল", "dalim": "ডালিম", "kamranga": "কামরাঙা", "golap": "গোলাপ", "golapi": "গোলাপি",
    "jui": "যুঁই", "jui-": "যুঁই", "joba": "জবা", "jarul": "জড়ুল", "krishnochura": "কৃষ্ণচূড়া",
    "shapla": "শাপলা", "padma": "পদ্ম", "kolmi": "কলমি", "kalmi": "কলমি", "helencha": "হেলেঞ্চা",
    "dheki": "ঢেকি", "dhekia": "ঢেকিয়া", "pakha": "পাখা", "pankha": "পাখা", "talpakha": "তালপাতা",
    "jhunjhuni": "ঝুঁঝুনি", "jhunjhuni-": "ঝুঁঝুনি", "kunch": "কুঁচ", "kunch-": "কুঁচ",
    "alkushi": "আলকুশি", "alkusi": "আলকুশি", "chita": "চিতা", "chitagong": "চট্টগ্রাম",
    "nata": "নাটা", "nata-": "নাটা", "batna": "বাতনা", "gab": "গাব", "gab-": "গাব",
    "koroi": "কড়ই", "karoi": "কড়ই", "shimul": "শিমুল", "simul": "শিমুল", "pipul": "পিপুল",
    "bot": "বট", "bhat": "ভাত", "bhata": "ভাতা", "bhuta": "ভুট্টা", "bhuitta": "ভুট্টা",
    "udhal": "উদাল", "udal": "উদাল", "jhula": "ঝুলা", "jhara": "ঝরা", "kath": "কাঠ", "kath-": "কাঠ",
    "dudh": "দুধ", "dudhi": "দুধি", "tita": "তিতা", "tita-": "তিতা", "mota": "মোটা", "lamba": "লম্বা",
    "lombu": "লম্বু", "chikna": "চিকনা", "chikon": "চিকন", "ranga": "রাঙা", "rangan": "রাঙান",
    "rakta": "রক্ত", "sonali": "সোনালি", "sony": "সোনা", "suna": "সোনা", "swarna": "স্বর্ণ",
    "swarrna": "স্বর্ণ", "swarrnalata": "স্বর্ণলতা", "karpur": "কর্পূর", "karpur-": "কর্পূর",
    "chandan": "চন্দন", "elachi": "এলাচি", "ada": "আদা", "ada-": "আদা", "basak": "বাসক",
    "pudina": "পুদিনা", "tulsi": "তুলসি", "kalotulsi": "কালো তুলসি", "nima": "নিম", "nim": "নিম",
    "ashok": "অশোক", "chalta": "চালতা", "amla": "আমলা", "amloki": "আমলকী", "haritoki": "হরীতকী",
    "beler": "বেলের", "bel": "বেল", "kafur": "কাফুর", "mula": "মূলা", "muli": "মুলি",
    "danta": "দাঁতা", "dant": "দাঁত", "danta-": "দাঁতা", "shingra": "শিংড়া", "singra": "শিংড়া",
    "chingri": "চিংড়ি", "kakra": "কাঁকড়া", "kankra": "কাঁকড়া", "shamuk": "শামুক", "jhinuk": "ঝিনুক",
    "machh": "মাছ", "mach": "মাছ", "machhi": "মাছি", "machh-": "মাছ", "poka": "পোকা", "poka-": "পোকা",
    "foring": "ফড়িং", "phoring": "ফড়িং", "projapoti": "প্রজাপতি", "moumachhi": "মৌমাছি",
    "ghora": "ঘোড়া", "ghori": "ঘোড়ি", "bhora": "ভোড়া", "khora": "খোড়া", "chhora": "ছোড়া", "jhora": "ঝোড়া",
    "dhora": "ধোড়া", "nora": "নোড়া", "shora": "সোড়া", "bhori": "ভোড়ি", "khori": "খোড়ি", "chhori": "ছোড়ি",
    "jhori": "ঝোড়ি", "dhori": "ধোড়ি", "gori": "গড়ি", "bori": "বড়ি", "kori": "কড়ি", "dori": "দড়ি",
    "jori": "জড়ি", "nori": "নড়ি", "pori": "পড়ি", "koro": "কড়ো", "goro": "গড়ো", "doro": "দড়ো", "joro": "জড়ো",
    "noro": "নড়ো", "toro": "তড়ো", "moro": "মড়ো", "loro": "লড়ো", "soro": "সড়ো", "horo": "হড়ো",
    "morich-": "মরিচ", "horin": "হরিণ", "porich": "পরিচ", "shobuj-": "সবুজ", "kotha": "কথা",
    "dopati": "দোপাটি", "bheduli": "ভেঁড়ুলি", "murali": "মুরালি", "keshori": "কেশরী", "tasbi": "তসবি",
    "bichuti": "বিছুটি", "bichuti-": "বিছুটি", "kakua": "কাকুয়া", "kak": "কাক", "kalia": "কালিয়া",
    "chagal": "ছাগল", "chagol": "ছাগল", "mug": "মুগ", "keya": "কেয়া", "keora": "কেওড়া", "kewra": "কেওড়া",
    "bet": "বেত", "bet-": "বেত", "gol": "গোল", "gola": "গোলা", "pan": "পান", "phalka": "ফালকা",
    "fulka": "ফুলকা", "jhaji": "ঝাঁঝি", "mutha": "মুঠা", "koni": "কনি", "bati": "বাতি", "bati-": "বাতি",
    "laci": "লসি", "luci": "লুসি", "dula": "দুলা", "tula": "তুলা", "leja": "লেজা", "leza": "লেজা",
    "mala": "মালা", "ram": "রাম", "raj": "রাজ", "rani": "রানী", "rini": "রানী", "nona": "নোনা", "nona-": "নোনা",
    "lona": "লোনা", "khara": "খাড়া", "khuda": "খুদা", "khudi": "খুদি", "khudijam": "খুদিজাম",
    "sukhdarshan": "সুখদর্শন", "sukh": "সুখ", "shukh": "সুখ", "bahari": "বাহারি", "bahari-": "বাহারি",
    "basanta": "বসন্ত", "jharna": "ঝরনা", "chapa": "চাঁপা", "chapra": "চাপড়া", "charkatateris": "চারকাঁটাতেরি",
    "kalabati": "কালাবতী", "lalana": "লালনা", "lal-": "লাল", "nilpata": "নীলপাতা", "satpata": "সাতপাতা",
    "kanta-": "কাঁটা", "kanta-mandar": "কাঁটা মান্দার", "mandar": "মান্দার", "mander": "মান্দার",
    "modi": "মদি", "madar": "মাদার", "akanda": "আকন্দ", "akand": "আকন্দ", "kurchi": "কুর্চি",
    "sarpagandha": "সর্পগন্ধা", "ghritokumari": "ঘৃতকুমারী", "patharkuchi": "পাথরকুচি",
    "shialbuka": "শিয়ালবুকা", "shial-buka": "শিয়ালবুকা", "shialbuka-": "শিয়ালবুকা",
    "ghurni": "ঘূর্ণি", "jihbba": "জিহ্বা", "biskatali": "বিষকাটালি", "bishkatali-": "বিষকাটালি",
    "ceylon": "সিলন", "swarnajhara": "স্বর্ণঝরা", "swarnalata": "স্বর্ণলতা", "kumarilata": "কুমারীলতা",
    "gynura": "গাইনুরা", "gabgachh": "গাবগাছ", "sotopata": "সতপাতা", "dherosh": "ঢেরস", "dondokalosh": "দন্দকলশ",
    "chiknabizi": "চিকনাবিজি", "ganga": "গঙ্গা", "gangasag": "গঙ্গাসাগ", "singara": "সিংড়া", "tengra": "টেংরা",
    "jom": "জম", "jhora-": "ঝরা", "khalisha": "খলিশা", "khalish": "খলিশ", "bhui": "ভূঁই", "bhui-": "ভূঁই",
    "dholi": "ধলি", "dhol": "ধল", "sheti": "সেতি", "shet-": "সাদা", "gachh-": "গাছ", "pata-": "পাতা",
    "kadam": "কদম", "halde": "হলুদ", "rambha": "রামভা", "rambha-": "রামভা",
    # English words that occur in the checklist
    "fern": "ফার্ন", "orchid": "অর্কিড", "fimbry": "ফিম্ব্রি", "palm": "পাম", "lily": "লিলি", "plant": "প্ল্যান্ট",
    "tree": "ট্রি", "pine": "পাইন", "silver": "সিলভার", "jasmine": "জ্যাসমিন", "eucalyptus": "ইউক্যালিপ্টাস",
    "begonia": "বেগোনিয়া", "dracaena": "ড্রাকেনা", "globba": "গ্লোবা", "liparis": "লিপারিস", "lobel": "লোবেল",
    "aspleen": "অ্যাসপ্লিন", "spleenwort": "স্প্লিনওয়ার্ট", "grass": "গ্রাস", "sedge": "সেজ",
    "common": "কমন", "marsh": "মার্শ", "water": "ওয়াটার", "river": "রিভার", "red": "রেড", "white": "হোয়াইট",
    "black": "ব্ল্যাক", "yellow": "ইয়েলো", "blue": "ব্লু", "green": "গ্রিন", "wild": "ওয়াইল্ড",
    "indian": "ইন্ডিয়ান", "american": "আমেরিকান", "african": "আফ্রিকান", "australian": "অস্ট্রেলিয়ান",
    "japanese": "জাপানিজ", "chinese-": "চাইনিজ", "giant": "জায়ান্ট", "small": "স্মল", "large": "লার্জ",
    "dwarf": "ডোয়ার্ফ", "creeping": "ক্রিপিং", "climbing": "ক্লাইম্বিং", "swamp": "সোয়াম্প", "field": "ফিল্ড",
    "bottle": "বটল", "brush": "ব্রাশ", "spider": "স্পাইডার", "lotus": "লোটাস", "pea": "পি", "bean": "বিন",
    "mint": "মিন্ট", "rose": "রোজ", "fig": "ফিগ", "yam": "ইয়াম", "ginger": "জিঞ্জার", "turmeric": "টারমেরিক",
    "cucumber": "কিউকাম্বার", "gourd": "গোর্ড", "melon": "মেলন", "spinach": "স্পিনাচ", "cress": "ক্রেস",
    "mustard": "মাস্টার্ড", "sesame": "সেসেম", "cotton": "কটন", "jute": "জুট", "hemp": "হেম্প",
    "flax": "ফ্ল্যাক্স", "castor": "ক্যাস্টর", "cassava": "কাসাভা", "rubber": "রাবার", "tobacco": "টোব্যাকো",
    "sugar": "সুগার", "cane": "কেন", "bamboo": "ব্যাম্বু", "mango": "ম্যাঙ্গো", "lemon": "লেমন",
    "orange": "অরেঞ্জ", "apple": "আপেল", "berry": "বেরি", "cherry": "চেরি", "plum": "প্লাম",
    "peach": "পিচ", "pear": "পেয়ার", "guava": "গুয়াভা", "papaya": "পেঁপে", "coconut": "কোকোনাট",
    "banana": "বানানা", "coffee": "কফি", "tea": "টি", "cocoa": "কোকো", "clove": "ক্লোভ",
    "cinnamon": "সিনামন", "cardamom": "কার্ডামম", "pepper": "পেপার", "cactus": "ক্যাকটাস",
    "lupin": "লুপিন", "aster": "অ্যাস্টার", "daisy": "ডেইজি", "violet": "ভায়োলেট", "iris": "আইরিস",
    "amaranth": "অ্যামারান্থ", "solanum": "সোলানাম", "nightshade": "নাইটশেড", "pokeweed": "পোকউইড",
    "knotweed": "নটউইড", "smartweed": "স্মার্টউইড", "buckwheat": "বাকহুইট", "sedge-": "সেজ",
    "morning": "মর্নিং", "glory": "গ্লোরি", "sunflower": "সানফ্লাওয়ার", "marigold": "ম্যারিগোল্ড",
    "zinnia": "জিনিয়া", "cosmos": "কসমস", "petunia": "পিটুনিয়া", "gladiolus": "গ্লাডিওলাস",
    "hibiscus": "হিবিসকাস", "oleander": "ওলিয়ান্ডার", "periwinkle": "পেরিউইঙ্কল", "balsam": "বালসাম",
    "touch-me-not": "টাচ-মি-নট", "portulaca": "পোর্টুলাকা", "purslane": "পার্সলেন", "lotus-": "লোটাস",
    "water lily": "ওয়াটার লিলি", "duckweed": "ডাকউইড", "pondweed": "পন্ডউইড", "milfoil": "মিলফয়েল",
    "hydrilla": "হাইড্রিলা", "vallisneria": "ভ্যালিসনেরিয়া", "arrowhead": "অ্যারোহেড",
    "butterfly": "বাটারফ্লাই", "moth": "মথ", "beetle": "বিটল", "bug": "বাগ", "ant": "অ্যান্ট",
    "bee": "বি", "wasp": "ওয়াস্প", "fly": "ফ্লাই", "mosquito": "মসকুইটো", "dragonfly": "ড্রাগনফ্লাই",
    "damselfly": "ড্যামসেলফ্লাই", "grasshopper": "গ্রাসহপার", "locust": "লোকাস্ট", "cricket": "ক্রিকেট",
    "termite": "টারমাইট", "aphid": "অ্যাফিড", "scale": "স্কেল", "thrips": "থ্রিপস", "mite": "মাইট",
    "spider-": "স্পাইডার", "scorpion": "স্কর্পিয়ন", "snail": "স্নেইল", "slug": "স্লাগ", "crab": "ক্র্যাব",
    "shrimp": "শ্রিম্প", "prawn": "প্রন", "lobster": "লবস্টার", "jellyfish": "জেলিফিশ", "octopus": "অক্টোপাস",
    "squid": "স্কুইড", "starfish": "স্টারফিশ", "earthworm": "আর্থওয়ার্ম", "leech": "লিচ", "millipede": "মিলিপিড",
    "centipede": "সেন্টিপিড", "butterfly-": "বাটারফ্লাই",
}

CONS = [
    ("chh", "ছ"), ("ch", "চ"), ("zh", "ঝ"), ("ck", "ক"), ("bh", "ভ"), ("dh", "ধ"), ("gh", "ঘ"), ("jh", "ঝ"), ("kh", "খ"),
    ("ph", "ফ"), ("th", "থ"), ("sh", "শ"), ("ng", "ং"), ("nk", "ঙ্ক"), ("ngk", "ঙ্ক"),
    ("b", "ব"), ("d", "দ"), ("g", "গ"), ("j", "জ"), ("k", "ক"), ("l", "ল"), ("m", "ম"), ("n", "ন"),
    ("p", "প"), ("r", "র"), ("s", "স"), ("t", "ত"), ("f", "ফ"), ("h", "হ"), ("y", "য়"), ("z", "জ"),
    ("v", "ভ"), ("x", "ক্স"), ("q", "ক"), ("c", "ক"),
]
# roman -> (kar, independent letter)
VOWS = [
    ("aa", "া", "আ"), ("ee", "ী", "ঈ"), ("oo", "ূ", "ঊ"), ("a", "া", "আ"), ("i", "ি", "ই"),
    ("u", "ু", "উ"), ("e", "ে", "এ"), ("o", "ো", "ও"),
]


def _explicit_o(w: str, i: int) -> bool:
    """Is the 'o' at index i the written ো-kar (rather than the inherent vowel)?"""
    rest = w[i + 1:]
    if not rest:
        return True
    if rest.startswith("w") and len(rest) > 1 and rest[1] in "aeiou":
        return True
    if rest.startswith("i") and len(rest) > 1 and rest[1] not in "aeiou":
        return True
    return False


def _word(w: str) -> str:
    w = w.lower()
    if w in WORDS:
        return WORDS[w]
    if "-" in w:
        return "-".join(_word(part) for part in w.split("-") if part)
    if w.endswith("lata") and len(w) > 5:
        return _word(w[:-4]) + "লতা"
    out: list[str] = []
    i, n = 0, len(w)
    prev_cons = False   # previous unit was a consonant letter (kar may attach)
    prev_vowel = False  # previous unit was a vowel (a glide য় is needed before the next vowel)
    while i < n:
        ch = w[i]
        # diphthongs
        two = w[i:i + 2]
        if two == "ai":
            if i + 2 == n:
                out.append("াই" if prev_cons else "আই")
            else:
                out.append("ৈ" if prev_cons else "ঐ")
            prev_cons, prev_vowel = False, True
            i += 2
            continue
        if two == "oi":
            if i + 2 == n:
                out.append("ই" if prev_cons else "ওই")
            else:
                out.append("োয়" if prev_cons else "ওয়")
            prev_cons, prev_vowel = False, True
            i += 2
            continue
        if two == "au":
            out.append(("াউ" if i + 2 == n else "ৌ") if prev_cons else ("আউ" if i + 2 == n else "ঔ"))
            prev_cons, prev_vowel = False, True
            i += 2
            continue
        if two == "ou":
            out.append("ৌ" if prev_cons else "ঔ")
            prev_cons, prev_vowel = False, True
            i += 2
            continue
        # nasalisation: an + consonant -> াঁ, un + consonant -> ুঁ; ang/ung/ing/ong -> ং
        if ch in "auio" and w[i + 1:i + 2] == "n" and i + 2 < n and w[i + 2] not in "aeiouy":
            if w[i + 2] == "g" and i + 3 < n:
                out.append({"a": "াং", "u": "ুং", "i": "িং", "o": "োং"}[ch])
                prev_cons, prev_vowel = False, True
                i += 3
                continue
            if ch in "au":
                out.append("াঁ" if ch == "a" else "ুঁ")
                prev_cons, prev_vowel = False, True
                i += 2
                continue
        if ch == "w":
            if prev_cons:
                out.append("্ব")
                prev_cons = True
            elif prev_vowel or not out:
                out.append("য়")
                prev_cons = True
            else:
                out.append("ও")
                prev_cons, prev_vowel = False, True
            i += 1
            continue
        matched = False
        for roman, kar, indep in VOWS:
            if w.startswith(roman, i):
                if prev_cons:
                    if roman == "o" and not _explicit_o(w, i):
                        pass  # inherent vowel, not written
                    else:
                        out.append(kar)
                elif prev_vowel:
                    out.append("য়" + kar)
                else:
                    out.append(indep)
                prev_cons, prev_vowel = False, True
                i += len(roman)
                matched = True
                break
        if matched:
            continue
        for roman, bangla in CONS:
            if w.startswith(roman, i):
                if prev_cons:
                    out.append("্")
                out.append(bangla)
                prev_cons, prev_vowel = True, False
                i += len(roman)
                matched = True
                break
        if matched:
            continue
        if ch.isdigit():
            out.append("০১২৩৪৫৬৭৮৯"[int(ch)])
        elif ch in "-–—/":
            out.append("-")
        elif ch in ".,'()":
            pass
        i += 1
    return "".join(out)


# ---------------------------------------------------------------------------------------------
# English common names -> Bangla (used for insect names that have no Bengali label)
# ---------------------------------------------------------------------------------------------
EN_WORDS = {
    "the": "দ্য", "and": "অ্যান্ড", "of": "অব", "me": "মি", "not": "নট", "forget": "ফরগেট", "forget-me-not": "ফরগেট-মি-নট",
    "common": "কমন", "great": "গ্রেট", "grey": "গ্রে", "gray": "গ্রে", "red": "রেড", "blue": "ব্লু", "green": "গ্রিন",
    "yellow": "ইয়েলো", "white": "হোয়াইট", "black": "ব্ল্যাক", "brown": "ব্রাউন", "orange": "অরেঞ্জ", "purple": "পার্পল",
    "pale": "পেইল", "dark": "ডার্ক", "light": "লাইট", "small": "স্মল", "large": "লার্জ", "giant": "জায়ান্ট", "dwarf": "ডোয়ার্ফ",
    "tiger": "টাইগার", "crow": "ক্রো", "gull": "গাল", "tip": "টিপ", "ring": "রিং", "five": "ফাইভ", "four": "ফোর",
    "three": "থ্রি", "two": "টু", "six": "সিক্স", "seven": "সেভেন", "eight": "এইট", "nine": "নাইন", "ten": "টেন",
    "peacock": "পিকক", "pansy": "প্যান্সি", "leopard": "লেপার্ড", "lime": "লাইম", "lemon": "লেমন", "castor": "ক্যাস্টর",
    "sergeant": "সার্জেন্ট", "helen": "হেলেন", "mormon": "মরমন", "albatross": "অ্যালবাট্রস", "psyche": "সাইকি",
    "pioneer": "পায়োনিয়ার", "wanderer": "ওয়ান্ডারার", "evening": "ইভনিং", "nawab": "নবাব", "judy": "জুডি",
    "plum": "প্লাম", "punchinello": "পাঞ্চিনেলো", "zebra": "জেব্রা", "pea": "পি", "grass": "গ্রাস", "flash": "ফ্ল্যাশ",
    "yam": "ইয়াম", "fly": "ফ্লাই", "eggfly": "এগফ্লাই", "palmfly": "পামফ্লাই", "yamfly": "ইয়ামফ্লাই",
    "lineblue": "লাইনব্লু", "silverline": "সিলভারলাইন", "bluebottle": "ব্লুবটল", "bushbrown": "বুশব্রাউন",
    "lacewing": "লেসউইং", "imperial": "ইম্পেরিয়াল", "club": "ক্লাব", "beak": "বিক", "cruiser": "ক্রুজার",
    "yeoman": "ইয়োম্যান", "tawny": "টনি", "coster": "কস্টার", "striped": "স্ট্রাইপড", "banded": "ব্যান্ডেড",
    "mottled": "মটলড", "glassy": "গ্লাসি", "angled": "অ্যাঙ্গেলড", "danaid": "ডানাইড", "emigrant": "এমিগ্র্যান্ট",
    "cerulean": "সেরুলিয়ান", "jezebel": "জেজেবেল", "sailor": "সেইলর", "rose": "রোজ", "jay": "জে", "birdwing": "বার্ডউইং",
    "swallowtail": "সোয়ালোটেইল", "apollo": "অ্যাপোলো", "bird": "বার্ড", "wing": "উইং", "winged": "উইংড",
    "butterfly": "বাটারফ্লাই", "moth": "মথ", "skipper": "স্কিপার", "swift": "সুইফট", "dart": "ডার্ট", "flat": "ফ্ল্যাট",
    "awlet": "অলেট", "awking": "অকিং", "oakblue": "ওকব্লু", "blue": "ব্লু", "pierrot": "পিয়েরো", "monkey": "মাঙ্কি",
    "puzzle": "পাজল", "wizard": "উইজার্ড", "harlequin": "হার্লেকুইন", "archduke": "আর্চডিউক", "duke": "ডিউক",
    "prince": "প্রিন্স", "rajah": "রাজা", "emperor": "এম্পেরর", "courtier": "কোর্টিয়ার", "baron": "ব্যারন",
    "count": "কাউন্ট", "duchess": "ডাচেস", "marquis": "মার্কুইস", "lancer": "ল্যান্সার", "sergeant": "সার্জেন্ট",
    "commander": "কমান্ডার", "captain": "ক্যাপ্টেন", "soldier": "সোলজার", "officer": "অফিসার", "pilot": "পাইলট",
    "wanderer": "ওয়ান্ডারার", "vagrant": "ভ্যাগ্র্যান্ট", "novice": "নভিস", "beginner": "বিগিনার", "common": "কমন",
    "Indian": "ইন্ডিয়ান", "indian": "ইন্ডিয়ান", "bengal": "বেঙ্গল", "bengaluru": "বেঙ্গালুরু", "ceylon": "সিলন",
    "japanese": "জাপানিজ", "chinese": "চাইনিজ", "american": "আমেরিকান", "african": "আফ্রিকান", "european": "ইউরোপিয়ান",
    "australian": "অস্ট্রেলিয়ান", "asian": "এশিয়ান", "tropical": "ট্রপিক্যাল", "marsh": "মার্শ", "water": "ওয়াটার",
    "river": "রিভার", "pond": "পন্ড", "lake": "লেক", "swamp": "সোয়াম্প", "forest": "ফরেস্ট", "tree": "ট্রি",
    "bush": "বুশ", "grass": "গ্রাস", "leaf": "লিফ", "flower": "ফ্লাওয়ার", "fruit": "ফ্রুট", "seed": "সিড",
    "beetle": "বিটল", "bug": "বাগ", "ant": "অ্যান্ট", "bee": "বি", "wasp": "ওয়াস্প", "mosquito": "মসকুইটো",
    "dragonfly": "ড্রাগনফ্লাই", "damselfly": "ড্যামসেলফ্লাই", "grasshopper": "গ্রাসহপার", "locust": "লোকাস্ট",
    "cricket": "ক্রিকেট", "termite": "টারমাইট", "aphid": "অ্যাফিড", "thrips": "থ্রিপস", "mite": "মাইট",
    "spider": "স্পাইডার", "scorpion": "স্কর্পিয়ন", "snail": "স্নেইল", "slug": "স্লাগ", "crab": "ক্র্যাব",
    "shrimp": "শ্রিম্প", "prawn": "প্রন", "lobster": "লবস্টার", "jellyfish": "জেলিফিশ", "octopus": "অক্টোপাস",
    "squid": "স্কুইড", "starfish": "স্টারফিশ", "earthworm": "আর্থওয়ার্ম", "leech": "লিচ", "millipede": "মিলিপিড",
    "centipede": "সেন্টিপিড", "weevil": "উইভিল", "borer": "বোরার", "hopper": "হপার", "leafhopper": "লিফহপার",
    "planthopper": "প্ল্যান্টহপার", "cicada": "সিকাডা", "stink": "স্টিঙ্ক", "shield": "শিল্ড", "jewel": "জুয়েল",
    "longhorn": "লংহর্ন", "scarab": "স্ক্যারাব", "dung": "ডাং", "ladybird": "লেডিবার্ড", "ladybug": "লেডিবাগ",
    "firefly": "ফায়ারফ্লাই", "glowworm": "গ্লোওয়ার্ম", "silk": "সিল্ক", "atlas": "অ্যাটলাস", "hawk": "হক",
    "swallow": "সোয়ালো", "swift": "সুইফট", "tiger": "টাইগার", "tussock": "টাসক", "bagworm": "ব্যাগওয়ার্ম",
    "horn": "হর্ন", "wasp": "ওয়াস্প", "sawfly": "সফ্লাই", "gall": "গল", "mantis": "ম্যান্টিস", "stick": "স্টিক",
    "silverfish": "সিলভারফিশ", "cockroach": "ককরোচ", "earwig": "ইয়ারউইগ", "mayfly": "মেফ্লাই", "caddis": "ক্যাডিস",
    "lacewing": "লেসউইং", "antlion": "অ্যান্টলায়ন", "scorpionfly": "স্কর্পিয়নফ্লাই", "alderfly": "অল্ডারফ্লাই",
    "dobsonfly": "ডবসনফ্লাই", "snakefly": "স্নেকফ্লাই", "whitefly": "হোয়াইটফ্লাই", "leafminer": "লিফমাইনার",
    "fruitfly": "ফ্রুটফ্লাই", "hoverfly": "হভারফ্লাই", "blowfly": "ব্লোফ্লাই", "housefly": "হাউসফ্লাই",
    "botfly": "বটফ্লাই", "gnat": "ন্যাট", "midge": "মিজ", "sandfly": "স্যান্ডফ্লাই", "tsetse": "সিসি",
    "flea": "ফ্লি", "louse": "লাউস", "lice": "লাইস", "tick": "টিক", "webspinner": "ওয়েবস্পিনার",
    "redeye": "রেডআই", "mime": "মাইম", "awl": "অল", "awlking": "অলকিং", "fidget": "ফিজেট", "flitter": "ফ্লিটার",
    "demon": "ডেমন", "angle": "অ্যাঙ্গেল", "snow": "স্নো", "shot": "শট", "slate": "স্লেট", "indigo": "ইন্ডিগো",
    "fritillary": "ফ্রিটিল্যারি", "chocolate": "চকলেট", "tailed": "টেইলড", "plain": "প্লেইন", "paris": "প্যারিস",
    "spotted": "স্পটেড", "restricted": "রেস্ট্রিক্টেড", "rice": "রাইস", "dartlet": "ডার্টলেট", "dull": "ডাল",
    "guava": "গুয়াভা", "cotton": "কটন", "jute": "জুট", "hemp": "হেম্প", "flax": "ফ্ল্যাক্স", "cassava": "কাসাভা",
    "rubber": "রাবার", "tobacco": "টোব্যাকো", "sugar": "সুগার", "cane": "কেন", "bamboo": "ব্যাম্বু", "mango": "ম্যাঙ্গো",
    "apple": "আপেল", "berry": "বেরি", "cherry": "চেরি", "peach": "পিচ", "pear": "পেয়ার", "papaya": "পেঁপে",
    "coconut": "কোকোনাট", "banana": "বানানা", "coffee": "কফি", "tea": "টি", "cocoa": "কোকো", "clove": "ক্লোভ",
    "cinnamon": "সিনামন", "cardamom": "কার্ডামম", "pepper": "পেপার", "cactus": "ক্যাকটাস", "lupin": "লুপিন",
    "aster": "অ্যাস্টার", "daisy": "ডেইজি", "violet": "ভায়োলেট", "iris": "আইরিস", "amaranth": "অ্যামারান্থ",
    "nightshade": "নাইটশেড", "pokeweed": "পোকউইড", "knotweed": "নটউইড", "smartweed": "স্মার্টউইড", "buckwheat": "বাকহুইট",
    "morning": "মর্নিং", "glory": "গ্লোরি", "sunflower": "সানফ্লাওয়ার", "marigold": "ম্যারিগোল্ড", "zinnia": "জিনিয়া",
    "cosmos": "কসমস", "petunia": "পিটুনিয়া", "gladiolus": "গ্লাডিওলাস", "hibiscus": "হিবিসকাস", "oleander": "ওলিয়ান্ডার",
    "periwinkle": "পেরিউইঙ্কল", "balsam": "বালসাম", "portulaca": "পোর্টুলাকা", "purslane": "পার্সলেন",
    "duckweed": "ডাকউইড", "pondweed": "পন্ডউইড", "milfoil": "মিলফয়েল", "hydrilla": "হাইড্রিলা",
    "vallisneria": "ভ্যালিসনেরিয়া", "arrowhead": "অ্যারোহেড", "mint": "মিন্ট", "fig": "ফিগ", "ginger": "জিঞ্জার",
    "turmeric": "টারমেরিক", "cucumber": "কিউকাম্বার", "gourd": "গোর্ড", "melon": "মেলন", "spinach": "স্পিনাচ",
    "cress": "ক্রেস", "mustard": "মাস্টার্ড", "sesame": "সেসেম", "wild": "ওয়াইল্ড", "creeping": "ক্রিপিং",
    "climbing": "ক্লাইম্বিং", "field": "ফিল্ড", "bottle": "বটল", "brush": "ব্রাশ", "lotus": "লোটাস",
    "bean": "বিন", "fern": "ফার্ন", "orchid": "অর্কিড", "fimbry": "ফিম্ব্রি", "palm": "পাম", "lily": "লিলি",
    "plant": "প্ল্যান্ট", "pine": "পাইন", "silver": "সিলভার", "jasmine": "জ্যাসমিন", "eucalyptus": "ইউক্যালিপ্টাস",
    "begonia": "বেগোনিয়া", "dracaena": "ড্রাকেনা", "globba": "গ্লোবা", "liparis": "লিপারিস", "lobel": "লোবেল",
    "aspleen": "অ্যাসপ্লিন", "spleenwort": "স্প্লিনওয়ার্ট", "sedge": "সেজ", "thuja": "থুজা", "gynura": "গাইনুরা",
}

EN_CONS = [
    ("tch", "চ"), ("ch", "চ"), ("sh", "শ"), ("th", "থ"), ("ph", "ফ"), ("ck", "ক"), ("ng", "ং"), ("qu", "কোয়"),
    ("wh", "ওয়"), ("kn", "ন"), ("wr", "র"), ("gh", "গ"), ("ck", "ক"), ("ll", "ল"), ("ss", "স"), ("ff", "ফ"),
    ("b", "ব"), ("c", "ক"), ("d", "ড"), ("f", "ফ"), ("g", "গ"), ("h", "হ"), ("j", "জ"), ("k", "ক"), ("l", "ল"),
    ("m", "ম"), ("n", "ন"), ("p", "প"), ("r", "র"), ("s", "স"), ("t", "ট"), ("v", "ভ"), ("w", "ওয়"), ("x", "ক্স"),
    ("z", "জ"), ("y", "য়"),
]
EN_VOWS = [("ee", "ী", "ই"), ("oo", "ু", "উ"), ("ea", "ি", "ই"), ("a", "া", "অ্যা"), ("e", "ে", "এ"),
           ("i", "ি", "ই"), ("o", "ো", "ও"), ("u", "ু", "উ")]


def _is_c(ch: str) -> bool:
    return ch.isalpha() and ch not in "aeiou"


def _word_en(w: str) -> str:
    w = w.lower()
    if w in EN_WORDS:
        return EN_WORDS[w]
    if "-" in w:
        return "-".join(_word_en(part) for part in w.split("-") if part)
    # endings
    tail = ""
    if len(w) > 3 and w.endswith("e") and not w.endswith(("ee", "le")):
        w, tail = w[:-1], ""
    elif w.endswith("le") and len(w) > 3 and _is_c(w[-3]):
        w, tail = w[:-2], "ল"
    elif w.endswith("er") and len(w) > 3:
        w, tail = w[:-2], "ার"
    elif w.endswith("or") and len(w) > 3:
        w, tail = w[:-2], "র"
    elif w.endswith("ar") and len(w) > 3:
        w, tail = w[:-2], "ার"
    elif w.endswith("y") and len(w) > 2:
        w, tail = w[:-1], "ি" if w.endswith("l") and len(w) > 3 and w[-2] in "aeiou" else "ি"
        if w.endswith("l") and len(w) > 3 and _is_c(w[-2]):
            tail = "াই"
    out: list[str] = []
    i, n = 0, len(w)
    prev_cons = False
    while i < n:
        ch = w[i]
        two, three = w[i:i + 2], w[i:i + 3]
        if three == "tch":
            out.append("চ")
            prev_cons, i = True, i + 3
            continue
        if two == "ai":
            out.append("েই")
            prev_cons, i = False, i + 2
            continue
        if two in ("ay", "ey"):
            out.append("ে")
            prev_cons, i = False, i + 2
            continue
        if two == "ou" or two == "ow":
            if i + 2 == n and two == "ow":
                out.append("ো" if prev_cons else "ও")
            else:
                out.append("াউ" if prev_cons else "আউ")
            prev_cons, i = False, i + 2
            continue
        if two == "au":
            out.append("অ" if not prev_cons else "াউ")
            prev_cons, i = False, i + 2
            continue
        if two == "eo":
            out.append("িও" if prev_cons else "ইও")
            prev_cons, i = False, i + 2
            continue
        if ch == "y":
            if i == 0:
                out.append("ই")
            elif prev_cons:
                out.append("ি")
            else:
                out.append("য়")
            prev_cons, i = False, i + 1
            continue
        matched = False
        for roman, kar, indep in EN_VOWS:
            if w.startswith(roman, i):
                nxt = w[i + len(roman):]
                closed = bool(nxt) and _is_c(nxt[0]) and (len(nxt) == 1 or _is_c(nxt[1]))
                if roman == "a":
                    if prev_cons:
                        out.append("্যা" if closed else "া")
                    else:
                        out.append("অ্যা")
                elif roman == "u":
                    if prev_cons:
                        out.append("া" if closed else "ু")
                    else:
                        out.append("আ")
                elif roman == "o":
                    if prev_cons:
                        out.append("" if (closed or nxt) else "ো")
                    else:
                        out.append("অ" if nxt else "ও")
                elif roman == "e":
                    out.append("ে" if prev_cons else "এ")
                else:
                    out.append(kar if prev_cons else indep)
                prev_cons, i = False, i + len(roman)
                matched = True
                break
        if matched:
            continue
        if ch == "c" and w[i + 1:i + 2] in ("e", "i", "y"):
            out.append("স")
            prev_cons, i = True, i + 1
            continue
        for roman, bangla in EN_CONS:
            if w.startswith(roman, i):
                if prev_cons:
                    out.append("্")
                out.append(bangla)
                prev_cons, i = True, i + len(roman)
                matched = True
                break
        if matched:
            continue
        if ch.isdigit():
            out.append("০১২৩৪৫৬৭৮৯"[int(ch)])
        i += 1
    return "".join(out) + tail


LATIN_CONS = [
    ("ch", "ক"), ("th", "ত"), ("ph", "ফ"), ("sh", "শ"), ("ng", "ং"), ("qu", "কোয়"), ("gh", "গ"), ("ck", "ক"),
    ("b", "ব"), ("c", "ক"), ("d", "ড"), ("f", "ফ"), ("g", "গ"), ("h", "হ"), ("j", "জ"), ("k", "ক"), ("l", "ল"),
    ("m", "ম"), ("n", "ন"), ("p", "প"), ("r", "র"), ("s", "স"), ("t", "ট"), ("v", "ভ"), ("w", "ওয়"), ("x", "ক্স"),
    ("z", "জ"),
]
LATIN_VOWS = [("ae", "ি", "ই"), ("oe", "ি", "ই"), ("au", "ৌ", "অ"), ("eu", "িউ", "ইউ"), ("a", "া", "অ্যা"),
              ("e", "ে", "এ"), ("i", "ি", "ই"), ("o", "ো", "ও"), ("u", "ু", "উ"), ("y", "ি", "ই")]


def _word_latin(w: str) -> str:
    """Latin (botanical / zoological) name -> Bangla, English-style pronunciation."""
    w = w.lower().replace("cae", "ce").replace("coe", "ce").replace("gae", "ge").replace("goe", "ge")
    w = re.sub(r"(.)\1", r"\1", w)
    out: list[str] = []
    i, n = 0, len(w)
    prev_cons = False
    while i < n:
        ch = w[i]
        two = w[i:i + 2]
        if two in ("ia", "io", "iu", "ie") and prev_cons:
            out.append("িয়" + {"ia": "া", "io": "ো", "iu": "ু", "ie": "ে"}[two])
            prev_cons, i = False, i + 2
            continue
        if two == "ea":
            out.append("েয়া" if prev_cons else "এয়া")
            prev_cons, i = False, i + 2
            continue
        if two == "ng" and i + 2 < n and w[i + 2] in "aeiouy":
            if prev_cons:
                out.append("্")
            out.append("ঙ্গ")
            prev_cons, i = True, i + 2
            continue
        if two == "sc" and w[i + 2:i + 3] in ("e", "i", "y"):
            if prev_cons:
                out.append("্")
            out.append("স")
            prev_cons, i = True, i + 2
            continue
        if two == "ae" or two == "oe":
            out.append("ি" if prev_cons else "ই")
            prev_cons, i = False, i + 2
            continue
        if two == "au":
            out.append("ৌ" if prev_cons else "অ")
            prev_cons, i = False, i + 2
            continue
        if two == "eu":
            out.append("িউ" if prev_cons else "ইউ")
            prev_cons, i = False, i + 2
            continue
        matched = False
        for roman, kar, indep in LATIN_VOWS:
            if ch == roman:
                if roman == "a":
                    out.append("া" if prev_cons else "আ")
                else:
                    out.append(kar if prev_cons else indep)
                prev_cons, i = False, i + 1
                matched = True
                break
        if matched:
            continue
        if ch == "c" and w[i + 1:i + 2] in ("e", "i", "y"):
            out.append("স")
            prev_cons, i = True, i + 1
            continue
        if ch == "g" and w[i + 1:i + 2] == "e":
            out.append("জ")
            prev_cons, i = True, i + 1
            continue
        for roman, bangla in LATIN_CONS:
            if w.startswith(roman, i):
                if prev_cons and bangla != "ং":
                    out.append("্")
                out.append(bangla)
                prev_cons, i = bangla != "ং", i + len(roman)
                matched = True
                break
        if matched:
            continue
        i += 1
    return "".join(out)


def translit_latin(name: str) -> str:
    """Transliterate a Latin scientific name into Bangla script."""
    return " ".join(_word_latin(p) for p in re.split(r"\s+", (name or "").strip()) if p)


def translit_en(name: str) -> str:
    """Transliterate an English common name into Bangla script."""
    parts = [p for p in re.split(r"\s+", (name or "").strip()) if p]
    return " ".join(_word_en(re.sub(r"^[^\w]+|[^\w]+$", "", p)) for p in parts if re.sub(r"^[^\w]+|[^\w]+$", "", p))


def translit(name: str) -> str:
    """Transliterate one vernacular name (may contain several words)."""
    name = re.sub(r"\s+", " ", (name or "").strip())
    parts = [p for p in re.split(r"[\s]+", name) if p]
    out: list[str] = []
    for part in parts:
        lead = re.match(r"^[^\w]+", part)
        trail = re.search(r"[^\w]+$", part)
        core = part[lead.end() if lead else 0: len(part) - (trail.end() - trail.start() if trail else 0)]
        if not core:
            continue
        bangla = _word(core)
        if not bangla:
            continue
        if out and bangla.startswith("লতা") and len(bangla) <= 3:
            out[-1] += bangla  # -lata is written joined: পানিলতা, স্বর্ণলতা
        else:
            out.append(bangla)
    return " ".join(out)


def first_name(vernacular: str) -> str:
    """The first of several ';'/','-separated vernacular names."""
    for part in re.split(r"[;,/]", vernacular or ""):
        part = part.strip()
        if part:
            return part
    return ""


if __name__ == "__main__":
    import sys
    for line in sys.stdin:
        line = line.rstrip("\n")
        if line:
            print(f"{line}\t{translit(first_name(line))}")
