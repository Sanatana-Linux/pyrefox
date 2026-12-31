# Documentation guidance

- This directory owns user-facing feature documentation and screenshots; keep feature explanations here.
- `docs/` is reserved for internal implementation and provenance records, not user-facing feature pages.
- Link source references to maintained files under `src/`, not generated copies under `dist/`.
- Documentation-only edits need no build. For code changes described here, verify with `npm run typecheck`; build-affecting changes also require `nix develop --command npm run build`.
