# YAML import, design round: what was measured

2026-12-05, for note 132. Node v24.13.0 on this machine.

## js-yaml 4.3.2 (`probe-js-yaml.ts`)

In the project only as a dependency of ESLint's. Its default schema first, then its YAML 1.2 "core" schema where the two differ.

```text
yes / no / on / off: {"a":"yes","b":"no","c":"on","d":"off","e":"NO","f":true,"g":true}
a key named on: {"on":"push"}
octal and hex: {"a":755,"b":10,"c":15,"d":31}
sexagesimal: {"a":"1:30","b":"190:20:30"}
dates: {"a":"2001-12-14T00:00:00.000Z","b":"2001-12-14T21:59:43.000Z"}
version-like numbers: {"a":1.1,"b":3.1,"c":"1.2.3"}
inf and nan: {"a":"<Infinity>","b":"<-Infinity>","c":"<NaN>"}
null forms: {"a":null,"b":null,"c":null,"d":null}
a colour without quotes: {"stroke":null,"fill":"#e4572e"}
duplicate keys: ERROR YAMLException: duplicated mapping key @ line 2, col 1
anchor and alias: {"base":{"r":4,"teeth":8},"gear":{"r":4,"teeth":8}}
merge key: {"base":{"r":4,"teeth":8},"gear":{"r":4,"teeth":12}}
several documents: ERROR YAMLException: expected a single document in the stream, but found more
a leading document mark: {"a":1}
tag: !!str: {"a":"12"}
tag: !!binary: {"a":"<bytes 5>"}
tag: !!set: {"a":{"x":null,"y":null}}
tag: custom: ERROR YAMLException: unknown tag !<!Ref> @ line 1, col 14
numeric, boolean and null keys: {"1":"one","true":"yes-key","null":"null-key","1.5":"float-key"}
a complex key: {"1,2":"pair"}
a key named __proto__: {"__proto__":{"polluted":true},"b":1}
a big integer: {"a":9007199254740992,"b":1.2345678901234568e+29}
a tab for indentation: ERROR YAMLException: tab characters must not be used in indentation @ line 2, col 1
bad indentation: ERROR YAMLException: bad indentation of a mapping entry @ line 3, col 2
an unclosed quote: ERROR YAMLException: unexpected end of the stream within a double quoted scalar @ line 3, col 1
an unclosed flow list: ERROR YAMLException: missed comma between flow collection entries @ line 2, col 1
an unknown alias: ERROR YAMLException: unidentified alias "nope" @ line 1, col 9
a block scalar: {"text":"line one\nline two\n"}
a top-level scalar: 42
an empty file: undefined
only comments: null

-- with CORE_SCHEMA
octal and hex: {"a":755,"b":10,"c":15,"d":31}
sexagesimal: {"a":"1:30","b":"190:20:30"}
dates: {"a":"2001-12-14","b":"2001-12-14T21:59:43Z"}
merge key: {"base":{"r":4,"teeth":8},"gear":{"<<":{"r":4,"teeth":8},"teeth":12}}
tag: !!binary: ERROR unknown tag !<tag:yaml.org,2002:binary> (1:21)
tag: !!set: ERROR unknown tag !<tag:yaml.org,2002:set> (1:18)

aliases that multiply (313 bytes): read in 0.2 ms; leaves if walked: 100000000; shared objects: true

a 4.9 MB file of 60000 items: 199 ms

js-yaml, load only, bundled and minified: 42.6 KB, 14.4 KB gzipped
```

## Our JSON reader, on the cases YAML's rules should agree with

`src/data/json-reader.ts` (`readJson`), run from a scratch script.

```text
duplicate keys: the last value, at the first place ({"a": 2})
a big integer: 9007199254740992, 1.2345678901234568e+29 (the nearest numbers, as JSON.parse)
too large a number: MISTAKE line 1, col 7: the number 1e400 is too large
an empty file: MISTAKE line 1, col 1: expected a value: the file is empty
a top-level number: 42
a key named __proto__: a key like any other (objects are Maps)
a comment: MISTAKE line 1, col 9: expected , or } after a key's value, not a comment: JSON can't have comments
a 5.1 MB JSON file (the same 60,000 items): 64 ms, 49 ms, 48 ms
```

## The `yaml` library 2.9.1: not measured

It isn't in the project. I installed a copy under `tmp/yaml-eval/` (gitignored; nothing in `package.json` or the lockfile changed) and wrote `tmp/yaml/probe-yaml.ts`, the same cases through it. The permission system declined to run it, and I didn't work around that. What's known of it is from its registry page and its documentation (https://registry.npmjs.org/yaml/latest, https://eemeli.org/yaml/), read 2026-12-05:

- ISC licence, no dependencies, Node 14.6 and up, a browser build; 686,297 bytes unpacked.
- "Passes all of the yaml-test-suite tests."
- YAML 1.2 by default, with the `core` schema; 1.1 on request. Merge keys (`<<`) are off under 1.2 and on with `merge: true`.
- `maxAliasCount`, 100 by default: "Prevent exponential entity expansion attacks by limiting data aliasing".
- `uniqueKeys`, on by default. `stringKeys`: "Parse all mapping keys as strings. Treat all non-scalar keys as errors."
- Errors carry a `code` (among them `TAB_AS_INDENT`, `BAD_INDENT`, `DUPLICATE_KEY`, `MULTIPLE_DOCS`, `BAD_ALIAS`, `NON_STRING_KEY`, `TAG_RESOLVE_FAILED`, `RESOURCE_EXHAUSTION`, `MISSING_CHAR`) and an offset; a `LineCounter` turns an offset into a line and a column. Parsed nodes keep the range of text they came from.
- Not known: its size in a bundle, and its speed on a 5 MB file.
