# Maintained native driver

The macOS package uses [0.76.2-gugu.1](https://github.com/GUYI-AI/cua/releases/tag/gugu/0.76.2-gugu.1). Windows and Linux keep upstream 0.36.0. See LICENSE.md and THIRD_PARTY_NOTICES.md for licensing.

## Background navigation

A background Cmd+L in a Chromium window selects its native address bar through accessibility. The same session can type into that field and press Return to choose its associated suggestion. The driver rechecks the window and control before each action. Read the original window again to verify the destination. Explicit element and pixel targets, foreground input and ordinary document editing keep upstream behavior.

## Distribution

Both macOS pins in `runtime/driver-resources.mjs` share one ad-hoc signed universal archive. On first use, `prepareDriver` checks the archive SHA-256, architecture, signature and `cua-driver 0.76.2` version. Each archive has its own cache directory under the App data directory. The App ships the schema and notices and downloads the executable separately.

## Reproduction

`patched-macos-0.76.2-gugu.1.json` records the upstream commit, maintenance commit, patch and source hashes, compiler and accepted package hashes. Older metadata and patches describe their own releases.

1. Prepare a clean checkout of the recorded upstream commit, Rust 1.97.1, the macOS SDK and both Apple targets.
2. From the Computer Use source directory, run `node native/build-patched-driver.mjs --revision 0.76.2-gugu.1 --source <checkout> --out <output>/cua-driver-arm64 --arch arm64`. Repeat with `--arch x64` and the output name `cua-driver-x64`. The build checks the full patch and each modified file before invoking Cargo.
3. Combine the two slices with `lipo -create`. Sign the result with `codesign --force --sign - --timestamp=none cua-driver` and verify with `codesign --verify --strict --all-architectures cua-driver`. Package the executable as the sole root member of a gzip-compressed tar archive.
4. Use `native/update-tool-specs.mjs` with an isolated `GUGU_EXTENSION_DATA_DIR` on Apple Silicon to capture the pinned executable's schema. Rebuild the runtime and program and run the App tests.
