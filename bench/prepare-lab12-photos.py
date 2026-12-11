"""Prepare private body crops for Node benchmarks. Keep outputs outside the repo."""
import argparse
import json
from pathlib import Path
from PIL import Image, ImageOps

parser = argparse.ArgumentParser()
parser.add_argument('directory', type=Path, help='seven extracted JPEGs')
parser.add_argument('output', type=Path)
parser.add_argument('--motion', action='store_true')
args = parser.parse_args()
files = sorted(args.directory.glob('*.jpg'))
if len(files) != 7:
    parser.error('expected the seven original photographs')
args.output.mkdir(exist_ok=True, parents=True)

def reference(suffix):
    path = Path(__file__).with_name('camera-reference-20261210' + suffix + '.json')
    return json.loads(path.read_text())

three = reference('-three')['samples']
later = reference('-1819')['photo_samples']
# The first photograph has no matching independent reference.
cases = [
    ((20,43,110,118), reference(''), 16),
    ((23,65,153,167), three[0], 16),
    ((31,52,166,164), three[2], 17),
    ((37,57,157,152), later[0], 18),
    ((35,70,151,159), later[1], 18),
    ((40,69,152,159), later[3], 19),
]
samples = []
for i, (file, (box, ref, page)) in enumerate(zip(files[1:], cases), 1):
    im = ImageOps.exif_transpose(Image.open(file)).convert('L')
    if im.size != (3072,3072):
        parser.error('unexpected resolution')
    crop = im.crop(tuple(round(x*15.36) for x in box))
    crop.thumbnail((660,720) if args.motion else (1100,1200))
    name = f'{i}.gray'
    (args.output / name).write_bytes(crop.tobytes())
    samples.append(dict(file=name, width=crop.width, height=crop.height,
                        page=page, rows=[dict(text=r['text']) for r in ref['rows']]))
(args.output / 'manifest.json').write_text(json.dumps(dict(samples=samples)))
