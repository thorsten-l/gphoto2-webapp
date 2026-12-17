# Changelog - gphoto2-webapp

All notable changes of the web app (`GP2_WEBAPP_VERSION` in
`webapp/app.js`, also used as `?v=` cache buster in `webapp/index.html`).
The server changes are in the
[server changelog](https://github.com/thorsten-l/gphoto2-webapi/blob/master/CHANGELOG_WEBAPI_SERVER.md).

## 1.3.1 - unreleased

### Added

- **Server page**: host name, operating system, kernel, CPU (architecture,
  model, cores), memory and swap of the host gphoto2-webapi runs on (needs
  a server with `/api/server/info`).

## 1.3.0 - unreleased

Needs gphoto2-webapi server 1.3.2 (empty text values, escaped text in JSON).

### Added

- Sequence page, **Fast series (burst)**: takes the images without waiting
  for their files (the seconds become the interval from start to start),
  optionally downloads the files to the server in the background, and
  lists all files with their download state below the table.
- Config page, **Camera Date & Time**: shows the camera clock next to the
  clock of this computer and the difference; a button sets the camera to
  the computer's time. Cameras with a UTC clock (`datetimeutc`, newer EOS)
  get the UTC time, others the local time (`datetime`). The page compares
  the camera's time zone (incl. daylight saving time) with the computer's and
  warns when they differ (e.g. EOS R100 with summer time on in winter).
  "re-read from camera" reconnects the camera (`/api/camera/reconnect`),
  because it reports its clock only when connected; setting the time
  reconnects as well.
- Config page, **Camera**: model and installed firmware
  (`/main/status/deviceversion`, Canon "3-1.0.2" is shown as 1.0.2).
- Config page, **Owner / Author / Copyright**: edit the camera's text
  settings `ownername`, `artist` and `copyright` (written into the EXIF data
  of new photos). Only changed fields are written; fields the camera does
  not have stay disabled; non-ASCII characters are refused. Settings the
  server blocks for the camera model (`write_blocked` of
  `/api/camera/status`, e.g. EOS R100) are read-only.

### Fixed

- Capture, trigger capture, auto detect, version, EXIF and shutdown: a
  failed request (server not reachable, login required) shows an error and
  re-enables the buttons - they stayed disabled and busy before.
- Camera and server data (EXIF values, detected models and ports, widget
  labels, version names) is shown as plain text instead of HTML.
- Long exposure (bulb): the seconds are validated (1..240) before the
  request (was: e.g. "NaN" for an empty field).
- Page content taller than the window can be scrolled (config / sequence
  pages).
- Toast messages are shown above the login dialog.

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
