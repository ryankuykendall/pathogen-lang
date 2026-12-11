# YAML import, step 5: the gates in the real page

2026-12-11, Chrome (puppeteer, headless shell) against the dev playground. Made by `page-gates.ts`; the numbers are in `step5-page-gates.json`.

## 1. How long the page takes to read a YAML file for the editors

resolveModules on the page, as workspace-modules.ts builds the editors’ graph. Cold is the first read in a fresh page; warm the median of the next five.

| Size | List: cold | List: warm | Settings: cold | Settings: warm | Flow: cold | Flow: warm |
|---|---|---|---|---|---|---|
| 25 KB | 23 ms | 11 ms | 13 ms | 4 ms | 25 ms | 12 ms |
| 50 KB | 33 ms | 19 ms | 18 ms | 7 ms | 38 ms | 20 ms |
| 100 KB | 55 ms | 35 ms | 24 ms | 12 ms | 61 ms | 39 ms |
| 150 KB | 74 ms | 51 ms | 31 ms | 18 ms | 79 ms | 58 ms |
| 175 KB | 83 ms | 62 ms | 34 ms | 20 ms | 88 ms | 66 ms |
| 200 KB | 91 ms | 69 ms | 38 ms | 22 ms | 99 ms | 72 ms |
| 250 KB | 106 ms | 79 ms | 43 ms | 28 ms | 115 ms | 90 ms |
| 300 KB | 121 ms | 92 ms | 51 ms | 36 ms | 136 ms | 108 ms |
| 400 KB | 154 ms | 128 ms | 63 ms | 43 ms | 173 ms | 145 ms |
| 500 KB | 185 ms | 162 ms | 74 ms | 54 ms | 208 ms | 178 ms |

Largest under 100 ms, warm: list 300 KB, settings 500 KB, flow 250 KB. Cold: list 200 KB, settings 500 KB, flow 200 KB.

## 2 and 3. The worker

| File | Size | Time | Heap before | Heap at its highest | Heap a second after | Kept after a collection | Samples while reading | Answer |
|---|---|---|---|---|---|---|---|---|
| 5 MB of short lines (a list) | 5.00 MB | 2,054 ms | 2 MB | 422 MB | 411 MB | 1 MB | 316 | {"id":1,"type":"checkData","success":true,"result":{"mistakes":[],"readMs":1912.2000007629395}} |
| 5 MB of settings (one mapping per section) | 5.00 MB | 701 ms | 2 MB | 130 MB | 106 MB | 1 MB | 108 | {"id":1,"type":"checkData","success":true,"result":{"mistakes":[],"readMs":548.2999992370605}} |
| 5 MB of short lines (a list) | 5.00 MB | 2,009 ms | 2 MB | 419 MB | 411 MB | 1 MB | 314 | {"id":1,"type":"checkData","success":true,"result":{"mistakes":[],"readMs":1875.599998474121}} |
| 5 MB of settings (one mapping per section) | 5.00 MB | 726 ms | 2 MB | 128 MB | 101 MB | 1 MB | 114 | {"id":1,"type":"checkData","success":true,"result":{"mistakes":[],"readMs":598}} |
| 5 MB of short lines (a list) | 5.00 MB | 1,949 ms | 2 MB | 407 MB | 407 MB | 1 MB | 306 | {"id":1,"type":"checkData","success":true,"result":{"mistakes":[],"readMs":1818.1000003814697}} |
| 5 MB of settings (one mapping per section) | 5.00 MB | 717 ms | 2 MB | 128 MB | 101 MB | 1 MB | 114 | {"id":1,"type":"checkData","success":true,"result":{"mistakes":[],"readMs":596.1000003814697}} |
| nested 101 deep (block) | 0.01 MB | 26 ms | 2 MB | 2 MB | 2 MB | 1 MB | 5 | {"id":1,"type":"checkData","success":true,"result":{"mistakes":[{"line":101,"column":201,"message":"this is nested more than 100 deep. Flatten the data, or spli |
| nested 100,000 deep (flow) | 0.19 MB | 171 ms | 2 MB | 70 MB | 60 MB | 1 MB | 26 | {"id":1,"type":"checkData","success":true,"result":{"mistakes":[{"line":1,"column":366,"message":"this is nested more than 100 deep. Flatten the data, or split  |

## 4 and 5. Typing in a program that imports a 5 MB YAML file; editing import lines beside one just under 200 KB

```json
{
  "openingLongTasks": [
    140
  ],
  "typingLongTasks": [],
  "longestWhileTypingMs": 0,
  "pathsDrawn": 3,
  "nearLimitBytes": 198022,
  "nearOpeningLongTasks": [
    108,
    90
  ],
  "nearEditingLongTasks": [],
  "nearLongestWhileEditingMs": 0
}
```
