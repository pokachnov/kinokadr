"""Check local media: existence, format, size, corruption, duplicates and JSON/manifest paths.

Usage: python3 scripts/check_media.py [--json]
Exit code 1 when a file marked "ready" in the manifest is missing/broken, a path in JSON
differs from the manifest, or two files are byte-identical.
"""
import argparse
import csv
import hashlib
import json
import subprocess
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BOX = (240, 360)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--json", action="store_true")
args = parser.parse_args()

films = json.loads((ROOT / "data/films.json").read_text(encoding="utf-8"))
questions = json.loads((ROOT / "data/questions.json").read_text(encoding="utf-8"))
with (ROOT / "data/media_manifest.csv").open(encoding="utf-8-sig", newline="") as f:
    manifest = {m["film_id"]: m for m in csv.DictReader(f)}

errors, rows, hashes = [], [], {}


def local(path):
    for base in ("public", "materials"):
        if (ROOT / base / path).is_file():
            return ROOT / base / path
    return None


def sha256(path):
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def check_poster(fid, path):
    p = local(path)
    if not p:
        return {"film": fid, "kind": "poster", "status": "missing", "path": path}
    row = {"film": fid, "kind": "poster", "status": "ok", "path": path, "bytes": p.stat().st_size}
    try:
        with Image.open(p) as im:
            im.verify()
        with Image.open(p) as im:
            row.update(fmt=im.format, w=im.width, h=im.height)
            if im.format != "WEBP":
                row["status"] = "bad-format"
            if im.width > BOX[0] or im.height > BOX[1]:
                row["status"] = "too-large"
    except Exception as e:
        row.update(status="corrupt", error=str(e)[:80])
    return row


def check_video(fid, path):
    p = local(path)
    if not p:
        return {"film": fid, "kind": "video", "status": "missing", "path": path}
    row = {"film": fid, "kind": "video", "status": "ok", "path": path, "bytes": p.stat().st_size}
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                          "format=duration:stream=codec_type,codec_name,width,height,pix_fmt",
                          "-of", "json", str(p)], capture_output=True, text=True)
    if out.returncode:
        row.update(status="corrupt", error=out.stderr.strip()[:80])
        return row
    info = json.loads(out.stdout)
    streams = info.get("streams", [])
    v = next((s for s in streams if s["codec_type"] == "video"), None)
    a = next((s for s in streams if s["codec_type"] == "audio"), None)
    row.update(duration=round(float(info["format"].get("duration", 0)), 2),
               vcodec=v and v["codec_name"], acodec=a and a["codec_name"], w=v and v["width"], h=v and v["height"])
    with p.open("rb") as fh:
        head = fh.read(1 << 16)
    row["faststart"] = head.find(b"moov") != -1 and (head.find(b"mdat") == -1 or head.find(b"moov") < head.find(b"mdat"))
    problems = []
    if not v or v["codec_name"] != "h264": problems.append("video!=h264")
    if not a or a["codec_name"] != "aac": problems.append("audio!=aac")
    if v and v.get("pix_fmt") != "yuv420p": problems.append("pix_fmt!=yuv420p")
    if v and v["height"] > 720: problems.append(">720p")
    if not row["faststart"]: problems.append("no-faststart")
    if problems:
        row.update(status="bad-format", problems=problems)
    return row


for f in films:
    fid = f["id"]
    m = manifest.get(fid)
    if not m:
        errors.append(f"{fid}: not in manifest"); continue
    if f["poster"] != f"posters/{fid}.webp" or m["poster_path"] != f["poster"]:
        errors.append(f"{fid}: poster path mismatch json={f['poster']} manifest={m['poster_path']}")
    rows.append(check_poster(fid, f["poster"]))
for q in questions:
    fid = q["filmId"]
    if q["video"] != f"videos/{fid}.mp4" or manifest[fid]["video_path"] != q["video"]:
        errors.append(f"{fid}: video path mismatch")
    rows.append(check_video(fid, q["video"]))

for row in rows:
    if row["status"] in ("missing",):
        if row["kind"] == "poster" and manifest[row["film"]]["poster_status"] == "ready":
            errors.append(f"{row['film']}: poster marked ready but missing")
        if row["kind"] == "video" and manifest[row["film"]].get("video_status") == "ready":
            errors.append(f"{row['film']}: video marked ready but missing")
    elif row["status"] != "ok":
        errors.append(f"{row['film']}: {row['kind']} {row['status']} {row.get('problems', '')}{row.get('error', '')}")
    if row["status"] != "missing":
        p = local(row["path"])
        h = sha256(p)
        if h in hashes:
            errors.append(f"{row['film']}: {row['kind']} duplicates {hashes[h]}")
        hashes[h] = f"{row['film']}/{row['kind']}"

present = [r for r in rows if r["status"] != "missing"]
summary = {
    "posters_expected": len(films), "posters_present": sum(r["kind"] == "poster" and r["status"] != "missing" for r in rows),
    "posters_ok": sum(r["kind"] == "poster" and r["status"] == "ok" for r in rows),
    "videos_expected": len(questions), "videos_present": sum(r["kind"] == "video" and r["status"] != "missing" for r in rows),
    "videos_ok": sum(r["kind"] == "video" and r["status"] == "ok" for r in rows),
    "quotes_verified": sum(q.get("verificationStatus") == "verified" for q in questions),
    "bytes_total": sum(r.get("bytes", 0) for r in present),
    "duplicates": 0, "corrupt": sum(r["status"] == "corrupt" for r in rows), "errors": errors,
}
if args.json:
    print(json.dumps({"summary": summary, "rows": rows}, ensure_ascii=False, indent=1))
else:
    for r in present:
        extra = f" {r.get('w')}x{r.get('h')}" + (f" {r['duration']}s {r['vcodec']}/{r['acodec']} faststart={r['faststart']}" if r["kind"] == "video" else "")
        print(f"{r['status']:11s} {r['kind']:6s} {r['path']:32s} {r.get('bytes', 0):>9} B{extra}")
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    for e in errors:
        print("ERROR:", e)
raise SystemExit(1 if errors else 0)
