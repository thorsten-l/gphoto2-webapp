// version of this web app (also used as ?v= cache buster in index.html)
const GP2_WEBAPP_VERSION = "1.3.1";

var toastTrigger = document.getElementById('liveToastBtn')
var toastLiveExample = document.getElementById('liveToast')
var toastMessage = document.getElementById('toastMessage')
var lastJpegImagePath = "";


// ---------------------------------------------------------- authentication
//
// A server started with --auth-enabled answers /api calls without valid
// credentials with 401. The login dialog asks for user and password once,
// gets a session token (/api/auth/token, HTTP Basic auth) and keeps it in
// sessionStorage (this tab, until the server restarts). fetch() calls send
// it as "Authorization: Bearer"; <img src> and links can not send headers,
// they get it as ?token= (gp2Url).

let gp2Token = sessionStorage.getItem("gp2Token") || "";

// URL of an API call for <img src> / <a href>
function gp2Url(path) {
  if (!gp2Token) return gphoto2_webapi_url + path;
  return gphoto2_webapi_url + path + (path.indexOf("?") >= 0 ? "&" : "?") + "token=" + encodeURIComponent(gp2Token);
}

// fetch() of an API call; on 401 the login dialog opens
function gp2Fetch(path) {
  const options = gp2Token ? { headers: { "Authorization": "Bearer " + gp2Token } } : {};
  return fetch(gphoto2_webapi_url + path, options).then((resp) => {
    if (resp.status === 401) {
      gp2SetToken("");
      gp2ShowLogin();
      throw new Error("login required");
    }
    return resp;
  });
}

function gp2SetToken(token) {
  gp2Token = token;
  if (token) sessionStorage.setItem("gp2Token", token);
  else sessionStorage.removeItem("gp2Token");
  gp2UpdateAuthStatus();
}

function gp2UpdateAuthStatus() {
  const status = document.getElementById("gp2AuthStatus");
  if (status) status.textContent = gp2Token ? "logged in (session token)" : "not logged in";
  const logout = document.getElementById("gp2LogoutButton");
  if (logout) logout.disabled = !gp2Token;
}

function gp2ShowLogin() {
  document.getElementById("gp2LoginError").textContent = "";
  bootstrap.Modal.getOrCreateInstance(document.getElementById("gp2LoginModal")).show();
}

// base64 of a UTF-8 string (btoa only takes Latin-1)
function gp2Base64(text) {
  let binary = "";
  new TextEncoder().encode(text).forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary);
}

async function gp2Login() {
  const user = document.getElementById("gp2LoginUser").value;
  const password = document.getElementById("gp2LoginPassword").value;
  const error = document.getElementById("gp2LoginError");
  error.textContent = "";
  try {
    const resp = await fetch(gphoto2_webapi_url + "/api/auth/token",
      { headers: { "Authorization": "Basic " + gp2Base64(user + ":" + password) } });
    if (resp.status === 401) {
      error.textContent = "wrong user or password";
      return;
    }
    const data = await resp.json();
    document.getElementById("gp2LoginPassword").value = "";
    gp2SetToken(data.auth_enabled ? data.token : "");
    bootstrap.Modal.getOrCreateInstance(document.getElementById("gp2LoginModal")).hide();
    gp2ShowToast(data.auth_enabled ? "logged in" : "the server needs no login");
  } catch (e) {
    error.textContent = "server not reachable: " + e.message;
  }
}

function gp2Logout() {
  gp2SetToken("");
  gp2ShowToast("logged out");
}

gp2UpdateAuthStatus();

function clearTbody(elementId) {
  const curTbody = document.getElementById(elementId)
  const tbody = document.createElement('tbody');
  tbody.id = elementId;
  curTbody.parentNode.replaceChild(tbody, curTbody)
  return tbody;
}

function setGlobalJpegPath(images, extraValues) {
  var captureFilePath = document.getElementById('captureFilePath')
  var gp2FileGetButton = document.getElementById('gp2FileGetButton');
  var gp2FileDownloadButton = document.getElementById('gp2FileDownloadButton');
  
  let foundJpeg = false;
  images.forEach(element => {
    let path = element.info.path.toUpperCase();
    if (path.endsWith(".JPG")) {
      foundJpeg = true;
      lastJpegImagePath = element.info.path;
      captureFilePath.value = lastJpegImagePath;
      document.getElementById('gp2FileExifButton').disabled = false;
      gp2FileGetButton.classList.remove('disabled');
      gp2FileGetButton.href = gp2Url("/api/file/get" + lastJpegImagePath);
      gp2FileDownloadButton.classList.remove('disabled');
      gp2FileDownloadButton.href = gp2Url("/api/file/download" + lastJpegImagePath);
    }
  })

  if (foundJpeg) {
    gp2ShowPhotoSummary(lastJpegImagePath, extraValues);
    gp2FileExif();
  }
}

// EXIF values shown in the photo summary: [label, exif key]
const GP2_PHOTO_SUMMARY = [
  ["Tv (exposure time)", "exposuretime"],
  ["Av (aperture)", "fnumber"],
  ["ISO", "isospeedratings"],
  ["Exposure program", "exposureprogram"],
  ["Exposure compensation", "exposurebiasvalue"],
  ["Metering mode", "meteringmode"],
  ["White balance", "whitebalance"],
  ["Flash", "flash"],
  ["Focal length", "focallength"],
  ["Exposure mode", "exposuremode"],
  ["Scene type", "scenecapturetype"],
  ["Date / time", "datetimeoriginal"],
  ["Size", null],
  ["Camera", "model"],
];

function gp2AddSummaryValue(container, label, value) {
  const col = document.createElement("div");
  col.className = "col";
  const l = document.createElement("div");
  l.className = "text-muted small";
  l.textContent = label;
  const v = document.createElement("div");
  v.className = "fw-semibold";
  v.textContent = (value === undefined || value === null || value === "") ? "\u2013" : value;
  col.appendChild(l);
  col.appendChild(v);
  container.appendChild(col);
}

// show the most important exposure values of a captured image
// extraValues: optional [label, value] pairs (e.g. measured bulb time)
function gp2ShowPhotoSummary(path, extraValues) {
  const card = document.getElementById("gp2PhotoSummary");
  const container = document.getElementById("gp2PhotoSummaryValues");

  Promise.all([
    gp2Fetch("/api/file/exif" + path).then((resp) => resp.json()),
    gp2Fetch("/api/config/get/main/status/lensname").then((resp) => resp.json())
      .catch(() => ({}))
  ]).then(function ([exif, lens]) {
    container.innerHTML = "";
    if (exif.return_code != 0) {
      card.style.display = "none";
      return;
    }

    (extraValues || []).forEach(([label, value]) => gp2AddSummaryValue(container, label, value));

    GP2_PHOTO_SUMMARY.forEach(([label, key]) => {
      let value = exif[key];
      if (label === "Size" && exif.pixelxdimension) {
        value = exif.pixelxdimension + " \u00d7 " + exif.pixelydimension;
      }
      if (key === "datetimeoriginal" && value && exif.subsectimeoriginal) {
        value += "." + exif.subsectimeoriginal;
      }
      gp2AddSummaryValue(container, label, value);
    });

    if (lens.return_code == 0) {
      gp2AddSummaryValue(container, "Lens (current)", lens.current);
    }

    card.style.display = "block";
  }).catch(function (err) {
    console.log("photo summary: " + err);
  });
}

function gp2AutoDetect() {
  console.log("gp2AutoDetect");
  const tbody = clearTbody("gp2AutoDetectTableBody");
  var counter = 1;

  gp2Fetch("/api/auto-detect").then((resp) => resp.json()).then(function (data) {
    if (data.return_code == 0) {
      data.result.forEach(element => {
        var row = tbody.insertRow();
        row.insertCell(0).textContent = (counter++).toString();
        row.insertCell(1).textContent = element.model;
        row.insertCell(2).textContent = element.port;
      });
    }
    else {
      var toast = new bootstrap.Toast(toastLiveExample);
      toastMessage.innerHTML = "return_code = " + data.return_code;
      toast.show();
    }
  }).catch(function (err) {
    gp2ShowToast("auto detect failed: " + err);
  });
}

function gp2Version() {
  console.log("gp2Version");
  const tbody = clearTbody("gp2VersionTableBody");

  const own = tbody.insertRow();
  own.insertCell(0).textContent = "gphoto2_web_app";
  own.insertCell(1).textContent = GP2_WEBAPP_VERSION;
  own.insertCell(2).textContent = "Bootstrap " + (window.bootstrap ? bootstrap.Tooltip.VERSION : "-");

  gp2Fetch("/api/version").then((resp) => resp.json()).then(function (data) {
    data.result.forEach(element => {
      var row = tbody.insertRow();
      row.insertCell(0).textContent = element.name;
      row.insertCell(1).textContent = element.version;
      row.insertCell(2).textContent = (element.libs === undefined) ? "-" : element.libs;
    });
  }).catch(function (err) {
    gp2ShowToast("version failed: " + err);
  });
}

// bytes -> "15.5 GiB"
function gp2FormatBytes(bytes) {
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let i = 0;
  for (; bytes >= 1024 && i < units.length - 1; i++) bytes /= 1024;
  return bytes.toFixed(i > 0 ? 1 : 0) + " " + units[i];
}

// server page: the host gphoto2-webapi runs on
function gp2ServerInfo() {
  console.log("gp2ServerInfo");
  const tbody = clearTbody("gp2ServerInfoTableBody");

  function add(name, value) {
    const row = tbody.insertRow();
    row.insertCell(0).textContent = name;
    row.insertCell(1).textContent = value || "\u2013";
  }

  function percent(part, total) {
    return total > 0 ? " (" + Math.round(part / total * 100) + " %)" : "";
  }

  gp2Fetch("/api/server/info").then((resp) => {
    if (resp.status === 404) throw new Error("the gphoto2-webapi server is too old for this page");
    return resp.json();
  }).then(function (data) {
    const mem = data.memory;
    add("Hostname", data.hostname);
    add("Operating system", data.os.name);
    add("Kernel", data.os.kernel + " " + data.os.kernel_release);
    add("CPU architecture", data.cpu.architecture);
    add("CPU model", data.cpu.model);
    add("CPU cores", String(data.cpu.cores || ""));
    add("Memory total", gp2FormatBytes(mem.total));
    add("Memory used", gp2FormatBytes(mem.used) + percent(mem.used, mem.total));
    add("Memory available", gp2FormatBytes(mem.available) + percent(mem.available, mem.total));
    add("Swap used", mem.swap_total > 0
      ? gp2FormatBytes(mem.swap_used) + " of " + gp2FormatBytes(mem.swap_total) : "no swap");
  }).catch(function (err) {
    gp2ShowToast("server info failed: " + err.message);
  });
}

function gp2TriggerCapture() {
  console.log("gp2TriggerCapture");
  var button = document.getElementById("gp2TriggerCaptureButton");
  var loading = document.getElementById("gp2TriggerCaptureLoading");
  loading.style = "display: inline-block";
  button.disabled = true;

  function done() {
    button.disabled = false;
    loading.style = "display: none";
  }

  gp2Fetch("/api/trigger-capture").then((resp) => resp.json()).then(function (data) {
    done();
    if (data.return_code == 0) {
      // older servers only return the return_code
      if (data.images) {
        setGlobalJpegPath(data.images);
      }
      var toast = new bootstrap.Toast(toastLiveExample);
      toastMessage.innerHTML = "Trigger capture succeed!";
      toast.show();
    }
    else {
      var toast = new bootstrap.Toast(toastLiveExample);
      toastMessage.innerHTML = "return_code = " + data.return_code;
      toast.show();
    }
  }).catch(function (err) {
    done();
    gp2ShowToast("trigger capture failed: " + err);
  });
}

function gp2Shutdown() {
  console.log("gp2Shutdown");
  gp2Fetch("/api/server/shutdown").then((resp) => resp.json()).then(function (data) {
    if (data.return_code == 0) {
      var toast = new bootstrap.Toast(toastLiveExample);
      toastMessage.innerHTML = "Server shutdown succeed!";
      toast.show();
    }
    else {
      var toast = new bootstrap.Toast(toastLiveExample);
      toastMessage.innerHTML = "return_code = " + data.return_code;
      toast.show();
    }
  }).catch(function (err) {
    gp2ShowToast("server shutdown failed: " + err);
  });
}

function gp2CaptureImage() {
  console.log("gp2CaptureImage");
  var button = document.getElementById("gp2CaptureImageButton");
  var loading = document.getElementById("gp2CaptureImageLoading");
  loading.style = "display: inline-block";
  button.disabled = true;

  function done() {
    button.disabled = false;
    loading.style = "display: none";
  }

  gp2Fetch("/api/capture-image").then((resp) => resp.json()).then(function (data) {
    done();
    if (data.return_code == 0) {
      setGlobalJpegPath(data.images);
      var toast = new bootstrap.Toast(toastLiveExample);
      toastMessage.innerHTML = "capture image succeed!";
      toast.show();
    }
    else {
      var toast = new bootstrap.Toast(toastLiveExample);
      toastMessage.innerHTML = "return_code = " + data.return_code;
      toast.show();
    }
  }).catch(function (err) {
    done();
    gp2ShowToast("capture image failed: " + err);
  });
}

// manual shutter control like the shutter button:
// half press (focus) -> full press (shutter open, e.g. bulb of any length) -> release
let gp2ShutterTimer = null;

// enable the buttons for a shutter state: "released", "half", "full" or "busy"
function gp2SetShutterUi(state) {
  const half = document.getElementById("gp2ShutterHalfPressButton");
  const full = document.getElementById("gp2ShutterFullPressButton");
  const release = document.getElementById("gp2ShutterReleaseButton");
  const text = document.getElementById("gp2ShutterReleaseText");

  half.disabled = (state !== "released" && state !== "half"); // repeat = focus again
  full.disabled = (state !== "released" && state !== "half");
  release.disabled = (state !== "half" && state !== "full");

  clearInterval(gp2ShutterTimer);
  text.innerHTML = "Release Shutter";

  if (state === "full") {
    // count the time the shutter is held down
    let elapsed = 0;
    text.innerHTML = "Release Shutter (0 s)";
    gp2ShutterTimer = setInterval(function () {
      elapsed++;
      text.innerHTML = "Release Shutter (" + elapsed + " s)";
    }, 1000);
  }
}

// mode: "half" or "full"
function gp2ShutterPress(mode) {
  console.log("gp2ShutterPress -- " + mode);
  const previous = document.getElementById("gp2ShutterReleaseButton").disabled ? "released" : "half";
  gp2SetShutterUi("busy");

  gp2Fetch("/api/shutter/" + mode + "-press").then((resp) => resp.json()).then(function (data) {
    if (data.return_code == 0) {
      gp2SetShutterUi(mode);
    }
    else {
      gp2SetShutterUi(previous);
      gp2ShowToast(mode + " press shutter: return_code = " + data.return_code);
    }
  }).catch(function (err) {
    gp2SetShutterUi(previous);
    gp2ShowToast(mode + " press shutter failed: " + err);
  });
}

function gp2ShutterRelease() {
  console.log("gp2ShutterRelease");
  const loading = document.getElementById("gp2ShutterReleaseLoading");
  const text = document.getElementById("gp2ShutterReleaseText");

  gp2SetShutterUi("busy");
  loading.style = "display: inline-block";
  text.innerHTML = "releasing";

  function done() {
    loading.style = "display: none";
    gp2SetShutterUi("released");
  }

  gp2Fetch("/api/shutter/release").then((resp) => resp.json()).then(function (data) {
    done();
    if (data.return_code == 0) {
      if (data.released_from !== "half") {
        const extra = data.held_ms >= 0 ? [["Shutter held (press \u2192 release)", (data.held_ms / 1000).toFixed(2) + " s"]] : [];
        setGlobalJpegPath(data.images, extra);
      }
      gp2ShowToast("release shutter succeed!");
    }
    else {
      gp2ShowToast("release shutter: return_code = " + data.return_code);
    }
  }).catch(function (err) {
    done();
    gp2ShowToast("release shutter failed: " + err);
  });
}

// after a page reload: show the shutter state of the server
function gp2SyncShutterState() {
  gp2Fetch("/api/shutter/state").then((resp) => resp.json()).then(function (data) {
    if (data.return_code == 0 && data.state) {
      gp2SetShutterUi(data.state);
    }
  }).catch(() => {});
}

gp2SyncShutterState();

function gp2CaptureBulb() {
  const seconds = parseInt(document.getElementById("bulbSeconds").value, 10);
  console.log("gp2CaptureBulb -- " + seconds);
  if (!(seconds >= 1 && seconds <= 240)) {
    gp2ShowToast("bulb seconds must be 1..240");
    return;
  }
  const button = document.getElementById("gp2CaptureBulbButton");
  const loading = document.getElementById("gp2CaptureBulbLoading");
  const text = document.getElementById("gp2CaptureBulbText");

  // the exposure starts after focusing, so only show the elapsed time
  let elapsed = 0;
  text.innerHTML = "focusing / exposing " + seconds + " s \u2026 0 s";
  const countdown = setInterval(function () {
    elapsed++;
    text.innerHTML = "focusing / exposing " + seconds + " s \u2026 " + elapsed + " s";
  }, 1000);

  loading.style = "display: inline-block";
  button.disabled = true;

  function done() {
    clearInterval(countdown);
    button.disabled = false;
    loading.style = "display: none";
    text.innerHTML = "long exposure";
  }

  gp2Fetch("/api/capture-bulb?seconds=" + seconds)
    .then((resp) => resp.json()).then(function (data) {
      done();
      if (data.return_code == 0) {
        const measured = [];
        if (data.exposure_ms >= 0) {
          measured.push(["Bulb exposure (measured)", (data.exposure_ms / 1000).toFixed(2) + " s"]);
          measured.push(["Shutter delay (focus)", (data.shutter_open_delay_ms / 1000).toFixed(2) + " s"]);
        }
        setGlobalJpegPath(data.images, measured);
        gp2ShowToast("long exposure (" + seconds + " s) succeed!");
      }
      else {
        gp2ShowToast(data.error_message ? data.error_message : "return_code = " + data.return_code);
      }
    }).catch(function (err) {
      done();
      gp2ShowToast("long exposure failed: " + err);
    });
}

function gp2CaptureImageDownload() {
  console.log("gp2CaptureImageDownload");
  var button = document.getElementById("gp2CaptureImageDownloadButton");
  var loading = document.getElementById("gp2CaptureImageDownloadLoading");
  loading.style = "display: inline-block";
  button.disabled = true;

  function done() {
    button.disabled = false;
    loading.style = "display: none";
  }

  gp2Fetch("/api/capture-image-download").then((resp) => resp.json()).then(function (data) {
    done();
    if (data.return_code == 0) {
      setGlobalJpegPath(data.images);
      var toast = new bootstrap.Toast(toastLiveExample);
      toastMessage.innerHTML = "capture image and download succeed!";
      toast.show();
    }
    else {
      var toast = new bootstrap.Toast(toastLiveExample);
      toastMessage.innerHTML = "return_code = " + data.return_code;
      toast.show();
    }
  }).catch(function (err) {
    done();
    gp2ShowToast("capture image and download failed: " + err);
  });
}

function gp2FileExif() {
  console.log("gp2FileExif");
  const tbody = clearTbody("gp2ExifTableBody");

  gp2Fetch("/api/file/exif" + lastJpegImagePath).then((resp) => resp.json()).then(function (data) {
    Object.entries(data).forEach(
      ([k, v]) => {
        var row = tbody.insertRow();
        row.insertCell(0).textContent = k;
        row.insertCell(1).textContent = v;
      }
    );
  }).catch(function (err) {
    gp2ShowToast("EXIF data failed: " + err);
  });
}

// preview page
//   live:     motion JPEG stream (/api/capture-movie), mirror up (live view)
//   snapshot: freeze the current frame, end the stream and the live view
//             (/api/preview/stop, mirror down); only "live" starts it again
let gp2PreviewState = "live";

function gp2PreviewStatus(text) {
  document.getElementById("gp2PreviewMode").textContent = text;
}

function gp2PreviewStreaming() {
  const src = document.getElementById("previewImage").getAttribute("src") || "";
  return src.indexOf("/api/capture-movie") >= 0;
}

// called when the preview page is opened: resume the last mode
function gp2OpenPreviewPage() {
  if (gp2PreviewState === "live" && !gp2PreviewStreaming()) {
    gp2PreviewLive();
  }
}

function gp2PreviewLive() {
  console.log("gp2PreviewLive");
  gp2PreviewState = "live";
  const img = document.getElementById("previewImage");
  img.crossOrigin = "anonymous"; // allows copying a frame for the snapshot
  // unique URL: the browser must open a new stream
  const fps = document.getElementById("gp2PreviewFps").value;
  img.src = gp2Url("/api/capture-movie?fps=" + fps + "&t=" + Date.now());
  gp2PreviewStatus("live stream" + (fps > 0 ? " · max " + fps + " fps" : ""));
}

function gp2PreviewFpsChanged() {
  localStorage.setItem("gp2PreviewFps", document.getElementById("gp2PreviewFps").value);
  if (gp2PreviewStreaming()) gp2PreviewLive(); // new stream with the new rate
}
document.getElementById("gp2PreviewFps").value = localStorage.getItem("gp2PreviewFps") || "10";

// end the stream(s) and the live view on the server (mirror down)
function gp2PreviewStopServer() {
  return gp2Fetch("/api/preview/stop").then((resp) => resp.json());
}

async function gp2PreviewSnapshot() {
  console.log("gp2PreviewSnapshot");
  gp2PreviewState = "snapshot";
  const img = document.getElementById("previewImage");

  if (gp2PreviewStreaming() && img.complete && img.naturalWidth > 0) {
    // freeze the frame that is shown right now
    try {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext("2d").drawImage(img, 0, 0);
      img.src = canvas.toDataURL("image/jpeg", 0.92); // also closes the stream connection
    } catch (e) {
      console.log("could not copy the frame: " + e);
      img.removeAttribute("src");
    }
  } else {
    // no stream running: take one live view image
    await new Promise((resolve) => {
      img.onload = img.onerror = () => { img.onload = img.onerror = null; resolve(); };
      img.src = gp2Url("/api/show-preview?t=" + Date.now());
    });
  }

  try {
    const data = await gp2PreviewStopServer();
    gp2PreviewStatus("snapshot " + new Date().toLocaleTimeString() +
      (data.return_code == 0 ? " · mirror down" : " · could not end live view (return_code " + data.return_code + ")"));
  } catch (e) {
    gp2PreviewStatus("snapshot · could not end live view: " + e);
  }
}

// leaving the preview page: end the stream and put the mirror down
function gp2StopPreview() {
  if (gp2PreviewStreaming()) {
    console.log("gp2StopPreview");
    document.getElementById("previewImage").removeAttribute("src"); // closes the stream connection
    gp2PreviewStatus("");
    gp2PreviewStopServer().catch(() => {});
  }
}

document.querySelectorAll('#v-pills-tab button[data-bs-toggle="pill"]').forEach((tab) => {
  tab.addEventListener("shown.bs.tab", function (event) {
    if (event.target.id !== "v-pills-preview-tab") gp2StopPreview();
  });
});


// position of the mode dial (read-only, set on the camera body)
const GP2_CONFIG_MODE_WHEEL = "/main/capturesettings/autoexposuremode";

// settings shown on the config page, in this order
const GP2_CONFIG_SETTINGS = [
  { path: "/main/capturesettings/aperture",             name: "Av" },
  { path: "/main/capturesettings/shutterspeed",         name: "Tv" },
  { path: "/main/imgsettings/iso",                      name: "ISO" },
  { path: "/main/capturesettings/exposurecompensation", name: "Exposure Compensation" },
  { path: "/main/imgsettings/whitebalance",             name: "White Balance" },
  { path: "/main/capturesettings/meteringmode",         name: "Metering Mode" },
  { path: "/main/capturesettings/focusmode",            name: "Focus Mode" },
  { path: "/main/capturesettings/drivemode",            name: "Drive Mode" },
  { path: "/main/capturesettings/picturestyle",         name: "Picture Style" },
  { path: "/main/imgsettings/imageformat",              name: "Image Format" },
  { path: "/main/settings/capturetarget",               name: "Capture Target" },
];

function gp2ShowToast(message) {
  var toast = new bootstrap.Toast(toastLiveExample);
  toastMessage.textContent = message;
  toast.show();
}

// set a MENU/RADIO config value by its choice index
function gp2SetConfigIndex(configPath, index, successMessage) {
  gp2Fetch("/api/config/set-index" + configPath + "?i=" + index)
    .then((resp) => resp.json()).then(function (data) {
      if (data.return_code == 0) {
        gp2ShowToast(successMessage);
      }
      else {
        gp2ShowToast("return_code = " + data.return_code);
      }
    }).catch(function (err) {
      gp2ShowToast("could not set " + configPath + ": " + err);
    });
}

// several config values in one request (/api/config/get-multi);
// returns a promise with an object path -> config data
function gp2LoadConfigValues(paths) {
  return gp2Fetch("/api/config/get-multi?paths=" + encodeURIComponent(paths.join(",")))
    .then((resp) => resp.json()).then(function (data) {
      const values = {};
      (data.results || []).forEach((r) => { values[r.path] = r; });
      return values;
    });
}

// fill a <select> with the choices of a MENU/RADIO config value
// (data of config/get or one result of config/get-multi).
// Settings the current mode does not allow to change (only one choice,
// e.g. Av in P mode) are disabled. Returns the data.
function gp2FillConfigSelect(data, selectId, labelId) {
  data = data || { return_code: -1 };
  const select = document.getElementById(selectId);
  select.innerHTML = "";

  if (data.return_code != 0 || !data.choice) {
    select.disabled = true;
    return data;
  }

  document.getElementById(labelId).textContent = data.label;

  data.choice.forEach((c) => {
    const option = document.createElement("option");
    option.text = c.value;
    option.value = c.index;
    option.selected = (c.value === data.current);
    select.add(option);
  });

  select.disabled = data.readonly || data.choice.length < 2;
  return data;
}

function gp2ShowModeWheel(data, valueId, labelId) {
  const value = document.getElementById(valueId);
  if (data && data.return_code == 0) {
    if (labelId) document.getElementById(labelId).textContent = "Camera Mode Wheel (" + data.label + ")";
    value.textContent = data.current;
  } else {
    value.textContent = "\u2013";
  }
}

function gp2PrepareConfigPage() {
  console.log("gp2PrepareConfigPage");
  document.getElementById("gp2ModeWheel").innerHTML = "&ndash;";

  const form = document.getElementById("gp2ConfigSettings");
  form.innerHTML = "";

  GP2_CONFIG_SETTINGS.forEach((setting, i) => {
    const selectId = "gp2ConfigSelect" + i;
    const labelId = "gp2ConfigLabel" + i;

    const col = document.createElement("div");
    col.className = "col-md-6";

    const label = document.createElement("label");
    label.className = "form-label";
    label.htmlFor = selectId;
    label.innerHTML = "<strong>" + setting.name + "</strong> &middot; <span id='" + labelId + "'></span>";

    const select = document.createElement("select");
    select.id = selectId;
    select.className = "form-select";
    select.disabled = true;
    select.onchange = function () {
      gp2SetConfigIndex(setting.path, this.value, "Set " + setting.name + " succeed!");
    };

    col.appendChild(label);
    col.appendChild(select);
    form.appendChild(col);
  });

  gp2PrepareOwnerFields();

  // mode wheel, all settings, date/time and owner fields in one request
  gp2LoadConfigValues([GP2_CONFIG_MODE_WHEEL]
      .concat(GP2_CONFIG_SETTINGS.map((x) => x.path))
      .concat([GP2_CONFIG_DATETIME, GP2_CONFIG_DATETIME_UTC])
      .concat(GP2_OWNER_SETTINGS.map((x) => x.path))
      .concat([GP2_CONFIG_MODEL, GP2_CONFIG_DEVICEVERSION]))
    .then(function (values) {
      gp2ShowModeWheel(values[GP2_CONFIG_MODE_WHEEL], "gp2ModeWheel", "labelModeWheel");
      GP2_CONFIG_SETTINGS.forEach((setting, i) => {
        gp2FillConfigSelect(values[setting.path], "gp2ConfigSelect" + i, "gp2ConfigLabel" + i);
      });
      gp2FillOwnerFields(values);
      gp2ShowCameraInfo(values);
      return gp2LoadCameraTime(values);
    })
    .catch((err) => console.log("config: " + err.message));
}


// ------------------------------------------------- config: date and time
//
// The camera clock (DATE widget, seconds since 1970 as the server reads it)
// is compared with the clock of this computer (the browser); the button
// sets the camera to the browser's time (config/set ...?v=<seconds>).
// Canon EOS cameras report their clock only when they are connected or the
// time is set; libgphoto2 returns that value until then. /api/camera/status
// tells when it was read (clock_read_at, server time), so the camera's
// current time is estimated as value + (server_time - clock_read_at).
// Newer EOS cameras also report their UTC clock (datetimeutc): then the
// camera's time zone (incl. daylight saving time) is compared with the
// browser's, and the button sets the UTC clock.

const GP2_CONFIG_DATETIME = "/main/settings/datetime";        // camera local time
const GP2_CONFIG_DATETIME_UTC = "/main/settings/datetimeutc"; // camera UTC (newer EOS)
let gp2CameraClock = null; // see gp2ShowCameraTime
let gp2TimeTimer = null;

function gp2FormatDuration(seconds) {
  const s = Math.abs(Math.round(seconds));
  if (s < 5) return "in sync"; // the camera clock has whole seconds, the estimate +-1 s
  const units = [[365 * 86400, "y"], [86400, "d"], [3600, "h"], [60, "min"], [1, "s"]];
  let rest = s;
  const parts = [];
  units.forEach(([size, name]) => {
    if (parts.length < 3 && rest >= size) {
      parts.push(Math.floor(rest / size) + " " + name);
      rest %= size;
    }
  });
  return parts.join(" ") + (seconds < 0 ? " behind" : " ahead");
}

// seconds east of UTC -> "UTC+1", "UTC+5:30"
function gp2FormatUtcOffset(seconds) {
  const m = Math.round(seconds / 60);
  const h = Math.floor(Math.abs(m) / 60), min = Math.abs(m) % 60;
  return "UTC" + (m < 0 ? "-" : "+") + h + (min ? ":" + String(min).padStart(2, "0") : "");
}

function gp2UpdateTimeDisplay() {
  const now = Date.now() / 1000;
  document.getElementById("gp2ComputerTime").textContent =
    new Date(now * 1000).toLocaleString() + " (" + gp2FormatUtcOffset(-new Date().getTimezoneOffset() * 60) + ")";
  const c = gp2CameraClock;
  if (!c) return;
  const elapsed = now - c.loadedAt;
  // the time on the camera display: its local time as a "UTC" date
  document.getElementById("gp2CameraTime").textContent =
    new Date((c.localWall + elapsed) * 1000).toLocaleString(undefined, { timeZone: "UTC" }) +
    (c.cameraUtcOffset !== null ? " (" + gp2FormatUtcOffset(c.cameraUtcOffset) + ")" : "");
  const offset = c.utc + elapsed - now;
  const diff = document.getElementById("gp2TimeDiff");
  diff.textContent = gp2FormatDuration(offset);
  diff.className = Math.abs(offset) >= 60 ? "text-danger fw-bold" : "";
}

// values: config/get-multi results (datetime, datetimeutc),
// status: /api/camera/status (server_time, server_utc_offset, clock_read_at)
function gp2ShowCameraTime(values, status) {
  const local = values[GP2_CONFIG_DATETIME];
  const utc = values[GP2_CONFIG_DATETIME_UTC];
  const button = document.getElementById("gp2SyncTimeButton");
  const zone = document.getElementById("gp2TimeZone");
  if (gp2TimeTimer) clearInterval(gp2TimeTimer);
  gp2CameraClock = null;
  zone.innerHTML = "&ndash;";
  zone.className = "";

  const hasLocal = !!(local && local.return_code == 0 && local.type === "DATE");
  const hasUtc = !!(utc && utc.return_code == 0 && utc.type === "DATE");
  if (hasLocal || hasUtc) {
    status = status || {};
    const browserOffset = -new Date().getTimezoneOffset() * 60;
    // time passed since the camera reported its clock (older servers: 0)
    const age = status.clock_read_at > 0 ? status.server_time - status.clock_read_at : 0;
    // libgphoto2 converts the camera's local time with the server's time zone
    const serverOffset = typeof status.server_utc_offset === "number" ? status.server_utc_offset : browserOffset;
    let cameraUtcOffset = null;
    if (hasLocal && hasUtc) {
      // camera local wall time - camera UTC, rounded to 15 minutes
      cameraUtcOffset = Math.round((local.current + serverOffset - utc.current) / 900) * 900;
    }
    gp2CameraClock = {
      loadedAt: Date.now() / 1000,
      // absolute camera time (UTC epoch) when loaded
      utc: (hasUtc ? utc.current : local.current) + age,
      // camera display time when loaded, as seconds of a UTC date
      localWall: (hasLocal ? local.current + serverOffset : utc.current + browserOffset) + age,
      cameraUtcOffset: cameraUtcOffset,
      syncPath: hasUtc ? GP2_CONFIG_DATETIME_UTC : GP2_CONFIG_DATETIME,
    };
    if (cameraUtcOffset === null) {
      zone.textContent = "not reported by the camera";
    } else if (cameraUtcOffset === browserOffset) {
      zone.textContent = "camera " + gp2FormatUtcOffset(cameraUtcOffset) + " = this computer";
    } else {
      zone.className = "text-danger fw-bold";
      zone.textContent = "camera " + gp2FormatUtcOffset(cameraUtcOffset) + ", this computer " +
        gp2FormatUtcOffset(browserOffset) +
        " – check time zone and daylight saving time in the camera menu";
    }
    button.disabled = !!(hasUtc ? utc.readonly : local.readonly);
  } else {
    document.getElementById("gp2CameraTime").textContent = "not available";
    document.getElementById("gp2TimeDiff").innerHTML = "&ndash;";
    button.disabled = true;
  }
  gp2UpdateTimeDisplay();
  gp2TimeTimer = setInterval(gp2UpdateTimeDisplay, 1000);
}

// read datetime, datetimeutc and /api/camera/status (or use the given
// config values), then show them
function gp2LoadCameraTime(values) {
  const config = values ? Promise.resolve(values)
    : gp2LoadConfigValues([GP2_CONFIG_DATETIME, GP2_CONFIG_DATETIME_UTC]);
  return config.then((v) => gp2Fetch("/api/camera/status").then((resp) => resp.json())
    .catch(() => ({}))
    .then(function (status) {
      gp2ShowCameraTime(v, status);
      gp2SetWriteBlocked(status.write_blocked || []);
    }));
}

// reconnect the camera (/api/camera/reconnect): it reports its clock and
// time zone afresh; a change in the camera menu is seen only this way
function gp2ReconnectCamera() {
  return gp2Fetch("/api/camera/reconnect").then((resp) => resp.json())
    .then(function (data) {
      if (data.return_code != 0) throw new Error("reconnect: return_code = " + data.return_code);
      return data;
    });
}

function gp2RereadCameraTime() {
  const button = document.getElementById("gp2RereadTimeButton");
  button.disabled = true;
  gp2ReconnectCamera()
    .then(() => gp2LoadCameraTime())
    .then(() => gp2ShowToast("camera clock read again"))
    .catch((err) => gp2ShowToast("re-read failed: " + err.message))
    .finally(() => { button.disabled = false; });
}

// set the camera clock to this computer's time: the UTC clock if the
// camera has one (its display then follows its own time zone), else the
// local clock (converted with the server's time zone)
function gp2SyncCameraTime() {
  const button = document.getElementById("gp2SyncTimeButton");
  const path = gp2CameraClock ? gp2CameraClock.syncPath : GP2_CONFIG_DATETIME;
  button.disabled = true;
  const seconds = Math.round(Date.now() / 1000);
  gp2Fetch("/api/config/set" + path + "?v=" + seconds)
    .then((resp) => resp.json())
    .then(function (data) {
      if (data.return_code != 0) throw new Error("return_code = " + data.return_code);
      gp2ShowToast("camera time set to " + new Date(seconds * 1000).toLocaleString());
      // libgphoto2 updates only the value that was set: read both afresh
      return gp2ReconnectCamera().then(() => gp2LoadCameraTime());
    })
    .catch(function (err) {
      button.disabled = false;
      gp2ShowToast("set camera time failed: " + err.message);
    });
}


// ------------------------------------------------- config: camera info

const GP2_CONFIG_MODEL = "/main/status/cameramodel";
const GP2_CONFIG_DEVICEVERSION = "/main/status/deviceversion";

// model and installed firmware; Canon reports the firmware as
// "<n>-<version>" (e.g. "3-1.0.2" = firmware 1.0.2)
function gp2ShowCameraInfo(values) {
  const model = values[GP2_CONFIG_MODEL];
  const version = values[GP2_CONFIG_DEVICEVERSION];
  document.getElementById("gp2CameraModel").textContent =
    model && model.return_code == 0 ? model.current : "\u2013";
  const firmware = document.getElementById("gp2CameraFirmware");
  if (version && version.return_code == 0 && version.current) {
    const m = /^\d+-(\d+(\.\d+)+)$/.exec(version.current);
    firmware.textContent = m ? m[1] + " (reported as \u201c" + version.current + "\u201d)" : version.current;
  } else {
    firmware.textContent = "not reported by the camera";
  }
}


// --------------------------------------------- config: owner / copyright
//
// Text settings of the camera written into the EXIF data of new photos.
// Settings the camera does not have stay disabled.

const GP2_OWNER_SETTINGS = [
  { path: "/main/settings/ownername", name: "Owner",     maxLength: 31 },
  { path: "/main/settings/artist",    name: "Author",    maxLength: 63 },
  { path: "/main/settings/copyright", name: "Copyright", maxLength: 63 },
];
let gp2OwnerValues = {}; // path -> value read from the camera
// widget names the server refuses to write on this camera model, because
// writing them hangs the camera (/api/camera/status write_blocked)
let gp2WriteBlocked = [];

function gp2SetWriteBlocked(list) {
  gp2WriteBlocked = list;
  gp2ApplyWriteBlocked();
}

function gp2ApplyWriteBlocked() {
  let any = false;
  GP2_OWNER_SETTINGS.forEach((setting, i) => {
    const input = document.getElementById("gp2OwnerInput" + i);
    if (!input) return;
    const widget = setting.path.substring(setting.path.lastIndexOf("/") + 1);
    if (gp2WriteBlocked.indexOf(widget) >= 0) {
      input.disabled = true;
      input.title = "writing this setting hangs this camera model";
      const label = document.getElementById("gp2OwnerLabel" + i);
      const note = " (read-only: writing hangs this camera)";
      if (!label.textContent.endsWith(note)) label.textContent += note;
    }
    any = any || !input.disabled;
  });
  document.getElementById("gp2OwnerSaveButton").disabled = !any;
}

function gp2PrepareOwnerFields() {
  const fields = document.getElementById("gp2OwnerFields");
  fields.innerHTML = "";
  GP2_OWNER_SETTINGS.forEach((setting, i) => {
    const div = document.createElement("div");
    div.className = "mb-2";
    const label = document.createElement("label");
    label.className = "form-label";
    label.htmlFor = "gp2OwnerInput" + i;
    label.innerHTML = "<strong>" + setting.name + "</strong> &middot; <span id='gp2OwnerLabel" + i + "'></span>";
    const input = document.createElement("input");
    input.type = "text";
    input.className = "form-control";
    input.id = "gp2OwnerInput" + i;
    input.maxLength = setting.maxLength;
    input.disabled = true;
    div.appendChild(label);
    div.appendChild(input);
    fields.appendChild(div);
  });
  document.getElementById("gp2OwnerSaveButton").disabled = true;
}

function gp2FillOwnerFields(values) {
  let any = false;
  gp2OwnerValues = {};
  GP2_OWNER_SETTINGS.forEach((setting, i) => {
    const data = values[setting.path];
    const input = document.getElementById("gp2OwnerInput" + i);
    if (data && data.return_code == 0 && data.type === "TEXT") {
      document.getElementById("gp2OwnerLabel" + i).textContent = data.label;
      input.value = data.current;
      input.disabled = !!data.readonly;
      gp2OwnerValues[setting.path] = data.current;
      any = any || !data.readonly;
    } else {
      input.value = "";
      input.placeholder = "not available on this camera";
      input.disabled = true;
    }
  });
  document.getElementById("gp2OwnerSaveButton").disabled = !any;
  gp2ApplyWriteBlocked();
}

// write the changed fields one after the other
function gp2SaveOwnerSettings() {
  const button = document.getElementById("gp2OwnerSaveButton");
  const changed = [];
  GP2_OWNER_SETTINGS.forEach((setting, i) => {
    const input = document.getElementById("gp2OwnerInput" + i);
    if (!input.disabled && input.value !== gp2OwnerValues[setting.path])
      changed.push({ setting: setting, value: input.value });
  });
  if (changed.length == 0) {
    gp2ShowToast("nothing changed");
    return;
  }
  // plain ASCII only; " and \ are refused as well: writing such a value hung
  // a Canon EOS R100 until its battery was removed
  if (changed.some((x) => /[^\x20-\x7e]|["\\]/.test(x.value))) {
    gp2ShowToast("please use plain ASCII characters only (no umlauts, no \" or \\)");
    return;
  }

  button.disabled = true;
  changed.reduce((chain, x) => chain.then(function () {
    return gp2Fetch("/api/config/set" + x.setting.path + "?v=" + encodeURIComponent(x.value))
      .then((resp) => resp.json())
      .then(function (data) {
        if (data.return_code != 0) throw new Error(x.setting.name + ": return_code = " + data.return_code);
      });
  }), Promise.resolve())
    .then(function () {
      gp2ShowToast("saved: " + changed.map((x) => x.setting.name).join(", "));
      return gp2LoadConfigValues(GP2_OWNER_SETTINGS.map((x) => x.path));
    })
    .then(gp2FillOwnerFields)
    .catch(function (err) {
      button.disabled = false;
      gp2ShowToast("save failed: " + err.message);
    });
}
// ---------------------------------------------------------------- sequence
//
// Image sequence: the page applies Tv (or Bulb), Av and ISO once, then the
// server takes <count> images with <pause> seconds in between
// (/api/sequence/start) - it keeps running if this page is closed.
// The page polls /api/sequence/status; abort (/api/sequence/stop) stops at
// once during a pause, during an exposure after the image.

const GP2_SEQ_TV = "/main/capturesettings/shutterspeed";
const GP2_SEQ_AV = "/main/capturesettings/aperture";
const GP2_SEQ_ISO = "/main/imgsettings/iso";
const GP2_SEQ_POLL_MS = 1000;

let gp2Seq = { running: false, bulbIndex: -1, timer: null, rows: 0, startedAt: 0, tvText: "" };

// Tv values are numbers ("30", "0.3", "1/4000"); the only other entry
// (besides "auto") is Bulb, whose label is localized (e.g. "Langzeitbelichtung")
function gp2SeqIsBulbChoice(value) {
  return !/^(\d+(\.\d+)?|1\/\d+)$/.test(value) && !/auto/i.test(value);
}

function gp2PrepareSequencePage() {
  console.log("gp2PrepareSequencePage");
  if (gp2Seq.running) return; // keep the values of the running sequence

  gp2LoadConfigValues([GP2_CONFIG_MODE_WHEEL, GP2_SEQ_TV, GP2_SEQ_AV, GP2_SEQ_ISO])
    .then(function (values) {
      gp2ShowModeWheel(values[GP2_CONFIG_MODE_WHEEL], "gp2SeqModeWheel", null);

      const data = gp2FillConfigSelect(values[GP2_SEQ_TV], "gp2SeqTv", "gp2SeqTvLabel");
      // Bulb is chosen with the radio button, not in the Tv list
      gp2Seq.bulbIndex = -1;
      const select = document.getElementById("gp2SeqTv");
      let currentIsBulb = false;
      (data.choice || []).forEach((c) => {
        if (gp2SeqIsBulbChoice(c.value)) {
          gp2Seq.bulbIndex = c.index;
          currentIsBulb = (c.value === data.current);
          const option = select.querySelector("option[value='" + c.index + "']");
          if (option) option.remove();
        }
      });
      if (currentIsBulb) {
        document.getElementById("gp2SeqExposureBulb").checked = true;
      }
      select.disabled = data.readonly || select.options.length < 2;
      gp2SeqUpdateExposureUi();

      gp2FillConfigSelect(values[GP2_SEQ_AV], "gp2SeqAv", "gp2SeqAvLabel");
      gp2FillConfigSelect(values[GP2_SEQ_ISO], "gp2SeqIso", "gp2SeqIsoLabel");
    })
    .then(() => gp2SeqPoll(true)) // a sequence started before (e.g. other browser)?
    .catch((err) => console.log("sequence: " + err.message));
}

function gp2SeqIsBulb() {
  return document.getElementById("gp2SeqExposureBulb").checked;
}

function gp2SeqIsBurst() {
  return document.getElementById("gp2SeqBurst").checked;
}

function gp2SeqUpdateExposureUi() {
  const burst = gp2SeqIsBurst();
  if (burst && gp2SeqIsBulb()) {
    document.getElementById("gp2SeqExposureTv").checked = true; // no bulb in a burst
  }
  if (!gp2Seq.running) {
    document.getElementById("gp2SeqExposureBulb").disabled = burst;
    document.getElementById("gp2SeqDownload").disabled = !burst;
  }
  document.getElementById("gp2SeqPauseLabel").textContent = burst ? "Interval (start to start)" : "Pause between images";
  document.getElementById("gp2SeqBurstHelp").style.display = burst ? "block" : "none";
  document.getElementById("gp2SeqTvCol").style.display = gp2SeqIsBulb() ? "none" : "block";
  document.getElementById("gp2SeqBulbCol").style.display = gp2SeqIsBulb() ? "block" : "none";
}

// burst: the files of all images (not assigned to the images)
function gp2SeqShowFiles(s) {
  const box = document.getElementById("gp2SeqFiles");
  box.innerHTML = "";
  if (!s.burst) return;

  const head = document.createElement("div");
  head.className = "mb-1";
  head.textContent = "Files: " + s.file_count +
    (s.download ? " · downloaded to the server: " + s.files.filter((f) => f.downloaded).length +
      (s.pending_downloads > 0 ? " · waiting for download: " + s.pending_downloads : "") +
      (s.local_folder ? " · folder " + s.local_folder : "") : "") +
    (s.dropped > 0 ? " · dropped: " + s.dropped : "");
  box.appendChild(head);

  const list = document.createElement("div");
  list.className = "small";
  s.files.forEach((f, i) => {
    if (i > 0) list.appendChild(document.createTextNode(", "));
    const name = f.path.substring(f.path.lastIndexOf("/") + 1);
    let node;
    // images captured to the camera's RAM ("/capt0000.jpg") are gone after
    // the download - only files on a memory card can be shown
    if (f.path.toUpperCase().endsWith(".JPG") && f.path.startsWith("/store_")) {
      node = document.createElement("a");
      node.href = gp2Url("/api/file/get" + f.path);
      node.target = "_blank";
    } else {
      node = document.createElement("span");
    }
    node.textContent = name + (f.local_file && f.local_file !== name ? " (" + f.local_file + ")" : "") +
      (f.return_code != 0 ? " [return_code " + f.return_code + "]" : "");
    list.appendChild(node);
  });
  box.appendChild(list);
}

function gp2SeqSetRunningUi(running) {
  if (running === gp2Seq.running) return;
  gp2Seq.running = running;
  document.querySelectorAll("#gp2SeqForm input, #gp2SeqForm select").forEach((e) => {
    if (running) {
      e.dataset.wasDisabled = e.disabled ? "1" : "";
      e.disabled = true;
    } else {
      e.disabled = e.dataset.wasDisabled === "1";
    }
  });
  document.getElementById("gp2SeqStartButton").disabled = running;
  document.getElementById("gp2SeqReloadButton").disabled = running;
  document.getElementById("gp2SeqAbortButton").disabled = !running;
}

function gp2SeqStatus(html) {
  document.getElementById("gp2SeqStatus").innerHTML = html;
}

function gp2SeqProgress(done, count) {
  const bar = document.getElementById("gp2SeqProgress");
  bar.style.width = (count > 0 ? Math.round(100 * done / count) : 0) + "%";
  bar.innerHTML = done + " / " + count;
}

// one row of the image table; files = paths on the camera
function gp2SeqLogRow(nr, started, files, exposure, result) {
  const row = document.getElementById("gp2SeqLog").insertRow();
  row.insertCell(0).textContent = nr;
  row.insertCell(1).textContent = started.toLocaleTimeString();
  const cell = row.insertCell(2);
  (files || []).forEach((path, i) => {
    const name = path.substring(path.lastIndexOf("/") + 1);
    if (i > 0) cell.appendChild(document.createTextNode(", "));
    if (path.toUpperCase().endsWith(".JPG")) {
      const a = document.createElement("a");
      a.href = gp2Url("/api/file/get" + path);
      a.target = "_blank";
      a.textContent = name;
      cell.appendChild(a);
    } else {
      cell.appendChild(document.createTextNode(name));
    }
  });
  row.insertCell(3).textContent = exposure;
  row.insertCell(4).textContent = result;
}

async function gp2SeqGetJson(url) {
  const resp = await gp2Fetch(url);
  return resp.json();
}

async function gp2SeqSetIndex(path, index, name) {
  const data = await gp2SeqGetJson("/api/config/set-index" + path + "?i=" + index);
  if (data.return_code != 0) {
    throw new Error("could not set " + name + " (return_code " + data.return_code + ")");
  }
}

function gp2SeqAbort() {
  console.log("gp2SeqAbort");
  document.getElementById("gp2SeqAbortButton").disabled = true;
  gp2SeqStatus(document.getElementById("gp2SeqStatus").innerHTML + " &middot; <strong>aborting&hellip;</strong>");
  gp2SeqGetJson("/api/sequence/stop").then((s) => gp2SeqShow(s)).catch((e) => gp2ShowToast("abort failed: " + e.message));
}

// show a /api/sequence/status answer
function gp2SeqShow(s) {
  if (s.count === 0) return; // no sequence since the server started

  if (gp2Seq.startedAt === 0 || gp2Seq.rows > s.shots.length) {
    // first status of this sequence (or of a new one)
    gp2Seq.startedAt = Date.now() - s.elapsed_ms;
    gp2Seq.rows = 0;
    document.getElementById("gp2SeqLog").innerHTML = "";
  }
  for (; gp2Seq.rows < s.shots.length; gp2Seq.rows++) {
    const shot = s.shots[gp2Seq.rows];
    const tv = document.getElementById("gp2SeqTv");
    const exposure = shot.exposure_ms >= 0 ? (shot.exposure_ms / 1000).toFixed(2) + " s (bulb)"
      : (gp2Seq.tvText || (tv.selectedOptions[0] ? tv.selectedOptions[0].text : ""));
    gp2SeqLogRow(shot.index, new Date(gp2Seq.startedAt + shot.started_ms), shot.files, exposure,
      shot.return_code == 0 ? "ok" : "return_code " + shot.return_code);
  }
  gp2SeqProgress(s.done, s.count);
  gp2SeqSetRunningUi(s.running);
  gp2SeqShowFiles(s);

  if (s.running) {
    const nr = Math.min(s.done + 1, s.count);
    if (s.phase === "collect") {
      gp2SeqStatus("collecting the files" + (s.pending_downloads > 0 ? " &middot; " + s.pending_downloads + " to download" : "") +
        "&hellip;" + (s.stop_requested ? " &middot; <strong>aborting&hellip;</strong>" : ""));
    } else if (s.burst) {
      gp2SeqStatus("burst &middot; image " + nr + " / " + s.count + " &middot; " + s.file_count + " files" +
        (s.stop_requested ? " &middot; <strong>aborting&hellip;</strong>" : ""));
    } else if (s.phase === "wait" && s.next_image_in_ms > 0) {
      gp2SeqStatus("pause &middot; image " + nr + " / " + s.count + " in " + Math.ceil(s.next_image_in_ms / 1000) + " s" +
        (s.stop_requested ? " &middot; <strong>aborting&hellip;</strong>" : ""));
    } else {
      gp2SeqStatus("image " + nr + " / " + s.count + " &middot; " +
        (s.bulb_seconds > 0 ? "focusing / exposing " + s.bulb_seconds + " s" : "capturing") + "&hellip;" +
        (s.stop_requested ? " &middot; <strong>aborting&hellip;</strong>" : ""));
    }
  }
}

// poll the status until the sequence ends; first: called when the page opens
async function gp2SeqPoll(first) {
  clearTimeout(gp2Seq.timer);
  let s;
  try {
    s = await gp2SeqGetJson("/api/sequence/status");
  } catch (e) {
    gp2Seq.timer = setTimeout(gp2SeqPoll, GP2_SEQ_POLL_MS * 3);
    return;
  }
  if (first && !s.running) {
    // show the result of the last sequence only if this page started it
    if (gp2Seq.startedAt !== 0) gp2SeqShow(s);
    return;
  }
  gp2SeqShow(s);

  if (s.running) {
    gp2Seq.timer = setTimeout(gp2SeqPoll, GP2_SEQ_POLL_MS);
    return;
  }

  const message = s.end === "done" ? "finished: " + s.done + " images" + (s.burst ? ", " + s.file_count + " files" : "")
    : s.end === "aborted" ? "aborted after " + s.done + " / " + s.count + " images"
    : "stopped after " + s.done + " / " + s.count + " images (return_code " + s.return_code + ")";
  gp2SeqStatus(message);
  gp2ShowToast("sequence " + message);

  // show the last image on the capture page
  const cardFiles = s.burst ? s.files.filter((f) => f.path.startsWith("/store_")) : [];
  if (cardFiles.length > 0) {
    setGlobalJpegPath(cardFiles.slice(-2).map((f) => ({ info: { path: f.path } })));
  }
  for (let i = s.shots.length - 1; i >= 0 && !s.burst; i--) {
    if ((s.shots[i].files || []).length > 0) {
      setGlobalJpegPath(s.shots[i].files.map((path) => ({ info: { path: path } })));
      break;
    }
  }
}

async function gp2SeqStart() {
  const bulb = gp2SeqIsBulb();
  const count = parseInt(document.getElementById("gp2SeqCount").value, 10);
  const pause = parseFloat(document.getElementById("gp2SeqPause").value);
  const bulbSeconds = parseInt(document.getElementById("gp2SeqBulbSeconds").value, 10);
  const burst = gp2SeqIsBurst();
  const download = document.getElementById("gp2SeqDownload").checked;
  const tv = document.getElementById("gp2SeqTv");
  const av = document.getElementById("gp2SeqAv");
  const iso = document.getElementById("gp2SeqIso");

  if (!(count >= 1 && count <= 9999)) { gp2ShowToast("number of images must be 1..9999"); return; }
  if (!(pause >= 0)) { gp2ShowToast("pause must be 0 or more seconds"); return; }
  if (bulb && !(bulbSeconds >= 1 && bulbSeconds <= 240)) { gp2ShowToast("bulb seconds must be 1..240"); return; }
  if (bulb && gp2Seq.bulbIndex < 0) { gp2ShowToast("Bulb is not available - set the mode wheel to M"); return; }

  console.log("gp2SeqStart", { bulb, count, pause, bulbSeconds, burst, download });
  gp2SeqSetRunningUi(true);
  gp2Seq.startedAt = 0;
  gp2Seq.rows = 0;
  gp2Seq.tvText = bulb ? "" : (tv.selectedOptions[0] ? tv.selectedOptions[0].text : "");
  document.getElementById("gp2SeqLog").innerHTML = "";
  document.getElementById("gp2SeqFiles").innerHTML = "";
  gp2SeqProgress(0, count);

  try {
    // apply the exposure values once
    gp2SeqStatus("applying settings&hellip;");
    if (bulb) {
      await gp2SeqSetIndex(GP2_SEQ_TV, gp2Seq.bulbIndex, "Bulb");
    } else if (tv.dataset.wasDisabled !== "1" && tv.value !== "") {
      await gp2SeqSetIndex(GP2_SEQ_TV, tv.value, "Tv");
    }
    if (av.dataset.wasDisabled !== "1" && av.value !== "") {
      await gp2SeqSetIndex(GP2_SEQ_AV, av.value, "Av");
    }
    if (iso.dataset.wasDisabled !== "1" && iso.value !== "") {
      await gp2SeqSetIndex(GP2_SEQ_ISO, iso.value, "ISO");
    }

    const data = await gp2SeqGetJson("/api/sequence/start?count=" + count + "&interval=" + pause +
      (bulb ? "&bulb=" + bulbSeconds : "") + (burst ? "&burst=1&download=" + (download ? 1 : 0) : ""));
    if (data.return_code != 0) {
      throw new Error(data.error_message ? data.error_message : "return_code " + data.return_code);
    }
  } catch (err) {
    gp2SeqSetRunningUi(false);
    gp2SeqStatus("not started: " + err.message);
    gp2ShowToast("sequence not started: " + err.message);
    return;
  }

  gp2SeqPoll(false);
}


// ------------------------------------------------------------------- theme
//
// light, dark (Bootstrap color modes) and astro (dark + dim red, see main.css).
// The saved theme is applied in <head> before the first paint.

function gp2SetTheme(theme) {
  if (theme !== "light" && theme !== "dark" && theme !== "astro") theme = "light";
  document.documentElement.setAttribute("data-bs-theme", theme === "light" ? "light" : "dark");
  document.documentElement.setAttribute("data-gp2-theme", theme);
  localStorage.setItem("gp2Theme", theme);
  const radio = document.getElementById("gp2Theme" + theme.charAt(0).toUpperCase() + theme.slice(1));
  if (radio) radio.checked = true;
}

gp2SetTheme(localStorage.getItem("gp2Theme") || "light");
