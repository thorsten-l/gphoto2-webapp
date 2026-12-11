// version of this web app (also used as ?v= cache buster in index.html)
const GP2_WEBAPP_VERSION = "1.0.2";

var toastTrigger = document.getElementById('liveToastBtn')
var toastLiveExample = document.getElementById('liveToast')
var toastMessage = document.getElementById('toastMessage')
var lastJpegImagePath = "";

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
      gp2FileGetButton.href = gphoto2_webapi_url + "/api/file/get" + lastJpegImagePath;
      gp2FileDownloadButton.classList.remove('disabled');
      gp2FileDownloadButton.href = gphoto2_webapi_url + "/api/file/download" + lastJpegImagePath;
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
    fetch(gphoto2_webapi_url + "/api/file/exif" + path).then((resp) => resp.json()),
    fetch(gphoto2_webapi_url + "/api/config/get/main/status/lensname").then((resp) => resp.json())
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
  });
}

function gp2AutoDetect() {
  console.log("gp2AutoDetect");
  const tbody = clearTbody("gp2AutoDetectTableBody");
  var counter = 1;

  fetch(gphoto2_webapi_url + "/api/auto-detect").then((resp) => resp.json()).then(function (data) {
    if (data.return_code == 0) {
      data.result.forEach(element => {
        var row = tbody.insertRow();
        row.insertCell(0).innerHTML = (counter++).toString();
        row.insertCell(1).innerHTML = element.model;
        row.insertCell(2).innerHTML = element.port;
      });
    }
    else {
      var toast = new bootstrap.Toast(toastLiveExample);
      toastMessage.innerHTML = "return_code = " + data.return_code;
      toast.show();
    }
  });
}

function gp2Version() {
  console.log("gp2Version");
  const tbody = clearTbody("gp2VersionTableBody");

  const own = tbody.insertRow();
  own.insertCell(0).innerHTML = "gphoto2_web_app";
  own.insertCell(1).innerHTML = GP2_WEBAPP_VERSION;
  own.insertCell(2).innerHTML = "Bootstrap " + (window.bootstrap ? bootstrap.Tooltip.VERSION : "-");

  fetch(gphoto2_webapi_url + "/api/version").then((resp) => resp.json()).then(function (data) {
    data.result.forEach(element => {
      var row = tbody.insertRow();
      row.insertCell(0).innerHTML = element.name;
      row.insertCell(1).innerHTML = element.version;
      row.insertCell(2).innerHTML = (element.libs === undefined) ? "-" : element.libs;
    });
  });
}

function gp2TriggerCapture() {
  console.log("gp2TriggerCapture");
  var button = document.getElementById("gp2TriggerCaptureButton");
  var loading = document.getElementById("gp2TriggerCaptureLoading");
  loading.style = "display: inline-block";
  button.disabled = true;
  fetch(gphoto2_webapi_url + "/api/trigger-capture").then((resp) => resp.json()).then(function (data) {
    button.disabled = false;
    loading.style = "display: none";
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
  });
}

function gp2Shutdown() {
  console.log("gp2Shutdown");
  fetch(gphoto2_webapi_url + "/api/server/shutdown").then((resp) => resp.json()).then(function (data) {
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
  });
}

function gp2CaptureImage() {
  console.log("gp2CaptureImage");
  var button = document.getElementById("gp2CaptureImageButton");
  var loading = document.getElementById("gp2CaptureImageLoading");
  loading.style = "display: inline-block";
  button.disabled = true;
  fetch(gphoto2_webapi_url + "/api/capture-image").then((resp) => resp.json()).then(function (data) {
    button.disabled = false;
    loading.style = "display: none";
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

  fetch(gphoto2_webapi_url + "/api/shutter/" + mode + "-press").then((resp) => resp.json()).then(function (data) {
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

  fetch(gphoto2_webapi_url + "/api/shutter/release").then((resp) => resp.json()).then(function (data) {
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
  fetch(gphoto2_webapi_url + "/api/shutter/state").then((resp) => resp.json()).then(function (data) {
    if (data.return_code == 0 && data.state) {
      gp2SetShutterUi(data.state);
    }
  }).catch(() => {});
}

gp2SyncShutterState();

function gp2CaptureBulb() {
  const seconds = parseInt(document.getElementById("bulbSeconds").value, 10);
  console.log("gp2CaptureBulb -- " + seconds);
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

  fetch(gphoto2_webapi_url + "/api/capture-bulb?seconds=" + seconds)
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
  fetch(gphoto2_webapi_url + "/api/capture-image-download").then((resp) => resp.json()).then(function (data) {
    button.disabled = false;
    loading.style = "display: none";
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
  });
}

function gp2FileExif() {
  console.log("gp2FileExif");
  const tbody = clearTbody("gp2ExifTableBody");

  fetch(gphoto2_webapi_url + "/api/file/exif" + lastJpegImagePath).then((resp) => resp.json()).then(function (data) {
    Object.entries(data).forEach(
      ([k, v]) => {
        var row = tbody.insertRow();
        row.insertCell(0).innerHTML = k;
        row.insertCell(1).innerHTML = v;
      }
    );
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
  img.src = gphoto2_webapi_url + "/api/capture-movie?t=" + Date.now();
  gp2PreviewStatus("live stream");
}

// end the stream(s) and the live view on the server (mirror down)
function gp2PreviewStopServer() {
  return fetch(gphoto2_webapi_url + "/api/preview/stop").then((resp) => resp.json());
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
      img.src = gphoto2_webapi_url + "/api/show-preview?t=" + Date.now();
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
  toastMessage.innerHTML = message;
  toast.show();
}

// set a MENU/RADIO config value by its choice index
function gp2SetConfigIndex(configPath, index, successMessage) {
  fetch(gphoto2_webapi_url + "/api/config/set-index" + configPath + "?i=" + index)
    .then((resp) => resp.json()).then(function (data) {
      if (data.return_code == 0) {
        gp2ShowToast(successMessage);
      }
      else {
        gp2ShowToast("return_code = " + data.return_code);
      }
    });
}

// fill a <select> with the choices of a MENU/RADIO config value.
// Settings the current mode does not allow to change (only one choice,
// e.g. Av in P mode) are disabled.
// returns a promise with the config data
function gp2LoadConfigSelect(configPath, selectId, labelId) {
  return fetch(gphoto2_webapi_url + "/api/config/get" + configPath)
    .then((resp) => resp.json()).then(function (data) {
      const select = document.getElementById(selectId);
      select.innerHTML = "";

      if (data.return_code != 0 || !data.choice) {
        select.disabled = true;
        return data;
      }

      document.getElementById(labelId).innerHTML = data.label;

      data.choice.forEach((c) => {
        const option = document.createElement("option");
        option.text = c.value;
        option.value = c.index;
        option.selected = (c.value === data.current);
        select.add(option);
      });

      select.disabled = data.readonly || data.choice.length < 2;
      return data;
    });
}

function gp2LoadModeWheel() {
  const value = document.getElementById("gp2ModeWheel");
  value.innerHTML = "&ndash;";
  fetch(gphoto2_webapi_url + "/api/config/get" + GP2_CONFIG_MODE_WHEEL)
    .then((resp) => resp.json()).then(function (data) {
      if (data.return_code == 0) {
        document.getElementById("labelModeWheel").innerHTML = "Camera Mode Wheel (" + data.label + ")";
        value.innerHTML = data.current;
      }
    });
}

function gp2PrepareConfigPage() {
  console.log("gp2PrepareConfigPage");
  gp2LoadModeWheel();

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

    gp2LoadConfigSelect(setting.path, selectId, labelId);
  });
}


// ---------------------------------------------------------------- sequence
//
// Image sequence, controlled from the browser: apply Tv (or Bulb), Av and
// ISO once, then capture <count> images with <pause> seconds in between.
// Abort stops at once during a pause, during an exposure after the image.

const GP2_SEQ_TV = "/main/capturesettings/shutterspeed";
const GP2_SEQ_AV = "/main/capturesettings/aperture";
const GP2_SEQ_ISO = "/main/imgsettings/iso";

let gp2Seq = { running: false, abort: false, bulbIndex: -1 };

// Tv values are numbers ("30", "0.3", "1/4000"); the only other entry
// (besides "auto") is Bulb, whose label is localized (e.g. "Langzeitbelichtung")
function gp2SeqIsBulbChoice(value) {
  return !/^(\d+(\.\d+)?|1\/\d+)$/.test(value) && !/auto/i.test(value);
}

function gp2PrepareSequencePage() {
  console.log("gp2PrepareSequencePage");
  if (gp2Seq.running) return; // keep the values of the running sequence

  fetch(gphoto2_webapi_url + "/api/config/get" + GP2_CONFIG_MODE_WHEEL)
    .then((resp) => resp.json()).then(function (data) {
      document.getElementById("gp2SeqModeWheel").innerHTML = data.return_code == 0 ? data.current : "&ndash;";
    });

  gp2LoadConfigSelect(GP2_SEQ_TV, "gp2SeqTv", "gp2SeqTvLabel").then(function (data) {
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
  });
  gp2LoadConfigSelect(GP2_SEQ_AV, "gp2SeqAv", "gp2SeqAvLabel");
  gp2LoadConfigSelect(GP2_SEQ_ISO, "gp2SeqIso", "gp2SeqIsoLabel");
}

function gp2SeqIsBulb() {
  return document.getElementById("gp2SeqExposureBulb").checked;
}

function gp2SeqUpdateExposureUi() {
  document.getElementById("gp2SeqTvCol").style.display = gp2SeqIsBulb() ? "none" : "block";
  document.getElementById("gp2SeqBulbCol").style.display = gp2SeqIsBulb() ? "block" : "none";
}

function gp2SeqSetRunningUi(running) {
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

function gp2SeqLogRow(nr, started, images, exposure, result) {
  const row = document.getElementById("gp2SeqLog").insertRow();
  row.insertCell(0).textContent = nr;
  row.insertCell(1).textContent = started.toLocaleTimeString();
  const files = row.insertCell(2);
  (images || []).forEach((img, i) => {
    if (i > 0) files.appendChild(document.createTextNode(", "));
    if (img.info.path.toUpperCase().endsWith(".JPG")) {
      const a = document.createElement("a");
      a.href = gphoto2_webapi_url + "/api/file/get" + img.info.path;
      a.target = "_blank";
      a.textContent = img.info.name;
      files.appendChild(a);
    } else {
      files.appendChild(document.createTextNode(img.info.name));
    }
  });
  row.insertCell(3).textContent = exposure;
  row.insertCell(4).textContent = result;
}

async function gp2SeqGetJson(url) {
  const resp = await fetch(gphoto2_webapi_url + url);
  return resp.json();
}

async function gp2SeqSetIndex(path, index, name) {
  const data = await gp2SeqGetJson("/api/config/set-index" + path + "?i=" + index);
  if (data.return_code != 0) {
    throw new Error("could not set " + name + " (return_code " + data.return_code + ")");
  }
}

// wait, abortable; shows a countdown
async function gp2SeqPause(seconds, nextNr, count) {
  const end = Date.now() + seconds * 1000;
  while (!gp2Seq.abort && Date.now() < end) {
    const left = Math.ceil((end - Date.now()) / 1000);
    gp2SeqStatus("pause &middot; image " + nextNr + " / " + count + " in " + left + " s");
    await new Promise((r) => setTimeout(r, 200));
  }
}

function gp2SeqAbort() {
  console.log("gp2SeqAbort");
  gp2Seq.abort = true;
  document.getElementById("gp2SeqAbortButton").disabled = true;
  gp2SeqStatus(document.getElementById("gp2SeqStatus").innerHTML + " &middot; <strong>aborting&hellip;</strong>");
}

async function gp2SeqStart() {
  const bulb = gp2SeqIsBulb();
  const count = parseInt(document.getElementById("gp2SeqCount").value, 10);
  const pause = parseFloat(document.getElementById("gp2SeqPause").value);
  const bulbSeconds = parseInt(document.getElementById("gp2SeqBulbSeconds").value, 10);
  const tv = document.getElementById("gp2SeqTv");
  const av = document.getElementById("gp2SeqAv");
  const iso = document.getElementById("gp2SeqIso");

  if (!(count >= 1)) { gp2ShowToast("number of images must be at least 1"); return; }
  if (!(pause >= 0)) { gp2ShowToast("pause must be 0 or more seconds"); return; }
  if (bulb && !(bulbSeconds >= 1 && bulbSeconds <= 240)) { gp2ShowToast("bulb seconds must be 1..240"); return; }
  if (bulb && gp2Seq.bulbIndex < 0) { gp2ShowToast("Bulb is not available - set the mode wheel to M"); return; }

  console.log("gp2SeqStart", { bulb, count, pause, bulbSeconds });
  gp2Seq.running = true;
  gp2Seq.abort = false;
  gp2SeqSetRunningUi(true);
  document.getElementById("gp2SeqLog").innerHTML = "";
  gp2SeqProgress(0, count);

  let done = 0;
  let lastImages = null;
  let message = "";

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
    const tvText = bulb ? "" : (tv.selectedOptions[0] ? tv.selectedOptions[0].text : "");

    for (let nr = 1; nr <= count && !gp2Seq.abort; nr++) {
      const started = new Date();
      gp2SeqStatus("image " + nr + " / " + count + " &middot; " +
        (bulb ? "focusing / exposing " + bulbSeconds + " s" : "capturing") + "&hellip;");

      const data = await gp2SeqGetJson(bulb ? "/api/capture-bulb?seconds=" + bulbSeconds : "/api/capture-image");
      const exposure = bulb
        ? (data.exposure_ms >= 0 ? (data.exposure_ms / 1000).toFixed(2) + " s (bulb)" : "bulb")
        : tvText;

      if (data.return_code != 0) {
        gp2SeqLogRow(nr, started, data.images, exposure,
          data.error_message ? data.error_message : "return_code " + data.return_code);
        throw new Error("image " + nr + ": " + (data.error_message ? data.error_message : "return_code " + data.return_code));
      }

      gp2SeqLogRow(nr, started, data.images, exposure, "ok");
      lastImages = data.images;
      done = nr;
      gp2SeqProgress(done, count);

      if (nr < count && pause > 0) {
        await gp2SeqPause(pause, nr + 1, count);
      }
    }

    message = gp2Seq.abort ? "aborted after " + done + " / " + count + " images" : "finished: " + done + " images";
  } catch (err) {
    message = "stopped after " + done + " / " + count + " images: " + err.message;
  }

  gp2SeqStatus(message);
  gp2ShowToast("sequence " + message);
  gp2Seq.running = false;
  gp2SeqSetRunningUi(false);

  // show the last image on the capture page
  if (lastImages) {
    setGlobalJpegPath(lastImages);
  }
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
