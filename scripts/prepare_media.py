"""Convert an authorized poster or a timed scene to the project's formats."""
import argparse
import json
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[1]
films = json.loads((root / "data/films.json").read_text(encoding="utf-8"))
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("kind", choices=["poster", "video"])
parser.add_argument("film", choices=[film["id"] for film in films])
parser.add_argument("source", type=Path)
parser.add_argument("--start")
parser.add_argument("--duration", type=float)
args = parser.parse_args()
cmd = ["ffmpeg", "-n", "-v", "error"]
if args.kind == "poster":
    output = root / "materials/posters" / (args.film + ".webp")
    cmd += ["-i", str(args.source), "-frames:v", "1", "-vf",
            "scale=240:360:force_original_aspect_ratio=decrease", "-quality", "84"]
else:
    if not any(f["playable"] and f["id"] == args.film for f in films):
        parser.error("No question for this film")
    if not args.start or not args.duration or args.duration <= 0:
        parser.error("Video requires --start and --duration in seconds")
    output = root / "materials/videos" / (args.film + ".mp4")
    cmd += ["-ss", args.start, "-i", str(args.source), "-t", str(args.duration),
            "-map", "0:v:0", "-map", "0:a:0", "-vf",
            "scale=-2:'min(720,trunc(ih/2)*2)'", "-c:v", "libx264", "-crf", "22",
            "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart"]
subprocess.run(cmd + [str(output)], check=True)
subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                "format=duration,size:stream=codec_name,width,height,pix_fmt", str(output)], check=True)
