# Strudel REPL for Obsidian

Strudel REPL brings a native live-coding music studio into Obsidian while preserving playback from fenced `strudel` blocks in Markdown notes. Tunes are ordinary `.strudel` files stored in the vault, so they remain portable, searchable, and versionable.

This project is an AGPL-licensed derivative of [dudaanton/obsidian-strudel-plugin](https://github.com/dudaanton/obsidian-strudel-plugin) and includes adapted code from [Strudel](https://codeberg.org/uzu/strudel). It is not affiliated with the Strudel maintainers.

> [!WARNING]
> Strudel patterns are JavaScript. Running a tune gives that code the same trust as other code executed by an enabled Obsidian community plugin. Review unfamiliar code before running it.

## What is included

- A full-pane Studio for `.strudel` files, with line numbers, Run, Stop, Save, New, examples, status, error output, and a default visualization.
- Live evaluation with active-pattern highlighting.
- `slider()` controls and inline `_pianoroll`, `_punchcard`, `_spiral`, `_scope`, `_spectrum`, and `_pitchwheel` canvases.
- Commands to create or open a tune and to import the current Markdown selection or fenced `strudel` block without changing the note.
- Existing Markdown live-preview playback, syntax highlighting, sample caching, and theme-aware controls.
- Lazy audio and network initialization: loading the plugin or opening an editor does not start audio or download samples.

Studio shortcuts:

| Action | Windows/Linux | Alternative |
| ------ | ------------- | ----------- |
| Run    | `Ctrl+Enter`  | `Alt+Enter` |
| Stop   | `Ctrl+.`      | `Alt+.`     |

## Scope and limitations

The Studio mirrors the core editing, evaluation, transport, highlighting, and visualization workflow of the Strudel web REPL. It does not embed strudel.cc and does not include its sharing, accounts, documentation site, PWA shell, or every browser/hardware integration. Hydra, gamepad, OSC, serial, and Csound parity are outside the current scope. MIDI has not been verified on every device.

Android playback is best effort. On iOS, treat the Studio as an editor: audio playback is not currently supported by this project.

## Network and privacy

The plugin ships no telemetry, analytics, self-updater, or remote executable JavaScript. A tune is arbitrary JavaScript, however, and can make any network request that the Obsidian host permits. Built-in Strudel features may fetch configured sample maps and audio, soundfont data, or Shabda resources; a tune can also request MIDI or microphone permission. The default sample maps are hosted in the `felixroos/dough-samples` GitHub repository. Cached samples are written to the configured vault folder. Loading the plugin does not initiate audio or network activity; these capabilities are activated by a run or an explicit tune action.

## Installation

### Release files

Download `main.js`, `manifest.json`, and `styles.css` from the [latest GitHub release](../../releases/latest). Place exactly those files in:

> [!IMPORTANT]
> This is an independent experimental fork that currently uses the same plugin ID as the Community Plugins version. Back up the existing plugin folder before installing; a manual installation replaces that version.

```text
<vault>/.obsidian/plugins/strudel-repl/
```

Reload Obsidian, open **Settings → Community plugins**, and enable **Strudel REPL**.

### Local build

Node.js 22 or newer is required.

```sh
npm ci --ignore-scripts
npm run quality
npm run package
```

The verified installation payload is written to `.release/strudel-repl/`. The packaging check rejects extra files, source maps, generated asset folders, Node/Electron product imports, and a `main.js` larger than 2.75 MiB.

For iterative development, copy `.env.example` to `.env`, set `TARGET_VAULT_DIR` to a disposable test vault, and use `npm run deploy:test`. Do not develop against your primary vault.

## Release process

`npm run release:check -- --tag 0.1.0` performs formatting, lint, tests, type checking, production build, architecture checks, packaging, version consistency checks, and exact-tag validation. It does not create a tag, publish to npm, push, or create a GitHub release.

GitHub release tags must match `manifest.json` exactly and must not have a `v` prefix. The automated release remains a draft and uploads only `main.js`, `manifest.json`, and `styles.css`.

The Community Plugins ID `strudel-repl` belongs to the existing upstream listing. Do not publish a fork under that ID without coordinating with its maintainer; submit compatible improvements upstream or choose a new approved identity.

## Security and licenses

Read [SECURITY.md](SECURITY.md) before running untrusted tunes. The project is distributed under AGPL-3.0-or-later; see [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for provenance and bundled-library notices.
