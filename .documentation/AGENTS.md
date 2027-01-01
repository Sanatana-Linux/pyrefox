# Documentation guidance

- This directory owns feature documentation, screenshots, parity tracking, and theme provenance; keep all project documentation here.
- Link source references to maintained files under `src/`, not generated copies under `dist/`.
- Documentation-only edits need no build. For code changes described here, verify with `npm run typecheck`; build-affecting changes also require `nix develop --command npm run build`.
