"""Validate starter content; --release additionally checks missing media/metadata."""
import argparse
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--release', action='store_true')
args = parser.parse_args()
films = json.loads((ROOT / 'data/films.json').read_text(encoding='utf-8'))
questions = json.loads((ROOT / 'data/questions.json').read_text(encoding='utf-8'))
with (ROOT / 'data/media_manifest.csv').open(encoding='utf-8-sig', newline='') as f:
    media = list(csv.DictReader(f))
errors = []
def check(condition, message):
    if not condition:
        errors.append(message)

ids = [f['id'] for f in films]
playable = {f['id'] for f in films if f['playable']}
check(len(ids) == len(set(ids)), 'Duplicate film ID')
check(len(playable) >= 3, 'Expected at least 3 playable films')
check(len(questions) == 30, 'Expected exactly 30 questions')
check({q['filmId'] for q in questions} == {f['id'] for f in films if f['id'] in {x['filmId'] for x in questions}}, 'Question filmId unknown')
check(playable <= {q['filmId'] for q in questions}, 'Every playable film needs a question')
for f in films:
    if f['playable']:
        q = next(x for x in questions if x['filmId'] == f['id'])
        check(q.get('embed', {}).get('start') is not None and q.get('embed', {}).get('end') is not None, f'{f["id"]}: playable film has no timed scene')
check(len({q['id'] for q in questions}) == len(questions), 'Duplicate question ID')
check(len({q['filmId'] for q in questions}) == len(questions), 'Multiple questions per film')
check(len(media) == len(films) and {m['film_id'] for m in media} == set(ids), 'Media manifest mismatch')
by_id = {m['film_id']: m for m in media}
for f in films:
    id = f['id']
    check(bool(f['title']) and 1895 <= f['year'] <= 1991, f'{id}: invalid title/year')
    check(f['poster'] == f'posters/{id}.webp', f'{id}: invalid poster path')
    check(by_id[id]['poster_path'] == f['poster'], f'{id}: manifest poster mismatch')
    if args.release:
        check((ROOT / 'materials' / f['poster']).is_file(), f'{id}: missing poster file')
        m = by_id[id]
        check(m['poster_status'] == 'ready' and bool(m['poster_source']) and bool(m['poster_rights']), f'{id}: incomplete poster metadata')
for q in questions:
    id = q['filmId']; stages = q['quoteStages']
    check(len(stages) == 4, f'{id}: expected 4 stages')
    check(len(stages[0].split()) >= 2, f'{id}: initial fragment too short')
    check(stages[-1] == q['quote'], f'{id}: last stage differs from quote')
    for old, new in zip(stages, stages[1:]):
        check(new.startswith(old + ' '), f'{id}: stages are not increasing prefixes')
    check(q['video'] == f'videos/{id}.mp4' and by_id[id]['video_path'] == q['video'], f'{id}: invalid video path')
    check(bool(q['values']) and bool(q['context']), f'{id}: missing interpretation')
    if args.release:
        m = by_id[id]
        check(q['verificationStatus'] == 'verified', f'{id}: quote not verified')
        check((ROOT / 'materials' / q['video']).is_file(), f'{id}: missing video file')
        check(m['video_status'] == 'ready' and all(m[x] for x in ('video_source','video_rights','start','end')), f'{id}: incomplete video metadata')
if errors:
    for e in errors:
        print('ERROR:', e)
    raise SystemExit(1)
print(f'OK: {len(films)} films, {len(questions)} questions, {len(media)} manifest rows; mode={"release" if args.release else "structure"}')
