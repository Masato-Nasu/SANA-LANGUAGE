"""Geometry-only replay for the private 688 x 1536 preview screenshot."""
import json
import sys
from pathlib import Path
from PIL import Image

im = Image.open(sys.argv[1]).convert('L')
if im.size != (688, 1536):
    raise ValueError(im.size)
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
samples = []
for i, box in enumerate([(168,506,520,788), (168,538,520,788),
                         (168,450,520,788), (173,501,518,786)]):
    crop = im.crop(box)
    name = f'screen-{i}.gray'
    (out / name).write_bytes(crop.tobytes())
    samples.append(dict(file=name,width=crop.width,height=crop.height,
                        page='screen',rows=[],expectedBodyLines=12))
(out / 'manifest.json').write_text(json.dumps(dict(samples=samples)))
