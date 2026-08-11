# Security policy

## Supported versions

Security fixes are applied to the current `0.1.x` development line. Earlier pre-release builds are unsupported.

## Trust model

This plugin evaluates Strudel tunes as JavaScript inside Obsidian. A malicious tune can access capabilities available to an enabled community plugin and may read or modify vault data. Only run code you wrote or reviewed from a source you trust.

The plugin deliberately avoids shipping remote executable JavaScript, telemetry, and self-updating code. Evaluated tune code can still make arbitrary requests allowed by the Obsidian host. Built-in Strudel features may fetch configured sample maps and audio, soundfont data, or Shabda resources, and a tune may request MIDI or microphone permission. Treat tune authors, configured URLs, and resource hosts as part of the trust boundary. Disable remote sample sources and use a local cache for stricter offline operation. Plugin load itself must not initiate network or audio activity.

## Reporting a vulnerability

Please report vulnerabilities privately through the repository's **Security** tab when private vulnerability reporting is available. Otherwise, contact the maintainer address published in `package.json`. Do not include vault contents, credentials, tokens, or exploit details in a public issue.

Include the plugin version, Obsidian version, operating system, minimal reproduction, impact, and whether the issue also reproduces in the upstream project. This worktree is a derivative; report upstream-only issues to the upstream maintainer as well.

## Release safeguards

The release checks require an exact three-file payload (`main.js`, `manifest.json`, and `styles.css`), reject source maps and generated asset directories, reject Node/Electron product imports and remote-code loading patterns, cap `main.js` at 2.75 MiB, and require the release tag to equal the manifest version without a `v` prefix.
