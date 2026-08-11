# Third-party notices

This project contains or bundles third-party software. The repository's AGPL-3.0-or-later license does not replace license notices that apply to those components.

## Vendored and adapted code

- **Strudel** — live-coding engine and related modules adapted from [codeberg.org/uzu/strudel](https://codeberg.org/uzu/strudel). Strudel is distributed under AGPL-3.0-or-later. The corresponding source used by this plugin is retained under `src/strudel/`.
- **CodeMirror syntax-highlighting adaptation** — `src/editor/SyntaxHighlighting.js` records its CodeMirror MIT-license provenance and is based on work credited in the source and repository history.
- **WebAudioFont data adaptation** — the plugin uses the precompiled data approach documented by [dudaanton/webaudiofontdata](https://github.com/dudaanton/webaudiofontdata) instead of evaluating remotely downloaded font code.

## Direct bundled libraries

Exact resolved versions and integrity hashes are recorded in `package-lock.json`.

| License      | Packages                                                                                                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Apache-2.0   | `@internationalized/date`, `webmidi`                                                                                                                                                                                           |
| BSD-2-Clause | `escodegen`                                                                                                                                                                                                                    |
| ISC          | `chord-voicings`, `lucide-vue-next`, `sfumato`                                                                                                                                                                                 |
| MIT          | `@codemirror/language`, `@codemirror/merge`, `@codemirror/state`, `@codemirror/view`, `@tonaljs/tonal`, `@vueuse/core`, `acorn`, `dayjs`, `estree-walker`, `fraction.js`, `nanoid`, `nanostores`, `pinia`, `soundfont2`, `vue` |

Transitive dependencies and their license metadata are available in the corresponding packages resolved by `package-lock.json`. Copyright remains with the respective authors and contributors.
