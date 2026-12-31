# Repository guidance

- `src/` is maintained Pyrefox source, including the CSS and assets consumed by the chrome build; `dist/` is generated output.
- `dist/` is generated build output. Edit source and build scripts, not generated files.
- `.documentation/` owns user-facing feature documentation. `docs/` holds internal implementation and provenance records, including parity and theme-snapshot notes.
- Verify source changes with `npm run typecheck`; run `nix develop --command npm run build` for build-affecting changes. Use `nix flake check` for Nix changes.
