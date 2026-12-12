# Changelog - gphoto2-webapp

All notable changes of the web app (`GP2_WEBAPP_VERSION` in
`webapp/app.js`, also used as `?v=` cache buster in `webapp/index.html`).
The server changes are in the
[server changelog](https://github.com/thorsten-l/gphoto2-webapi/blob/master/CHANGELOG_WEBAPI_SERVER.md).

## 1.2.0 - 2026-12-12

Needs gphoto2-webapi server 1.2.0.

### Added

- **Server login** (Home page and dialog): when the server answers 401
  (`--auth-enabled`), a dialog asks for user and password and gets a
  session token. All API calls send it (`Authorization: Bearer`); the live
  stream and the image links get it as `?token=`. The token is kept in
  the browser tab (sessionStorage) until logout or server restart.
- **Preview frame rate**: 5, 10, 15, 30 fps or maximum (default 10,
  remembered in the browser).

### Changed

- **Sequences run on the server** (`/api/sequence/*`): the page may be
  closed or reloaded; when it opens again it shows the running sequence.
  Abort stops at once during a pause, during an exposure after the image.
- The config page and the sequence page load all settings with one
  request (`config/get-multi`).

## 1.0.2 - 2026-12-11

### Changed

- Preview: **snapshot** ends the live stream and puts the mirror down
  (`/api/preview/stop`); only **live** starts the stream again. Leaving the
  preview page ends a running stream, too.

## 1.0.1 - 2026-12-11

### Changed

- The preview page shows the live stream (`/api/capture-movie`) instead of
  a single image.

## 1.0.0 - 2026-12-11

### Added

- **Themes** Light, Dark and Astro (dim red on black for the night) on the
  Home page.
- **Sequence** page: number of images, pause, Tv or Bulb seconds, Av, ISO.
- **Capture**: buttons Half Press, Full Press and Release Shutter; bulb
  exposure; photo values (Tv, Av, ISO, ...) and all EXIF values of the last
  image.
- **Config** page: position of the mode wheel first, then Av, Tv, ISO,
  exposure compensation, white balance, metering, focus, drive mode,
  picture style, image format and capture target.
- Camera favicon.
- Version 1.0.0 on the version page.

### Changed

- Bootstrap 5.3.3 (color modes for the themes).
- `?v=` cache buster on the app files, so browsers load new versions.

### Fixed

- "trigger capture" did not update the capture file path.

## 2022

First version: sample web app for the gphoto2-webapi server (auto detect,
capture, show / download the captured image, ISO, preview, version).
