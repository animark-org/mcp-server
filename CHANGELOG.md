# Changelog

## 2.0.0 (unreleased)

Rebuilt as a pure open-source protocol bridge. First release built from this repository.

### Breaking
- The server now forwards tool calls over HTTPS. Parsing, validation, linting and rendering happen on the AniMark service, so every diagram tool needs network access and sends the diagram text.
- `init` covers Claude Code and Cursor only, writes project files by default (`--global` for user files) and pins the version. `--mode local` is gone, and `--with-rules` writes nothing.
- `ANIMARK_STUDIO_URL` is no longer read. The optional `sharp` dependency is gone.

### Added
- `ANIMARK_API_URL` and `ANIMARK_API_KEY` (the 1.x names still work).
- Server instructions and the `diagramming_guidelines` prompt.
- `npm-shrinkwrap.json`.

### Security
- HTTPS only, redirects refused.
- `outputPath` rejects symbolic links that lead outside the output root.
- `init` refuses symbolic links in project configuration and never prints environment values.

## 1.x

Versions up to 1.1.0 ran as a locally bundled server and were not built from this repository. The security commitments here do not describe them.
