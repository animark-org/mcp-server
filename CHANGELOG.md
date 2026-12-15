# Changelog

## Unreleased

### Changed
- Documented the low-saturation editorial palette: token form, semantic red / green / orange roles, no hex.
- `@pin` guidance now lists all 16 supported types with their default curved or orthogonal routing, and the 24 unsupported ones.
- Documented Chaos Sim for 17 types (16 graph, 1 sequence) in the guidelines prompt, skill and selection reference.

## 2.1.0

### Added
- Agent Skill in `skills/animark` (workflow and diagram selection reference), included in the npm package.
- README instructions for installing the skill with the Skills CLI, in Claude Code and in Cursor.

### Fixed
- The `diagramming_guidelines` prompt no longer presents `current: true` / `critical: true` as valid for every type: `architecture` rejects both.
- Removed the outdated notes saying the package is not on npm.

## 2.0.0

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
