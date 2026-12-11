# YAML files through the dev API: a round trip

2026-12-10, against `http://localhost:8787` (the dev stack). Made by `api-round-trip.ts`; both workspaces were deleted afterwards.

Each file is compared with what was sent by the SHA-256 of its text, its stored hash and its size.

| Check | Same | |
|---|---|---|
| A workspace with four YAML files is created | yes | status 201 |
| Load: `main.pathogen` | yes | 0.00 MB, with the answer, sha256 10c03084ccae… |
| Load: `data/gears.yaml` | yes | 0.00 MB, with the answer, sha256 9facfd5d8221… |
| Load: `data/shop.yaml` | yes | 0.00 MB, with the answer, sha256 e87ba8c09926… |
| Load: `data/settings.yml` | yes | 0.00 MB, with the answer, sha256 79875798f4d6… |
| Load: `data/big.yaml` | yes | 2.13 MB, by hash, text/plain; charset=utf-8, sha256 e5a502c4710b… |
| Load: `data/sizes.json` | yes | 0.00 MB, with the answer, sha256 e956190cb820… |
| The large YAML file is deferred, not sent empty | yes |  |
| A save naming each file by its hash | yes | status 200 |
| After the save: `main.pathogen` | yes | 0.00 MB, with the answer, sha256 10c03084ccae… |
| After the save: `data/gears.yaml` | yes | 0.00 MB, with the answer, sha256 9facfd5d8221… |
| After the save: `data/shop.yaml` | yes | 0.00 MB, with the answer, sha256 e87ba8c09926… |
| After the save: `data/settings.yml` | yes | 0.00 MB, with the answer, sha256 79875798f4d6… |
| After the save: `data/big.yaml` | yes | 2.13 MB, by hash, text/plain; charset=utf-8, sha256 e5a502c4710b… |
| After the save: `data/sizes.json` | yes | 0.00 MB, with the answer, sha256 e956190cb820… |
| A copy | yes | status 201 |
| The copy's own answer: `main.pathogen` | yes | 0.00 MB, with the answer, sha256 10c03084ccae… |
| The copy's own answer: `data/gears.yaml` | yes | 0.00 MB, with the answer, sha256 9facfd5d8221… |
| The copy's own answer: `data/shop.yaml` | yes | 0.00 MB, with the answer, sha256 e87ba8c09926… |
| The copy's own answer: `data/settings.yml` | yes | 0.00 MB, with the answer, sha256 79875798f4d6… |
| The copy's own answer: `data/big.yaml` | yes | 2.13 MB, by hash, text/plain; charset=utf-8, sha256 e5a502c4710b… |
| The copy's own answer: `data/sizes.json` | yes | 0.00 MB, with the answer, sha256 e956190cb820… |
| A load of the copy: `main.pathogen` | yes | 0.00 MB, with the answer, sha256 10c03084ccae… |
| A load of the copy: `data/gears.yaml` | yes | 0.00 MB, with the answer, sha256 9facfd5d8221… |
| A load of the copy: `data/shop.yaml` | yes | 0.00 MB, with the answer, sha256 e87ba8c09926… |
| A load of the copy: `data/settings.yml` | yes | 0.00 MB, with the answer, sha256 79875798f4d6… |
| A load of the copy: `data/big.yaml` | yes | 2.13 MB, by hash, text/plain; charset=utf-8, sha256 e5a502c4710b… |
| A load of the copy: `data/sizes.json` | yes | 0.00 MB, with the answer, sha256 e956190cb820… |
| A YAML file over 5 MB is refused | yes | ""data/over.yaml" is larger than 5 MB, the most a file of its kind can be." |

Every check passed.
