# sidecar-reader

One shared capped text reader (`src/sidecar.ts`, `readCappedText`) for the baseline and history sidecars — identical error messages, unchanged caps and decoding policies, four duplicated functions collapsed — plus one shared contract test covering missing file, directory, symlink, over-cap, BOM and invalid UTF-8 on both sidecars. Byte-identical internal seam; no CLI change, no bundling with one.
