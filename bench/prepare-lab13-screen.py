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
for i, box in enumerate([(169,544,519,875), (169,506,519,876),
                         (169,483,519,882), (173,542,516,839)]):
    crop = im.crop(box)
    name = f'screen-{i}.gray'
    (out / name).write_bytes(crop.tobytes())
    samples.append(dict(file=name,width=crop.width,height=crop.height,
                        page='screen',rows=[],expectedLines=13))
(out / 'manifest.json').write_text(json.dumps(dict(samples=samples)))
