#!/usr/bin/env python3
"""Find and download a life-restoration picture for every dinosaur.

Pictures come from Wikimedia Commons, which hosts freely licensed
paleoart. For each dinosaur the script uses, in order:
  1. a hand-picked file from OVERRIDES,
  2. the matching "<Genus> TD.png" picture (a series mostly by TotalDino),
  3. the best-looking life restoration used in its Wikipedia article
     (skipping skeletons, skulls, maps and size charts).
It downloads a resized copy into images/dinos/ and records the artist and
license in data/images.json so the game can credit them.

Needs internet access:
    python3 scripts/fetch_images.py            # only missing images
    python3 scripts/fetch_images.py --force    # re-download everything
    python3 scripts/fetch_images.py --only spinosaurus,minmi
Then rebuild the game data:
    python3 scripts/build_data.py
"""
import argparse
import html
import json
import re
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "data" / "dinosaurs.json"
OUT_JSON = ROOT / "data" / "images.json"
IMG_DIR = ROOT / "images" / "dinos"
API = "https://en.wikipedia.org/w/api.php"
UA = "FunWithDinosaurs/1.0 (educational kids game; c.santiago.cruz@gmail.com)"
WIDTH = 900       # size requested from Commons
MAX_WIDTH = 640   # size kept on disk

# Wikipedia article titles that differ from the dinosaur's name.
ARTICLES = {
    "tyrannosaurus": "Tyrannosaurus",
    "minmi": "Minmi (dinosaur)",
}

# Preferred art: the "<Genus> TD.png" series by TotalDino on Commons. They are
# colorful, side-on, all in the same style, with see-through backgrounds,
# so they look great on the game's cards. Used whenever one exists.
SERIES_SUFFIX = " TD.png"
SKIP_SERIES = {"edmontosaurus"}  # its series picture has a white box around it

# Hand-picked Commons files (without the "File:" prefix) for dinosaurs that
# have no series picture. Chosen to be colorful life restorations, not
# skeletons, museum photos, or diagrams.
OVERRIDES = {
    "edmontosaurus": "Life reconstruction of Edmontosaurus regalis.png",
    "chasmosaurus": "Chasmosaurus BW transparent.png",
    "utahraptor": "Utahraptor Restoration.png",
    "coahuilaceratops": "Coahuilaceratops NT.jpg",
    "eoraptor": "Eoraptor lunensis.png",
    "amargasaurus": "Amargasaurus Reconstruction Fred Wierum.png",
    "mapusaurus": "Mapusaurus Reconstruction.png",
    "irritator": "Irritator Life Reconstruction.jpg",
    "staurikosaurus": "Staurikosaurus-mingau-colour.png",
    "suchomimus": "Life reconstruction of Suchomimus tenerensis.png",
    "ouranosaurus": "Ouranosaurus nigeriensis restoration.png",
    "lesothosaurus": "Lesothosaurus diagnosticus.png",
    "magyarosaurus": "Life reconstruction of Magyarosaurus dacus.jpg",
    "gallimimus": "Gallimimus Restoration.png",
    "shunosaurus": "Shunosaurus life restoration.jpg",
    "sinosauropteryx": "Sinosauropteryx lingyuanensis.png",
    "microraptor": "Microraptor Restoration.png",
    "fukuiraptor": "Fukuiraptor BW.jpg",
    "diamantinasaurus": "Diamantinasaurus.png",
    "leaellynasaura": "Leaellynasaura transparent.png",
    "minmi": "Minmi model aus.jpg",  # no name sign in the shot (matters for "Guess the dino!")
    "wintonotitan": "Wintonotitan.png",
    "glacialisaurus": "Glacialisaurus2.jpg",
    "antarctopelta": "Antarctopelta Oliveroi 20250105.jpg",
    "trinisaura": "Trinisaura2 flipped transparent.png",
}

BAD_WORDS = [
    "skeleton", "skelet", "skull", "cranium", "jaw", "tooth", "teeth", "claw",
    "vertebra", "femur", "tibia", "bone", "fossil", "holotype", "specimen",
    "cast", "mount", "museum", "exhibit", "display", "statue", "sculpture",
    "model", "map", "scale", "size", "comparison", "diagram", "cladogram",
    "chart", "muscle", "foot", "hand", "track", "footprint", "egg", "nest",
    "quarry", "formation", "site", "locality", "stamp", "logo", "icon",
    "flag", "embryo", "brain", "outline", "silhouette", "plate", "monograph",
    "figure", "fig.", "fig1", "1897", "1915", "historical", "outdated",
]
GOOD_WORDS = {
    "restoration": 6, "reconstruction": 5, "life": 4, "paleoart": 4,
    " nt": 4, "_nt": 4, " db": 3, " bw": 3, "by paleogeek": 4,
    "by paleocolour": 4, "white background": 3, "flipped": 1, "steveoc": 2,
}


def api(params):
    params = {**params, "format": "json", "formatversion": "2"}
    url = f"{API}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def strip_html(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def candidate_files(article):
    data = api({"action": "query", "prop": "images|pageimages", "titles": article,
                "imlimit": "max", "piprop": "name", "redirects": 1})
    page = data["query"]["pages"][0]
    files = [i["title"][5:] for i in page.get("images", [])]
    lead = page.get("pageimage")
    return files, (lead.replace("_", " ") if lead else None)


def score(file, genus, lead):
    low = file.lower()
    if genus.lower() not in low:
        return None
    if not low.endswith((".jpg", ".jpeg", ".png")):
        return None
    if any(w in low for w in BAD_WORDS):
        return None
    s = sum(v for k, v in GOOD_WORDS.items() if k in f" {low}")
    if low.endswith(".png"):
        s += 1  # paleoart PNGs usually have clean, plain backgrounds
    if lead and file == lead:
        s += 3
    return s


def file_info(file):
    data = api({"action": "query", "prop": "imageinfo", "titles": f"File:{file}",
                "iiprop": "url|extmetadata|size|mime", "iiurlwidth": WIDTH})
    page = data["query"]["pages"][0]
    if "imageinfo" not in page:
        return None
    info = page["imageinfo"][0]
    meta = info.get("extmetadata", {})
    return {
        "thumb": info.get("thumburl") or info["url"],
        "width": info.get("thumbwidth") or info["width"],
        "height": info.get("thumbheight") or info["height"],
        "mime": info["mime"],
        "source": info["descriptionurl"],
        "artist": strip_html(meta.get("Artist", {}).get("value")) or "Unknown",
        "license": strip_html(meta.get("LicenseShortName", {}).get("value")) or "See source",
    }


def download(url, dest):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        dest.write_bytes(r.read())


def png_corner_alpha(path):
    """Return the alpha (0-255) of the four corner pixels of a small,
    non-interlaced 8-bit PNG, or None if it has no alpha channel."""
    data = path.read_bytes()
    pos, idat, ihdr = 8, b"", None
    while pos < len(data):
        length = int.from_bytes(data[pos:pos + 4], "big")
        ctype = data[pos + 4:pos + 8]
        body = data[pos + 8:pos + 8 + length]
        if ctype == b"IHDR":
            ihdr = body
        elif ctype == b"IDAT":
            idat += body
        pos += 12 + length
    w, h = int.from_bytes(ihdr[0:4], "big"), int.from_bytes(ihdr[4:8], "big")
    depth, color, interlace = ihdr[8], ihdr[9], ihdr[12]
    channels = {6: 4, 4: 2}.get(color)
    if channels is None or depth != 8 or interlace:
        return None
    raw, stride = zlib.decompress(idat), w * channels
    rows, prev = [], bytearray(stride)
    for y in range(h):
        f = raw[y * (stride + 1)]
        line = bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for x in range(stride):
            a = line[x - channels] if x >= channels else 0
            b = prev[x]
            c = prev[x - channels] if x >= channels else 0
            if f == 1:
                line[x] = (line[x] + a) & 255
            elif f == 2:
                line[x] = (line[x] + b) & 255
            elif f == 3:
                line[x] = (line[x] + ((a + b) >> 1)) & 255
            elif f == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line)
        prev = line
    alpha = channels - 1
    return [rows[y][x * channels + alpha] for y in (0, h - 1) for x in (0, w - 1)]


def postprocess(path):
    """Shrink the picture for the web and check if its background is see-through.

    Uses macOS's built-in `sips`. Returns (width, height, clear_background)."""
    if image_size(path)[0] > MAX_WIDTH:
        subprocess.run(["sips", "--resampleWidth", str(MAX_WIDTH), str(path)],
                       check=True, capture_output=True)
    w, h = image_size(path)
    clear = False
    if path.suffix == ".png":
        with tempfile.TemporaryDirectory() as tmp:
            small = Path(tmp) / "small.png"
            subprocess.run(["sips", "-Z", "48", "-s", "format", "png", str(path), "--out", str(small)],
                           check=True, capture_output=True)
            corners = png_corner_alpha(small)
            clear = bool(corners) and max(corners) < 20
    return w, h, clear


def image_size(path):
    out = subprocess.run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", str(path)],
                         check=True, capture_output=True, text=True).stdout
    nums = re.findall(r"pixel(?:Width|Height): (\d+)", out)
    return int(nums[0]), int(nums[1])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only", default="")
    ap.add_argument("--postprocess", action="store_true",
                    help="no downloads: just shrink existing files and re-check backgrounds")
    args = ap.parse_args()
    only = {x for x in args.only.split(",") if x}

    db = json.loads(DB_PATH.read_text(encoding="utf-8"))
    images = json.loads(OUT_JSON.read_text(encoding="utf-8")) if OUT_JSON.exists() else {}
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    missing = []

    if args.postprocess:
        for did, img in images.items():
            img["width"], img["height"], img["clear"] = postprocess(ROOT / img["file"])
        OUT_JSON.write_text(json.dumps(images, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Post-processed {len(images)} images")
        return 0

    for d in db["dinosaurs"]:
        did = d["id"]
        if only and did not in only:
            continue
        if did in images and not args.force and not only and (ROOT / images[did]["file"]).exists():
            continue
        genus = d["name"].split()[0]
        try:
            info, alts = None, []
            if did in OVERRIDES:
                choice = OVERRIDES[did]
                info = file_info(choice)
            elif did not in SKIP_SERIES:
                choice = genus + SERIES_SUFFIX
                info = file_info(choice)
            if info is None:
                files, lead = candidate_files(ARTICLES.get(did, genus))
                ranked = sorted(
                    ((score(f, genus, lead), f) for f in files),
                    key=lambda x: -1 if x[0] is None else x[0], reverse=True)
                ranked = [f for s, f in ranked if s is not None]
                if not ranked:
                    missing.append(did)
                    print(f"  ?? {did}: no candidate")
                    continue
                choice, alts = ranked[0], ranked[1:5]
                info = file_info(choice)
            ext = ".png" if info["mime"] == "image/png" else ".jpg"
            for old in IMG_DIR.glob(f"{did}.*"):
                old.unlink()
            dest = IMG_DIR / f"{did}{ext}"
            download(info["thumb"], dest)
            w, h, clear = postprocess(dest)
            images[did] = {
                "file": str(dest.relative_to(ROOT)),
                "width": w, "height": h, "clear": clear,
                "title": choice, "artist": info["artist"],
                "license": info["license"], "source": info["source"],
                "alternatives": alts,
            }
            print(f"  ok {did}: {choice} ({info['license']})")
        except Exception as e:  # keep going; report at the end
            missing.append(did)
            print(f"  !! {did}: {e}")
        time.sleep(0.3)

    ordered = {d["id"]: images[d["id"]] for d in db["dinosaurs"] if d["id"] in images}
    OUT_JSON.write_text(json.dumps(ordered, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n{len(ordered)} images recorded in {OUT_JSON.relative_to(ROOT)}")
    if missing:
        print("Missing:", ", ".join(missing))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
