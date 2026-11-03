# Snapmaker U1 converter from upstream

Copied unmodified from https://github.com/Dragon2203/makerworld-to-snapmaker-u1

- **Version:** v1.9.0
- **Commit:** bdee931286e6afeeee7a730c03cbd58577d582ec

Required Notice: Copyright thadius83 (https://github.com/thadius83)

Parts of these files are under the PolyForm Noncommercial License 1.0.0 (`LICENSE-POLYFORM`), the rest under MIT (`LICENSE`). See `THIRD_PARTY_NOTICES.md`.

## Updating

Do not edit these files. To take a new upstream version, copy the same files over these, update the version and commit above, compare `scripts/u1-engine-files.json` with the `content_scripts` order in upstream's `manifest.json`, then run `npm test` and `npm run build`.

Only the conversion engine was copied. Upstream's page script, settings page, download handling and error report UI are not used; this extension has its own.
