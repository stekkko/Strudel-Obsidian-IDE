# Strudel REPL Studio for Obsidian

[![Quality](https://github.com/stekkko/Strudel-Obsidian-IDE/actions/workflows/ci.yml/badge.svg)](https://github.com/stekkko/Strudel-Obsidian-IDE/actions/workflows/ci.yml)
[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg)](LICENSE)

Write, save, and perform [Strudel](https://strudel.cc/) live-coded music without leaving Obsidian. The plugin opens ordinary `.strudel` files in a dedicated Studio and continues to support playable fenced `strudel` blocks in Markdown notes.

![Strudel Studio playing a tune with IntelliJ-inspired syntax highlighting, inline scopes, and a pianoroll](docs/images/strudel-studio-playing.png)

This project is an independent AGPL-licensed derivative of [dudaanton/obsidian-strudel-plugin](https://github.com/dudaanton/obsidian-strudel-plugin) and includes adapted code from [Strudel](https://codeberg.org/uzu/strudel). It is not affiliated with the Strudel maintainers.

> [!WARNING]
> A Strudel tune is JavaScript. Running a tune gives its code the same trust as other code executed by an enabled Obsidian community plugin. Read unfamiliar tunes before running them.

> [!IMPORTANT]
> This experimental fork currently uses the same plugin ID as the existing Community Plugins version. Back up `.obsidian/plugins/strudel-repl/` before installing; a manual installation replaces that version.

## Highlights

| Area             | What is included                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| Native Studio    | Full-pane editor for `.strudel` files with line numbers, wrapping, errors, status, and automatic vault persistence |
| Transport        | Run, Stop, Save, New, examples, toolbar controls, and keyboard shortcuts                                           |
| Live feedback    | Active-pattern highlighting, a default pianoroll, and inline visualizers                                           |
| Interactive code | `slider()` widgets update tune values while the pattern is playing                                                 |
| Markdown         | Play fenced `strudel` blocks in Live Preview and import a selection or block into Studio                           |
| Audio lifecycle  | Lazy initialization and cleanup on Stop, file switch, view close, plugin disable, and reload                       |
| Appearance       | Obsidian-aware UI plus IntelliJ Kotlin-inspired dark and light syntax colors                                       |
| Privacy          | No telemetry, analytics, self-updater, or remote executable JavaScript                                             |

## Requirements and compatibility

- Obsidian `1.9.14` or newer.
- Windows, macOS, and Linux desktop use Web Audio through Obsidian's runtime.
- Android playback is best effort.
- On iOS, use Studio as an editor; audio playback is not currently supported by this project.
- Node.js 22 or newer is required only when building from source.

## Installation

### Install a release manually

1. Open the [latest GitHub release](../../releases/latest).
2. Download these three files from **Assets**:
   - `main.js`
   - `manifest.json`
   - `styles.css`
3. Create this folder inside the vault if it does not already exist:

   ```text
   <vault>/.obsidian/plugins/strudel-repl/
   ```

4. Put exactly the three downloaded files in that folder.
5. In Obsidian, open **Settings → Community plugins**.
6. Reload the plugins list or restart Obsidian, then enable **Strudel REPL**.

Do not double-click a `.strudel` file in Windows Explorer. Windows does not know this extension by default. Create or open tunes from inside Obsidian so the plugin can attach its Studio view.

### Update

Stop playback, back up the existing plugin folder, and replace its three release files with files from the newer matching release. Reload Obsidian after replacement.

### Roll back

Stop playback, disable the plugin, and restore the backed-up `main.js`, `manifest.json`, and `styles.css`. Settings are kept in the plugin's `data.json`; preserve that file when you want to retain the same configuration.

## First tune

1. Open the Obsidian command palette with `Ctrl/Cmd+P`.
2. Run **Strudel REPL: Create new tune**.
3. Choose an item from **Examples…**, or paste this pattern:

   ```js
   setcpm(128 / 4)

   stack(sound('bd*4').gain(0.9), sound('~ sd').gain(0.75), sound('hh*8').gain('0.35 0.2')).bank(
     'RolandTR909'
   )
   ```

4. Press `Ctrl+Enter` or click **Run**.
5. Press `Ctrl+.` or click **Stop** when finished.

New tunes are stored in the vault-relative folder configured under **Settings → Strudel REPL → Tune folder**. The default is `Strudel/`.

## Studio interface

The toolbar contains:

- **Run** — evaluates the whole tune and starts or replaces playback.
- **Stop** — stops playback and removes inline and bottom visual output.
- **Save** — writes the current editor contents to the `.strudel` file.
- **New** — creates another uniquely named tune.
- **Examples…** — loads Drum machine, Polyrhythmic melody, or Euclidean groove starter code.
- **Status** — displays Ready, Evaluating, Playing, Stopped, or Error.

### Keyboard shortcuts

| Action | Windows/Linux | Alternative |
| ------ | ------------- | ----------- |
| Run    | `Ctrl+Enter`  | `Alt+Enter` |
| Stop   | `Ctrl+.`      | `Alt+.`     |

The alternative shortcuts are useful when the primary combination is reserved by the operating system or another Obsidian command.

## Obsidian commands

Open the command palette and search for **Strudel REPL**:

| Command                           | Behavior                                                                                           |
| --------------------------------- | -------------------------------------------------------------------------------------------------- |
| Play strudel block at caret       | Plays the fenced `strudel` block containing the caret                                              |
| Stop playback                     | Stops the active Studio tune or Markdown block                                                     |
| Create new Strudel block          | Inserts an empty fenced `strudel` block into the current Markdown editor                           |
| Create new tune                   | Creates and opens a unique `.strudel` file                                                         |
| Open tune                         | Searches all `.strudel` files in the vault                                                         |
| Open selection or block in studio | Copies the selected code, or the block under the caret, into a new tune without modifying the note |

The audio-waveform ribbon button opens the tune picker. If the vault contains no tunes, it creates the first one.

## Markdown playback

Fenced blocks remain useful for small patterns embedded in notes:

````markdown
```strudel
note("<c3 eb3 g3 bb3>*2")
  .sound("sawtooth")
  .lpf(sine.range(500, 1800).slow(8))
  .decay(0.2)
  .room(0.25)
```
````

Open the note in Live Preview and use the player shown above the block. For a larger composition, place the caret in the block and run **Open selection or block in studio**.

## Visualizers and sliders

Studio supports the Strudel visual helpers integrated into this build:

- `_pianoroll()`
- `_punchcard()`
- `_spiral()`
- `_scope()`
- `_spectrum()`
- `_pitchwheel()`

Example:

```js
sound('bd sd [hh hh]*2')
  .bank('RolandTR909')
  .gain(slider(0.8, 0, 1))
  ._pianoroll({ labels: 1 })
```

Inline visualizers appear near the expression that creates them. When no custom painter is active, Studio shows a feedback pianoroll at the bottom. **Stop** disposes animation work and removes visual output so the editor remains easy to use.

## Settings

Open **Settings → Strudel REPL**.

| Setting                | Default              | Purpose                                                                       |
| ---------------------- | -------------------- | ----------------------------------------------------------------------------- |
| Tune folder            | `Strudel`            | Vault-relative destination for newly created `.strudel` files                 |
| Editor font size       | `16`                 | Font size for newly opened Studio views, from 12 to 32 px                     |
| Show line numbers      | Enabled              | Displays the editor gutter                                                    |
| Wrap long lines        | Enabled              | Wraps code instead of requiring horizontal scrolling                          |
| Sounds cache directory | Empty                | Optional vault-relative directory for cached audio                            |
| Save to cache          | Enabled              | Saves downloaded sounds; existing cached sounds remain readable when disabled |
| Samples to preload     | Built-in sample maps | One sample-map URL per line, loaded on first playback                         |

Changing sample URLs invalidates the prepared sample set. The next playback loads the updated configuration.

## Samples, network, and privacy

Loading the plugin or opening Studio does not start audio or download samples. The first explicit Run initializes audio and loads configured sample maps.

The default maps come from the public `felixroos/dough-samples` repository. Built-in Strudel features may fetch sample audio, soundfont data, or Shabda resources. A tune can also make network requests or ask for MIDI or microphone access because it is JavaScript running inside Obsidian.

The plugin itself ships no telemetry, analytics, advertising, account system, self-updater, or remote JavaScript loader. See [SECURITY.md](SECURITY.md) for the trust model and vulnerability reporting instructions.

## Troubleshooting

### The plugin is missing from Community plugins

- Confirm the folder is exactly `<vault>/.obsidian/plugins/strudel-repl/`.
- Confirm it directly contains `main.js`, `manifest.json`, and `styles.css` rather than another nested folder.
- Reload Obsidian, then enable **Strudel REPL** under Community plugins.

### Windows asks which app should open `.strudel`

Open the file from the Obsidian file explorer or use **Strudel REPL: Open tune**. The Studio is an Obsidian view; Windows file associations are not required.

### Run shows Playing but there is no sound

- Start playback from an explicit click or keyboard action so the Web Audio context can resume.
- Check Obsidian and system output volume.
- Wait for the first sample-map and audio download to finish.
- Confirm that a firewall, proxy, or offline mode is not blocking the configured sample URLs.
- Try the built-in **Drum machine** example before debugging a custom tune.
- Open Obsidian's developer console and look for a sample or audio error without sharing private vault content.

### Visualizers remain after Stop

Release `0.1.0` includes cleanup for inline canvases, the bottom feedback surface, animation frames, resize listeners, MIDI output, and audio worklets. Verify that the installed `manifest.json` says `0.1.0`, then reload Obsidian after replacing all three release files.

### A tune reports an evaluation error

Studio keeps the error visible without silently replacing source text. Correct the reported line and Run again. When testing copied code, remember that this build intentionally does not include every browser package available on strudel.cc.

## Scope and known limitations

Studio mirrors the core editing, evaluation, transport, highlighting, sliders, and visualization workflow of the Strudel web REPL. It does not embed strudel.cc and does not include its sharing, accounts, documentation site, or PWA shell.

Hydra, gamepad, OSC, serial, and Csound parity are outside the current scope. MIDI has not been verified with every device. Custom code that depends on an omitted package may need adaptation.

The Community Plugins ID `strudel-repl` belongs to the existing upstream listing. This repository is for source distribution and manual testing; do not submit this fork under that ID without coordinating with the upstream maintainer or choosing a new approved identity.

## Build from source

Clone the repository and install the locked dependencies with Node.js 22 or newer:

```sh
git clone https://github.com/stekkko/Strudel-Obsidian-IDE.git
cd Strudel-Obsidian-IDE
npm ci --ignore-scripts
npm run quality
npm run package
```

The verified installation payload is written to `.release/strudel-repl/`.

For iterative development, copy `.env.example` to `.env`, set `TARGET_VAULT_DIR` to a disposable test vault, and use `npm run deploy:test`. Do not develop against a primary vault.

### Quality commands

| Command                                | Checks                                                                |
| -------------------------------------- | --------------------------------------------------------------------- |
| `npm run format:check`                 | Release metadata and documentation formatting                         |
| `npm run lint`                         | TypeScript and Vue lint rules, including Obsidian rules               |
| `npm test`                             | Unit and lifecycle regression suite                                   |
| `npm run build`                        | TypeScript plus production Vite bundle                                |
| `npm run architecture:check`           | No Node/Electron imports or remote executable code in product sources |
| `npm run artifact:check`               | Exact artifact names, size budget, and forbidden asset checks         |
| `npm run release:check -- --tag 0.1.0` | Audit, quality, package, and version/tag consistency                  |

The release packager accepts exactly `main.js`, `manifest.json`, and `styles.css`; it rejects source maps, generated asset directories, Node/Electron product imports, unexpected files, and a `main.js` larger than 2.75 MiB.

## Release 0.1.0 verification

- 33 automated tests pass across settings, tune files, Studio editor, widgets, syntax theme, runtime lifecycle, and resource lifecycle.
- Production dependency audit reports zero vulnerabilities.
- Production bundle contains no Node/Electron imports or remote executable code.
- Exact release assets:

| File            | SHA-256                                                            |
| --------------- | ------------------------------------------------------------------ |
| `main.js`       | `6c2453f3cc5bcb36b55a42fdf0fbcb5372acddf8ee2be12088e22e1ea0104e4d` |
| `manifest.json` | `2d8fbf44f6df5860377e8c5f0ee44d75298b24031e05539e345b3b6e9e6378e4` |
| `styles.css`    | `02e075ab6c4a8afda7fa2b858c96b8ea8d11bce1202f07f5467fa658864886af` |

## License and attribution

The project is distributed under [GNU AGPL-3.0-or-later](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for bundled-library provenance and notices.

Upstream projects:

- [dudaanton/obsidian-strudel-plugin](https://github.com/dudaanton/obsidian-strudel-plugin)
- [Strudel](https://codeberg.org/uzu/strudel)
- [dough-samples](https://github.com/felixroos/dough-samples)
