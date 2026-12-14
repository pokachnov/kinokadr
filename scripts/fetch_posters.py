"""Download posters listed in data/poster_sources.json and convert them to WebP.

Nothing is searched or guessed: only explicit allow-list entries are fetched. Two kinds of entries:

  1) Free license (Wikimedia Commons):
     {"film_id": "...", "commons_title": "File:X.jpg", "license": "Public domain", ...}
     The license on Commons must equal the entry and be in ALLOWED.
  2) Citation under a stated legal basis (non-free file on a Wikipedia project):
     {"film_id": "...", "wiki_file": "ru:Иван Васильевич меняет профессию (постер).jpg",
      "license": "Добросовестное использование", "artist": "...", "origin": "...", "basis": "ст. 1274 ГК РФ ..."}
     Requires non-empty artist/origin/basis — they are written to .tools/poster_results.json for the manifest.

Output: materials/posters/<film_id>.webp fitted into 240x360 (aspect ratio preserved, no upscaling),
copied to public/posters/ (both directories are git-ignored; files are not committed).

Usage: python3 scripts/fetch_posters.py [film_id ...]
"""
import json
import shutil
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
API = {"commons": "https://commons.wikimedia.org/w/api.php", "ru": "https://ru.wikipedia.org/w/api.php",
       "en": "https://en.wikipedia.org/w/api.php"}
ALLOWED = {"Public domain", "CC0", "CC BY 1.0", "CC BY 2.0", "CC BY 3.0", "CC BY 4.0",
           "CC BY-SA 1.0", "CC BY-SA 2.0", "CC BY-SA 2.5", "CC BY-SA 3.0", "CC BY-SA 4.0"}
BOX = (240, 360)
session = requests.Session()
session.headers["User-Agent"] = "KinokadrMediaBot/1.0 (educational project; github.com/pokachnov/kinokadr)"


def imageinfo(project, title):
    r = None
    for attempt in range(5):
        r = session.post(API[project], data={"action": "query", "format": "json", "titles": title,
                                             "prop": "imageinfo", "iiprop": "url|extmetadata"}, timeout=30)
        if r.status_code == 200:
            page = next(iter(r.json()["query"]["pages"].values()))
            if "imageinfo" not in page:
                raise ValueError(f"{title}: not found on {project}.wikipedia.org")
            info = page["imageinfo"][0]
            meta = info.get("extmetadata", {})
            return {"url": info["url"], "license": meta.get("LicenseShortName", {}).get("value", "?"),
                    "page": f"https://{project}.wikipedia.org/wiki/" + page["title"].replace(" ", "_")}
        time.sleep(3 * (attempt + 1))
    raise RuntimeError(f"{title}: HTTP {r.status_code}")


def download(url, target):
    r = None
    for attempt in range(5):
        r = session.get(url, timeout=120)
        if r.status_code == 200:
            target.write_bytes(r.content)
            time.sleep(1.5)
            return
        time.sleep(5 * (attempt + 1))
    raise RuntimeError(f"download failed: HTTP {r.status_code}")


def convert(source, target):
    import subprocess
    # never upscale: the box is the source size capped at 240x360, then fit inside it
    box = f"min(iw\\,{BOX[0]}):min(ih\\,{BOX[1]})"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(source), "-frames:v", "1", "-vf",
                    f"scale={box}:force_original_aspect_ratio=decrease",
                    "-c:v", "libwebp", "-quality", "80", str(target)], check=True)


def main(only):
    films = {f["id"]: f for f in json.loads((ROOT / "data/films.json").read_text(encoding="utf-8"))}
    entries = json.loads((ROOT / "data/poster_sources.json").read_text(encoding="utf-8"))
    src_dir = ROOT / ".tools/posters_src"
    for d in (src_dir, ROOT / "materials/posters", ROOT / "public/posters"):
        d.mkdir(parents=True, exist_ok=True)
    results = {}
    for entry in entries:
        fid = entry["film_id"]
        if fid not in films or (only and fid not in only):
            continue
        try:
            if entry.get("commons_title"):
                info = imageinfo("commons", entry["commons_title"])
                if entry["license"] != info["license"] or info["license"] not in ALLOWED:
                    print(f"SKIP {fid}: license '{info['license']}' is not an allowed free license")
                    continue
                meta = {"license": info["license"], "source_page": info["page"],
                        "artist": entry.get("author", ""), "origin": entry.get("origin", ""), "basis": entry.get("basis", "free license")}
            elif entry.get("wiki_file") and entry.get("basis"):
                project, title = entry["wiki_file"].split(":", 1)
                info = imageinfo(project, "File:" + title if project == "en" else "Файл:" + title)
                missing = [k for k in ("artist", "origin", "basis") if not entry.get(k)]
                if missing:
                    print(f"SKIP {fid}: no {', '.join(missing)} for a non-free file")
                    continue
                meta = {"license": info["license"], "source_page": entry["source_page"], "artist": entry["artist"],
                        "origin": entry["origin"], "basis": entry["basis"], "kind": entry.get("kind", "poster")}
            else:
                print(f"SKIP {fid}: neither commons_title nor wiki_file+basis")
                continue
            src = src_dir / (fid + ".img")
            download(info["url"], src)
            target = ROOT / "materials" / films[fid]["poster"]
            convert(src, target)
            shutil.copy2(target, ROOT / "public" / films[fid]["poster"])
            results[fid] = dict(meta, bytes=target.stat().st_size)
            print(f"OK   {fid}: {films[fid]['poster']} ({results[fid]['bytes']} B)")
        except Exception as e:  # keep going with the other films
            print(f"FAIL {fid}: {e}")
    (ROOT / ".tools/poster_results.json").write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"done: {len(results)} of {len(entries)} listed posters in materials/posters/ + public/posters/")
    return 0


if __name__ == "__main__":
    sys.exit(main(set(sys.argv[1:])))
