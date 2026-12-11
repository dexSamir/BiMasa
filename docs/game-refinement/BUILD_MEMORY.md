# Production build memory hotfix — 11 December 2026

Baseline: `d85cc459221498ef2e141bdabb81ed1da884510d`. Only build processing changes; no hosted configuration, dependencies, application behavior or access controls change.

## Reproduction and cause

The existing Render configuration sets `NODE_OPTIONS=--max-old-space-size=320`. This also limits Vite's build process. A production compilation of 2,410 modules exhausts the JavaScript heap after transformation: the final local GC recorded 316.1 MB used and `FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory`. Two isolated-output runs reproduced this failure. Reducing Rollup `maxParallelFileOps` to 16 also failed. An unchanged build succeeded at a diagnostic 512 MiB heap, confirming a finite build working set exceeding the configured ceiling rather than an observed unbounded leak.

Lucide's named barrel imports caused the compiler to visit the full icon library before tree-shaking. The fix resolves named icons to the exact ESM modules exported by the installed package, before Rollup expands that barrel. No icon list is duplicated or guessed; aliases come from the installed exports. Unsupported bindings retain the original import. The hook runs only for builds, after TypeScript transformation, and excludes dependencies.

The completed pipeline exposed another avoidable peak: `compress-web.mjs` scheduled every file's Brotli/gzip work simultaneously. It now processes files sequentially, retaining the two encodings per file, Brotli quality 8, gzip level 9, size threshold and skip-if-larger behavior. Native compression buffers are not bounded by the V8 heap limit.

## Changes

- `apps/web/vite.config.ts`: build-only direct named-icon resolution. Existing React/Tailwind plugins, Goygoy asset validation, drawing renderer emission, manual runtime chunk and lazy loading remain.
- `scripts/compress-web.mjs`: bound concurrent file processing without changing compression formats or parameters.
- This measurement record.

No source maps were enabled: resolved production settings remain `sourcemap: false`, `minify: 'esbuild'`. Build-time Goygoy validation was inspected and retained. Authentication, privacy, moderation, eligibility, games, flags and `render.yaml` are untouched.

## Measurements

Local macOS arm64, Node **22.14.0**, Vite **6.4.6**, `/usr/bin/time -l`. The reported hosted Node is 22.24.0; that exact patch/platform was not tested locally. RSS below is the measured maximum resident set size, converted from bytes to MiB; it is not the V8 heap and does not impose a total operating-system RAM cap. These are individual local samples, not hosted capacity guarantees.

| Stage / heap setting | Before | After |
| --- | --- | --- |
| Vite, 320 MiB old-space | **Failed**, 471,318,528 B RSS (449.5 MiB), 2,410 modules | **Passed**, 426,508,288 B RSS (406.8 MiB), 864 modules |
| Vite, matched diagnostic 512 MiB old-space | Passed, 579,158,016 B RSS (552.3 MiB) | Passed, 578,420,736 B RSS (551.6 MiB) |
| Compression alone, 320 MiB old-space | 789,463,040 B RSS (752.9 MiB) | 91,701,248 B RSS (87.5 MiB) |
| Full pipeline, 320 MiB old-space | Original fails in Vite; after the icon fix alone it passes with 734,117,888 B peak RSS (700.1 MiB) | **Passed**, 504,741,888 B peak RSS (481.4 MiB) |

At 512 MiB V8 allows more heap growth before collection, so the matched diagnostic RSS did not materially fall. The important 320 MiB result is the same previously failing compilation now completing, with 1,546 fewer transformed modules. Compression's separate native-memory reduction prevents that later stage from becoming the dominant peak. Full-pipeline measurements cover the command and its children; they are not a simultaneous process-tree sum.

Commands used before and after the source fix (isolated Vite outputs):

```sh
/usr/bin/time -l env NODE_OPTIONS=--max-old-space-size=320 \
  node node_modules/vite/bin/vite.js build apps/web \
  --outDir /tmp/bimasa-build-memory/after --emptyOutDir
/usr/bin/time -l env NODE_OPTIONS=--max-old-space-size=320 npm run build
/usr/bin/time -l env NODE_OPTIONS=--max-old-space-size=320 node scripts/compress-web.mjs
```

The baseline used the same Vite command with an isolated `before` output directory. The 512 MiB runs changed only the diagnostic heap setting. The concurrency experiment used a temporary wrapper configuration; none of those probes or instrumentation is shipped.

## Verification

- Final full production pipeline at the existing **320 MiB** old-space limit: **passed**, 3.54 seconds, including Vite minification, compression and server bundling.
- Final lint and typecheck: **passed**. `git diff --check`: **passed**.
- Exact installed ESM identity checks: **197 icon bindings across 29 application files passed**, including alias handling; unsupported-name fallback and dependency exclusion also passed. The probe includes the same TypeScript removal that precedes the build hook.
- Before/after output retains **39 JavaScript chunks**, including separate Renk, Okey, Kelime, Goygoy and Çizgi chunks. Total JavaScript: 1,549,620 B before, 1,549,601 B after. No emitted source maps in either build.
- **688** generated gzip/Brotli assets decompress to their exact originals after the final build.
- Existing bundle-size warning remains; no build failure. No general audit or unrelated test-suite rerun was performed.

No commit, push, deployment, hosted configuration change or feature activation was requested or performed for this hotfix. The authorized operator still needs to validate the build on hosted Node 22.24.0/Linux and its actual memory budget. The inherited heap cap was reproduced locally, not increased in repository configuration.
