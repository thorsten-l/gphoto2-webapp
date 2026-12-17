# gphoto2-webapp

This is a sample WebApp to demonstrate the usage of the `gphoto-webapi` server only.

Version 1.3.1 (for gphoto2-webapi server 1.3.2 or newer). Changes: [CHANGELOG.md](CHANGELOG.md)

Static HTML/JavaScript (Bootstrap 5.3), no build step. Set the server URL
`gphoto2_webapi_url` in `webapp/config.js`. Pages:

- **Home**: theme (Light, Dark, Astro) and server login (only needed if
  the server runs with `--auth-enabled`)
- **auto detect**, **version**
- **capture**: capture / trigger capture, shutter half press, full press,
  release (also for bulb exposures of any length), bulb exposure in
  seconds, photo values (EXIF) of the last image
- **sequence**: image sequences (count, pause, Tv or Bulb, Av, ISO),
  run by the server - the page may be closed
- **config**: mode wheel and the common settings
- **preview**: live stream with selectable frame rate, snapshot (mirror down)
- **server**: host name, operating system, CPU and memory of the server's host
- **shutdown**

[gphoto2 + gphoto2-webapi repository](https://github.com/thorsten-l/gphoto2-webapi)

2022-2026, Thorsten Ludewig (t.ludewig@gmail.com)

## screenshots

![auto detect camera](img/autodetect.png)

![capture](img/capture.png)

![preview](img/preview.png)

![version](img/version.png)

