#!/usr/bin/env python3
"""Validate data/dinosaurs.json and generate data/dinosaurs.js.

The game loads data/dinosaurs.js with a regular <script> tag, so index.html
works when opened straight from disk (file://). Browsers block fetch() of
local JSON files, which is why the JS copy exists.

Run this after editing the database:
    python3 scripts/build_data.py
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "dinosaurs.json"
OUT = ROOT / "data" / "dinosaurs.js"
IMAGES = ROOT / "data" / "images.json"
TRANSLATIONS = ROOT / "data" / "translations"

REQUIRED = {
    "id": str, "name": str, "meaning": str, "continents": list,
    "countries": list, "site": str, "period": str, "mya": list,
    "diet": str, "group": str, "lengthM": (int, float), "fact": str,
}
PERIODS = {
    "Late Triassic", "Early Jurassic", "Middle Jurassic", "Late Jurassic",
    "Early Cretaceous", "Late Cretaceous",
}
DIETS = {"Carnivore", "Herbivore", "Omnivore", "Piscivore"}


def validate(db):
    errors = []
    continents = set(db["continents"])
    for country, info in db["countries"].items():
        if info.get("continent") not in continents or not info.get("flag"):
            errors.append(f"country '{country}': bad continent or missing flag")
    seen_ids, seen_names = set(), set()
    for i, d in enumerate(db["dinosaurs"]):
        where = f"#{i} ({d.get('id', '?')})"
        for key, typ in REQUIRED.items():
            if not isinstance(d.get(key), typ):
                errors.append(f"{where}: '{key}' missing or wrong type")
        if errors:
            continue
        if d["id"] in seen_ids:
            errors.append(f"{where}: duplicate id")
        if d["name"] in seen_names:
            errors.append(f"{where}: duplicate name")
        seen_ids.add(d["id"])
        seen_names.add(d["name"])
        if not d["continents"] or not set(d["continents"]) <= continents:
            errors.append(f"{where}: unknown continent in {d['continents']}")
        if not d["countries"]:
            errors.append(f"{where}: needs at least one country")
        for country in d["countries"]:
            info = db["countries"].get(country)
            if info is None:
                errors.append(f"{where}: country '{country}' not in countries table")
            elif info["continent"] not in d["continents"]:
                errors.append(
                    f"{where}: {country} is in {info['continent']}, "
                    f"which is not listed in its continents"
                )
        if d["period"] not in PERIODS:
            errors.append(f"{where}: unknown period '{d['period']}'")
        if d["diet"] not in DIETS:
            errors.append(f"{where}: unknown diet '{d['diet']}'")
        mya = d["mya"]
        if len(mya) != 2 or mya[0] < mya[1]:
            errors.append(f"{where}: mya must be [older, younger]")
    return errors


def attach_images(db):
    """Merge data/images.json (from fetch_images.py) into each dinosaur."""
    if not IMAGES.exists():
        return []
    images = json.loads(IMAGES.read_text(encoding="utf-8"))
    problems = []
    for d in db["dinosaurs"]:
        img = images.get(d["id"])
        if not img:
            problems.append(f"{d['id']}: no picture (game will show an emoji)")
            continue
        if not (ROOT / img["file"]).exists():
            problems.append(f"{d['id']}: missing file {img['file']}")
            continue
        d["image"] = {k: img[k] for k in ("file", "width", "height", "clear", "artist", "license", "source")}
    return problems


def attach_translations(db):
    """Merge data/translations/<lang>.json into the database.

    Each dinosaur gets d[lang] = {name, meaning, site, fact}, and the
    lookup tables for continents, countries and periods go into
    db["i18n"][lang]. Every entry must be translated."""
    errors = []
    db["i18n"] = {}
    for path in sorted(TRANSLATIONS.glob("*.json")):
        tr = json.loads(path.read_text(encoding="utf-8"))
        lang = tr["language"]
        where = path.relative_to(ROOT)
        tables = {"continents": db["continents"], "countries": list(db["countries"]),
                  "periods": sorted({d["period"] for d in db["dinosaurs"]})}
        for table, keys in tables.items():
            for key in keys:
                if not tr.get(table, {}).get(key):
                    errors.append(f"{where}: {table} is missing '{key}'")
        names = set()
        for d in db["dinosaurs"]:
            entry = tr.get("dinosaurs", {}).get(d["id"])
            missing = [f for f in ("name", "meaning", "site", "fact") if not (entry or {}).get(f)]
            if missing:
                errors.append(f"{where}: {d['id']} is missing {', '.join(missing)}")
                continue
            if entry["name"] in names:
                errors.append(f"{where}: duplicate name '{entry['name']}'")
            names.add(entry["name"])
            d[lang] = {f: entry[f] for f in ("name", "meaning", "site", "fact")}
        extra = set(tr.get("dinosaurs", {})) - {d["id"] for d in db["dinosaurs"]}
        if extra:
            errors.append(f"{where}: unknown dinosaur ids {sorted(extra)}")
        db["i18n"][lang] = {t: tr[t] for t in tables}
    return errors


def main():
    db = json.loads(SRC.read_text(encoding="utf-8"))
    errors = validate(db)
    if errors:
        print("Database has problems:", *errors, sep="\n  ")
        return 1
    for warning in attach_images(db):
        print("  warning:", warning)
    errors = attach_translations(db)
    if errors:
        print("Translations have problems:", *errors, sep="\n  ")
        return 1

    payload = json.dumps(db, ensure_ascii=False, indent=2)
    OUT.write_text(
        "// GENERATED by scripts/build_data.py from data/dinosaurs.json.\n"
        "// Do not edit by hand. Edit the JSON and re-run the script.\n"
        f"window.DINO_DB = {payload};\n",
        encoding="utf-8",
    )

    by_continent = {c: 0 for c in db["continents"]}
    for d in db["dinosaurs"]:
        for c in d["continents"]:
            by_continent[c] += 1
    print(f"OK: {len(db['dinosaurs'])} dinosaurs -> {OUT.relative_to(ROOT)}")
    for c, n in by_continent.items():
        print(f"  {c:<14} {n}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
