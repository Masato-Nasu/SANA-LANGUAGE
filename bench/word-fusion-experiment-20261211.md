# Word-level candidate and fusion guard experiment (not released)
2026-12-11. LAB9 remains the deployed candidate.

The latest user translation has the complete left paragraph, with
incorrect but valid words and extra short glyphs. No new sensor image
was supplied. Two conservative experiments were run on existing
private crops:
- Select a measured word from an aligned alternative only if the
  alternative has the same token lengths, at most two changed glyphs,
  strongly improved dictionary coverage, and exactly one eligible word.
- Preserve the unfused optical row if stroke fusion substantially
  reduces dictionary coverage.

The combined candidate is stored as a patch, not applied to the app.
No reference text or page-specific logic was used by the candidate.

| Dataset | LAB9 CER | Combined candidate CER |
|---|---:|---:|
| Latest crop, translated motion | 1.03% | 1.03% |
| Prior low-res motion (two crops) | 5.27% | 5.27% |
| Pages 18–19, four fixed photographs | 5.93% | 5.93% |
| Pages 16–17, three fixed photographs | 4.20% | 4.04% |
| 120 synthetic fixed images | 15.55% | 15.55% |

Decision: no release. The small fixed-frame improvement does not
justify another user deployment. Actual phone accuracy is unverified.
The remaining valid-word substitutions cannot be repaired reliably
by dictionary matching alone; preserve uncertainty rather than
inventing the intended content.
