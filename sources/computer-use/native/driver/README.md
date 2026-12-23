# Maintained native driver

The macOS package uses [0.76.2-gugu.4](https://github.com/GUYI-AI/cua/releases/tag/gugu/0.76.2-gugu.4). Windows and Linux keep upstream 0.36.0. See LICENSE.md and THIRD_PARTY_NOTICES.md for licensing.

## Background navigation

A background Cmd+L in a Chromium window selects its native address bar through accessibility. The same session can type into that field and press Return to choose its associated suggestion. The driver rechecks the window and control before each action. Read the original window again to verify the destination. Explicit element and pixel targets, foreground input and ordinary document editing keep upstream behavior.

## Background pixel input

A background pixel click that the driver delivers as an accessibility press runs under the same focus-steal suppression and window-change watch as an element click, so an app that activates itself on a press (Chromium's New Tab button) gives the front back. Keys sent at a point (`type_text`, `press_key`, `hotkey` or a menu equivalent with `x`, `y`) are refused with `target_focus_unconfirmed` and `dispatched: false` when the element there does not take keyboard focus in the background; nothing is sent.

## Giving the front back

When an app the driver works activates itself (Chromium on launch, on a new window and on some presses), the driver makes the person's key window front and key again through WindowServer, the way its foreground tools front an exact window. The AppKit activation request it used before blocks for about a second under cooperative activation and is often ignored while Chromium is launching; it remains the fallback.

## Reopening a closed window

`launch_app` on an app that is already running sends it a reopen request without activating it. The launch helper now waits up to 5 s for LaunchServices to deliver the request instead of returning as soon as it sees the running process; before, it exited first and a closed window never came back. URLs handed to a running app go the same way. A running app that already shows a window, on screen or on another Space, gets no request at all: Chromium activates itself on every reopen, and agents look apps up with `launch_app`.

## Background menus

Opening a context menu or a pop-up button menu in a background app orders that app's window in front for a moment. It is refused only when another app's normal window is within 50 points of what would be raised; other windows of the screen do not matter. Afterwards the raised window stays above other windows that are not the front app's.

## Distribution

Both macOS pins in `runtime/driver-resources.mjs` share one ad-hoc signed universal archive. On first use, `prepareDriver` checks the archive SHA-256, architecture, signature and `cua-driver 0.76.2` version. Each archive has its own cache directory under the App data directory. The App ships the schema and notices and downloads the executable separately.

## Reproduction

`patched-macos-0.76.2-gugu.4.json` records the upstream commit, maintenance commit, patch and source hashes, compiler and accepted package hashes. Older metadata and patches describe their own releases.

1. Prepare a clean checkout of the recorded upstream commit, Rust 1.97.1, the macOS SDK and both Apple targets.
2. From the Computer Use source directory, run `node native/build-patched-driver.mjs --revision 0.76.2-gugu.4 --source <checkout> --out <output>/cua-driver-arm64 --arch arm64`. Repeat with `--arch x64` and the output name `cua-driver-x64`. The build checks the full patch and each modified file before invoking Cargo.
3. Combine the two slices with `lipo -create`. Sign the result with `codesign --force --sign - --timestamp=none cua-driver` and verify with `codesign --verify --strict --all-architectures cua-driver`. Package the executable as the sole root member of a gzip-compressed tar archive.
4. Use `native/update-tool-specs.mjs` with an isolated `GUGU_EXTENSION_DATA_DIR` on Apple Silicon to capture the pinned executable's schema. Rebuild the runtime and program and run the App tests.
