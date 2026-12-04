# SVG files through the dev API: a round trip

2026-12-04, against `http://localhost:8787` (the dev stack). Made by `api-round-trip.ts`; both workspaces were deleted afterwards.

Each file is compared with what was sent by the SHA-256 of its text, its stored hash and its size.

| Check | Same | |
|---|---|---|
| A workspace with three SVG files is created | yes | status 201 |
| Load: `main.pathogen` | yes | 0.00 MB, with the answer, sha256 936a285122e4… |
| Load: `art/plate.svg` | yes | 0.00 MB, with the answer, sha256 e48d30de6563… |
| Load: `art/real-export.svg` | yes | 0.00 MB, with the answer, sha256 5abf665facf2… |
| Load: `art/big.svg` | yes | 2.31 MB, by hash, text/plain; charset=utf-8, sha256 d67eae0e77d3… |
| Load: `data/sizes.json` | yes | 0.00 MB, with the answer, sha256 e956190cb820… |
| The large SVG file is deferred, not sent empty | yes |  |
| A save naming each file by its hash | yes | status 200 |
| After the save: `main.pathogen` | yes | 0.00 MB, with the answer, sha256 936a285122e4… |
| After the save: `art/plate.svg` | yes | 0.00 MB, with the answer, sha256 e48d30de6563… |
| After the save: `art/real-export.svg` | yes | 0.00 MB, with the answer, sha256 5abf665facf2… |
| After the save: `art/big.svg` | yes | 2.31 MB, by hash, text/plain; charset=utf-8, sha256 d67eae0e77d3… |
| After the save: `data/sizes.json` | yes | 0.00 MB, with the answer, sha256 e956190cb820… |
| A copy | yes | status 201 |
| The copy's own answer: `main.pathogen` | yes | 0.00 MB, with the answer, sha256 936a285122e4… |
| The copy's own answer: `art/plate.svg` | yes | 0.00 MB, with the answer, sha256 e48d30de6563… |
| The copy's own answer: `art/real-export.svg` | yes | 0.00 MB, with the answer, sha256 5abf665facf2… |
| The copy's own answer: `art/big.svg` | yes | 2.31 MB, by hash, text/plain; charset=utf-8, sha256 d67eae0e77d3… |
| The copy's own answer: `data/sizes.json` | yes | 0.00 MB, with the answer, sha256 e956190cb820… |
| A load of the copy: `main.pathogen` | yes | 0.00 MB, with the answer, sha256 936a285122e4… |
| A load of the copy: `art/plate.svg` | yes | 0.00 MB, with the answer, sha256 e48d30de6563… |
| A load of the copy: `art/real-export.svg` | yes | 0.00 MB, with the answer, sha256 5abf665facf2… |
| A load of the copy: `art/big.svg` | yes | 2.31 MB, by hash, text/plain; charset=utf-8, sha256 d67eae0e77d3… |
| A load of the copy: `data/sizes.json` | yes | 0.00 MB, with the answer, sha256 e956190cb820… |
| An SVG file over 5 MB is refused | yes | ""art/over.svg" is larger than 5 MB, the most a file of its kind can be." |

Every check passed.
