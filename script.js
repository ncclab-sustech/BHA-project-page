(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var I18N = window.BHA_I18N;
  if (I18N) I18N.init();
  function t(key) {
    return I18N ? I18N.t(I18N.getLang(), key) : key;
  }

  /* ---------- data ---------- */
  var SHOW = [
    "cheetah", "elephant", "hamburger", "sailboat", "pug", "strawberry", "jeep", "flamingo",
    "croissant", "gorilla", "cupcake", "dalmatian", "banana", "eagle", "birthday_cake", "wine",
    "piglet", "cruise_ship", "orange", "rhinoceros", "lamb", "suit", "boat", "omelet", "cat",
    "bread", "pajamas", "basketball", "wok", "beaver", "bike", "coconut", "pie", "popcorn",
    "pretzel", "rooster", "turkey", "tiara", "gondola", "goose", "kettle", "lettuce", "manatee",
    "minivan", "pear", "robot"
  ];
  var RET = {
    eeg: [["NICE", 16.1], ["ATM-S", 28.5], ["UBP", 50.9], ["NeuroBridge", 63.2], ["HyFI", 68.2], ["MBP", 75.7], ["LVBP", 80.0], ["DMSA", 82.6], ["BHA", 87.0, 93.9]],
    meg: [["NICE", 12.8], ["UBP", 26.7], ["NeuroBridge", 32.2], ["MBP", 33.9], ["HyFI", 35.8], ["LVBP", 44.0], ["DMSA", 48.0], ["BHA", 55.6, 68.1]],
    nsd: [["Brain Diffuser", 18.8], ["MindEye", 84.1], ["MindEye2", 98.3], ["BHA", 92.9]],
    tvsd: [["FuzzyAlign", 62.8], ["Ciferri et al. †", 69.3], ["BHA", 100.0]]
  };
  // reconstruction: [metric, axis maximum, [recording, BHA, strongest published, its name]]
  var REC = [
    ["PixCorr", 0.35, [["EEG", 0.277, 0.195, "MBP"], ["fMRI", 0.239, 0.322, "MindEye2"], ["MUA", 0.268, 0.221, "FuzzyAlign"]]],
    ["SSIM", 0.55, [["EEG", 0.454, 0.336, "MBP"], ["fMRI", 0.419, 0.431, "MindEye2"], ["MUA", 0.465, 0.424, "FuzzyAlign"]]],
    ["CLIP", 1.0, [["EEG", 0.830, 0.808, "MBP"], ["fMRI", 0.947, 0.930, "MindEye2"], ["MUA", 0.879, 0.839, "FuzzyAlign"]]]
  ];

  var SUBS = {};
  function pretty(id) {
    return id.replace(/_/g, " ");
  }
  function subOf(id) {
    return SUBS[id] || "08";
  }

  /* ---------- nav ---------- */
  var nav = document.getElementById("nav");
  function onScroll() {
    nav.classList.toggle("is-scrolled", window.scrollY > window.innerHeight * 0.75);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  var navLinks = document.querySelectorAll(".nav__links a[href^='#']");
  if ("IntersectionObserver" in window) {
    var secObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (l) {
          if (l.getAttribute("href") === "#" + e.target.id) l.setAttribute("aria-current", "page");
          else l.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-40% 0px -50% 0px" });
    navLinks.forEach(function (l) {
      var el = document.getElementById(l.getAttribute("href").slice(1));
      if (el) secObs.observe(el);
    });
  }

  /* ---------- reveal + count-up ---------- */
  function countUp(el) {
    var to = parseFloat(el.getAttribute("data-to"));
    var dec = parseInt(el.getAttribute("data-dec") || "0", 10);
    if (reduced) {
      el.textContent = to.toFixed(dec);
      return;
    }
    var start = null;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / 1500);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = (to * e).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduced) {
    var revObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
        el.style.setProperty("--d", Math.min(sib, 5) * 110 + "ms");
        el.classList.add("is-in");
        el.querySelectorAll(".count").forEach(countUp);
        if (el.id === "bars") renderBars(currentMod);
        if (el.querySelector("#minis")) fillMinis();
        revObs.unobserve(el);
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) {
      revObs.observe(el);
    });
  } else {
    revealEls.forEach(function (el) {
      el.classList.add("is-in");
      el.querySelectorAll(".count").forEach(countUp);
    });
    // the chart containers are looked up further down this file, so draw after it has run
    setTimeout(function () {
      renderBars("eeg");
      fillMinis();
    }, 0);
  }

  /* ---------- film players ---------- */
  document.querySelectorAll(".player").forEach(function (player) {
    var film = player.querySelector("video"), btn = player.querySelector(".player__btn"), dur = player.querySelector(".player__dur");
    if (!film || !btn) return;
    btn.addEventListener("click", function () {
      document.querySelectorAll(".player video").forEach(function (v) { if (v !== film) v.pause(); });
      film.play();
    });
    film.controls = false; // the browser's own bar would sit on the poster labels; it appears once playback starts
    film.addEventListener("play", function () { player.classList.add("is-playing", "has-started"); film.controls = true; });
    film.addEventListener("pause", function () { if (film.currentTime < film.duration - 0.2) player.classList.remove("is-playing"); });
    film.addEventListener("ended", function () { player.classList.remove("is-playing"); });
    film.addEventListener("loadedmetadata", function () {
      if (isFinite(film.duration) && dur) { var m = Math.floor(film.duration / 60), s = Math.round(film.duration % 60); dur.textContent = m + ":" + (s < 10 ? "0" : "") + s; }
    });
  });

  /* ---------- manifest: the three recordings of the decoder ---------- */
  // eeg = THINGS-EEG2 (scalp), meg = THINGS-MEG, nsd = Natural Scenes Dataset (fMRI), tvsd = macaque multi-unit activity
  var MODS = {
    eeg: { dir: "assets/showcase/", sig: "assets/demo/eeg/", items: SHOW, draws: 3, palette: "blue", shape: [63, 250], time: { sfreq: 250, tmin: -0.2 } },
    meg: { dir: "assets/demo/meg/", sig: "assets/demo/meg/", items: [], draws: 3, palette: "violet" },
    nsd: { dir: "assets/demo/nsd/", sig: "assets/demo/nsd/", items: [], draws: 1 },
    tvsd: { dir: "assets/demo/tvsd/", sig: "assets/demo/tvsd/", items: [], draws: 3, palette: "green" }
  };
  var MOD_ORDER = ["eeg", "meg", "nsd", "tvsd"];
  function msrc(mod, id, kind) {
    return MODS[mod].dir + id + "_" + kind + ".jpg";
  }
  // 288 px copies for the picker and the pair carousel (the seen image and one decode per picture)
  function mthumb(mod, id, kind) {
    return MODS[mod].dir + "t/" + id + "_" + kind + ".jpg";
  }
  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url);
      return r.json();
    });
  }
  function meta(mod) {
    return getJSON(MODS[mod].sig + "meta.json").then(function (m) {
      Object.keys(m).forEach(function (k) {
        MODS[mod][k] = m[k];
      });
    }).catch(function () {});
  }
  var manifestReady = Promise.all([
    getJSON("assets/showcase/manifest.json").then(function (m) {
      if (Array.isArray(m) && m.length && typeof m[0] === "object") {
        SHOW = m.map(function (x) {
          SUBS[x.id] = x.sub;
          return x.id;
        });
        MODS.eeg.items = SHOW;
      }
    }).catch(function () {}),
    meta("eeg"), meta("meg"), meta("nsd"), meta("tvsd")
  ]);

  /* ---------- EEG for the "Record" illustration ---------- */
  var eegNorm = [];
  fetch("assets/eeg_sub08.json").then(function (r) {
    return r.json();
  }).then(function (d) {
    eegNorm = d.trials.map(function (tr) {
      return tr.avg.map(function (ch) {
        var m = 0;
        for (var i = 0; i < ch.length; i++) m += ch[i] * ch[i];
        var sd = Math.sqrt(m / ch.length) || 1;
        return ch.map(function (v) {
          return v / sd;
        });
      });
    });
    startRecordArt();
  }).catch(function () {});

  /* ---------- live decoder demo ---------- */
  var demoEl = document.getElementById("demo");
  var seenImg = document.getElementById("demo-seen");
  var outCv = document.getElementById("demo-out");
  var sigCv = document.getElementById("demo-sig");
  var sigFrame = document.getElementById("demo-sigframe");
  var sigCap = document.getElementById("demo-sigcap");
  var loEl = document.getElementById("demo-lo");
  var msEl = document.getElementById("demo-ms");
  var barEl = document.getElementById("demo-bar");
  var nameEl = document.getElementById("demo-name");
  var subEl = document.getElementById("demo-sub");
  var drawsEl = document.getElementById("demo-draws");
  var pickerEl = document.getElementById("demo-picker");
  var demoMod = "eeg", demoIdx = 0, demoGen = 0, demoTimer = null, lastUser = 0, animToken = 0, autoRuns = 0;
  var idxOf = { eeg: 0, meg: 0, nsd: 0, tvsd: 0 };
  var sigNow = { mod: "eeg", sig: null, fraction: 0 };
  var zoomEl = null, zoomCv = null;

  var noiseCvs = [];
  (function makeNoise() {
    for (var k = 0; k < 4; k++) {
      var c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      var cx = c.getContext("2d");
      var im = cx.createImageData(128, 128);
      for (var i = 0; i < im.data.length; i += 4) {
        var v = 40 + Math.random() * 200;
        im.data[i] = v * (0.7 + Math.random() * 0.3);
        im.data[i + 1] = v * (0.7 + Math.random() * 0.3);
        im.data[i + 2] = v;
        im.data[i + 3] = 255;
      }
      cx.putImageData(im, 0, 0);
      noiseCvs.push(c);
    }
  })();

  function subText(mod, id) {
    if (mod === "eeg") return t("dec.part") + " " + subOf(id);
    if (mod === "nsd" || mod === "meg") return t("dec.part") + " " + MODS[mod].subject;
    return t("dec.monkey") + " " + MODS.tvsd.subject;
  }

  function setText(id, key) {
    var el = document.getElementById(id);
    if (!el) return;
    el.setAttribute("data-i18n", key);
    el.textContent = t(key);
  }

  function buildPicker() {
    if (!pickerEl) return;
    pickerEl.innerHTML = "";
    MODS[demoMod].items.forEach(function (id, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pick" + (i === demoIdx ? " is-active" : "");
      b.innerHTML = '<img src="' + mthumb(demoMod, id, "gt") + '" alt="' + pretty(id) + '" loading="lazy" width="56" height="56">';
      b.addEventListener("click", function () {
        lastUser = Date.now();
        demoRun(i, 0, false);
      });
      pickerEl.appendChild(b);
    });
    pickerEl.scrollLeft = 0;
  }

  /* --- the recording, drawn as it is usually shown for its kind --- */
  var PALETTES = {
    blue: { light: [198, 219, 239], dark: [8, 69, 148], bold: ["#6baed6", "#2171b5", "#08306b"] },
    violet: { light: [218, 218, 235], dark: [84, 39, 143], bold: ["#9e9ac8", "#6a51a3", "#3f007d"] },
    green: { light: [199, 233, 192], dark: [0, 109, 44], bold: ["#74c476", "#238b45", "#00441b"] }
  };
  var INK = "#0b1020", MUTED = "#5f6684";

  function fit(cv) {
    var bw = cv.clientWidth, bh = cv.clientHeight;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (bw && bh) {
      var w = Math.round(bw * dpr), h = Math.round(bh * dpr);
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      // a wide panel is drawn with larger type and lines
      return dpr * Math.max(1, Math.min(2, bw / 620));
    }
    return dpr;
  }

  function niceStep(span) {
    var steps = [10, 20, 25, 50, 100, 200, 250, 500];
    for (var k = 0; k < steps.length; k++) if (span / steps[k] <= 6) return steps[k];
    return 1000;
  }

  // Time courses of one test image: one thin line per EEG channel or recording site, the area
  // means in bold, a dashed line where the image appears. `fraction` of the time axis is drawn.
  function drawTraces(cv, data, M, fraction) {
    var S = fit(cv), ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    var means = M.means || [], steps = M.shape[1], channels = M.shape[0] - means.length;
    var pal = PALETTES[M.palette];
    var left = 14 * S, right = W - 14 * S, top = 16 * S, bottom = H - 28 * S;
    var first = M.time.tmin * 1000, dt = 1000 / M.time.sfreq, last = first + (steps - 1) * dt;
    function x(ms) {
      return left + ((ms - first) / (last - first)) * (right - left);
    }
    var lo = Infinity, hi = -Infinity, p, c, s, m;
    for (p = 0; p < channels * steps; p++) {
      if (data[p] < lo) lo = data[p];
      if (data[p] > hi) hi = data[p];
    }
    if (hi === lo) hi = lo + 1;
    function y(v) {
      return bottom - ((v - lo) / (hi - lo)) * (bottom - top);
    }
    function path(row) {
      ctx.beginPath();
      for (s = 0; s < steps; s++) {
        if (s) ctx.lineTo(x(first + s * dt), y(data[row * steps + s]));
        else ctx.moveTo(x(first + s * dt), y(data[row * steps + s]));
      }
      ctx.stroke();
    }
    ctx.font = 10 * S + 'px "JetBrains Mono", ui-monospace, Menlo, monospace';
    if (M.window) {
      // the samples the model reads, named along the foot of the band where it is wide enough
      var w0 = x(M.window[0] * 1000), w1 = x(M.window[1] * 1000), note = t("dec.window");
      ctx.fillStyle = "rgba(11, 16, 32, 0.05)";
      ctx.fillRect(w0, top, w1 - w0, bottom - top);
      if (ctx.measureText(note).width + 10 * S < w1 - w0) {
        ctx.fillStyle = MUTED;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(note, (w0 + w1) / 2, bottom - 4 * S);
      }
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, fraction >= 1 ? W : left + fraction * (right - left), H);
    ctx.clip();
    ctx.lineJoin = "round";
    ctx.lineWidth = (channels > 100 ? 0.8 : 1) * S;
    ctx.globalAlpha = Math.max(0.2, Math.min(0.75, 48 / channels));
    for (c = 0; c < channels; c++) {
      var f = channels > 1 ? c / (channels - 1) : 1;
      ctx.strokeStyle = "rgb(" + pal.light.map(function (l, k) {
        return Math.round(l + f * (pal.dark[k] - l));
      }).join(",") + ")";
      path(c);
    }
    ctx.globalAlpha = 1;
    for (m = 0; m < means.length; m++) {
      ctx.lineWidth = 4.6 * S;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      path(channels + m);
      ctx.lineWidth = 2.3 * S;
      ctx.strokeStyle = pal.bold[m % pal.bold.length];
      path(channels + m);
    }
    ctx.restore();
    // key of the bold lines, in the corner before the image appears
    ctx.font = "600 " + 11 * S + "px Inter, system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (m = 0; m < means.length; m++) {
      var ky = top + (6 + m * 15) * S;
      ctx.strokeStyle = pal.bold[m % pal.bold.length];
      ctx.lineWidth = 2.6 * S;
      ctx.beginPath();
      ctx.moveTo(left + 2 * S, ky);
      ctx.lineTo(left + 18 * S, ky);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillText(means[m], left + 23 * S, ky);
    }
    // image onset
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3 * S;
    ctx.setLineDash([5 * S, 4 * S]);
    ctx.beginPath();
    ctx.moveTo(x(0), top - 6 * S);
    ctx.lineTo(x(0), bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 10 * S + 'px "JetBrains Mono", ui-monospace, Menlo, monospace';
    ctx.fillStyle = MUTED;
    ctx.textBaseline = "top";
    ctx.fillText(t("dec.onset"), x(0) + 5 * S, top - 8 * S);
    // time axis
    ctx.strokeStyle = "rgba(11, 16, 32, 0.28)";
    ctx.lineWidth = S;
    ctx.beginPath();
    ctx.moveTo(left, bottom + 2 * S);
    ctx.lineTo(right, bottom + 2 * S);
    ctx.stroke();
    var step = niceStep(last - first);
    for (var tick = Math.ceil(first / step) * step; tick <= last + 1e-6; tick += step) {
      ctx.beginPath();
      ctx.moveTo(x(tick), bottom + 2 * S);
      ctx.lineTo(x(tick), bottom + 6 * S);
      ctx.stroke();
      if (right - x(tick) < 34 * S) continue;                    // room for the unit at the end of the axis
      ctx.textAlign = x(tick) - left < 12 * S ? "left" : "center";
      ctx.fillText(String(tick), x(tick), bottom + 10 * S);
    }
    ctx.textAlign = "right";
    ctx.fillText("ms", right, bottom + 10 * S);
  }

  // Flat map of visual cortex: the response of every voxel in colour over the folding pattern,
  // the visual areas outlined and named. Larger areas are named first; a name that would cover
  // another is moved up or down, or left out.
  function drawFlat(cv, sig, M, fraction) {
    var S = fit(cv), ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    var k = Math.min(W / M.map.w, H / M.map.h);
    var dw = M.map.w * k, dh = M.map.h * k, ox = (W - dw) / 2, oy = (H - dh) / 2;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(sig.under, ox, oy, dw, dh);
    ctx.globalAlpha = 1 - Math.pow(1 - fraction, 2);
    ctx.drawImage(sig.map, ox, oy, dw, dh);
    ctx.globalAlpha = 1;
    var size = Math.max(10.5 * S, Math.min(15 * S, 0.03 * dw));
    ctx.font = "700 " + size + "px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    var placed = [];
    M.labels.filter(function (l) {
      return l.r >= 5;
    }).sort(function (a, b) {
      return b.r - a.r;
    }).forEach(function (label) {
      var w = ctx.measureText(label.n).width + 3 * S, h = size * 0.95;
      var x = Math.min(Math.max(ox + label.x * k, ox + w / 2), ox + dw - w / 2);
      var shifts = [0, -0.8, 0.8, -1.5, 1.5];
      for (var q = 0; q < shifts.length; q++) {
        var y = oy + label.y * k + shifts[q] * h;
        var box = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
        if (placed.some(function (b) {
          return box[0] < b[2] && b[0] < box[2] && box[1] < b[3] && b[1] < box[3];
        })) continue;
        placed.push(box);
        ctx.lineWidth = size * 0.24;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
        ctx.strokeText(label.n, x, y);
        ctx.fillStyle = "#111";
        ctx.fillText(label.n, x, y);
        break;
      }
    });
  }

  function paintOn(cv, fraction) {
    var M = MODS[sigNow.mod];
    if (!sigNow.sig) {
      fit(cv);
      cv.getContext("2d").clearRect(0, 0, cv.width, cv.height);
    } else if (sigNow.mod === "nsd") drawFlat(cv, sigNow.sig, M, fraction);
    else drawTraces(cv, sigNow.sig.data, M, fraction);
  }

  function paintSig() {
    if (!sigCv) return;
    var M = MODS[sigNow.mod], f = sigNow.fraction;
    paintOn(sigCv, f);
    if (zoomEl && zoomEl.classList.contains("is-open")) paintOn(zoomCv, 1);
    var flat = sigNow.mod === "nsd";
    sigCap.classList.toggle("is-ramp", flat);
    if (flat) {
      loEl.textContent = t("dec.weak");
      msEl.textContent = t("dec.strong");
    } else {
      loEl.textContent = "";
      var first = M.time.tmin * 1000, span = (M.shape[1] - 1) * 1000 / M.time.sfreq;
      msEl.textContent = Math.round(first + f * span) + " ms";
      barEl.style.width = (f * 100).toFixed(1) + "%";
    }
  }

  var sigCache = {};
  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () {
        resolve(im);
      };
      im.onerror = function () {
        reject(new Error(url));
      };
      im.src = url;
    });
  }
  function loadSig(mod, id) {
    var key = mod + "/" + id, M = MODS[mod];
    if (!sigCache[key]) {
      sigCache[key] = mod === "nsd"
        ? Promise.all([loadImage(M.sig + "under.webp"), loadImage(M.sig + id + "_map.webp")]).then(function (a) {
          return { under: a[0], map: a[1] };
        })
        : fetch(M.sig + id + ".bin").then(function (r) {
          if (!r.ok) throw new Error(key);
          return r.arrayBuffer();
        }).then(function (b) {
          return { data: new Int8Array(b) };
        });
      sigCache[key].catch(function () {
        delete sigCache[key];
      });
    }
    return sigCache[key];
  }

  // the recording at full size: click the panel, click again or press Escape to close
  function setZoom(open) {
    if (!zoomEl) {
      if (!open) return;
      zoomEl = document.createElement("div");
      zoomEl.className = "sigzoom";
      zoomCv = document.createElement("canvas");
      zoomEl.appendChild(zoomCv);
      zoomEl.addEventListener("click", function () {
        setZoom(false);
      });
      document.body.appendChild(zoomEl);
    }
    zoomEl.classList.toggle("is-open", open);
    lastUser = Date.now();
    if (open) paintSig();
  }
  if (sigFrame) {
    sigFrame.addEventListener("click", function () {
      setZoom(true);
    });
    sigFrame.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setZoom(true);
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setZoom(false);
    });
    if ("ResizeObserver" in window) new ResizeObserver(paintSig).observe(sigFrame);
    window.addEventListener("resize", function () {
      if (zoomEl && zoomEl.classList.contains("is-open")) paintSig();
    });
  }

  function materialize(img, token, done) {
    if (!outCv) return;
    var ctx = outCv.getContext("2d");
    var W = outCv.width, H = outCv.height;
    var start = null;
    var dur = reduced ? 1 : 1700;
    function frame(ts) {
      if (token !== animToken) return;
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var e = 1 - Math.pow(1 - p, 2.2);
      ctx.save();
      ctx.filter = "blur(" + ((1 - e) * 26).toFixed(1) + "px) saturate(" + (0.2 + 0.8 * e).toFixed(2) + ") contrast(" + (0.8 + 0.2 * e).toFixed(2) + ")";
      var sc = 1 + (1 - e) * 0.12;
      ctx.drawImage(img, (W - W * sc) / 2, (H - H * sc) / 2, W * sc, H * sc);
      ctx.restore();
      if (e < 1) {
        ctx.save();
        ctx.globalAlpha = Math.pow(1 - e, 1.3) * 0.95;
        ctx.imageSmoothingEnabled = false;
        var nc = noiseCvs[Math.floor(ts / 40) % noiseCvs.length];
        var block = Math.max(1, Math.round((1 - e) * 10));
        ctx.drawImage(nc, 0, 0, Math.max(8, 128 / block), Math.max(8, 128 / block), 0, 0, W, H);
        ctx.restore();
        requestAnimationFrame(frame);
      } else if (done) done();
    }
    requestAnimationFrame(frame);
  }

  function demoRun(i, gen, auto) {
    if (!seenImg) return;
    var mod = demoMod, M = MODS[mod], id = M.items[i];
    if (!id) return;
    demoIdx = idxOf[mod] = i;
    demoGen = gen;
    var token = ++animToken;
    seenImg.src = msrc(mod, id, "gt");
    seenImg.alt = pretty(id);
    nameEl.textContent = pretty(id);
    if (subEl) subEl.textContent = subText(mod, id);
    pickerEl.querySelectorAll(".pick").forEach(function (p, k) {
      p.classList.toggle("is-active", k === i);
    });
    if (!auto) {
      var active = pickerEl.children[i];
      if (active) pickerEl.scrollTo({ left: active.offsetLeft - (pickerEl.clientWidth - active.offsetWidth) / 2, behavior: "smooth" });
    }
    drawsEl.innerHTML = "";
    for (var g = 0; g < M.draws && M.draws > 1; g++) (function (g) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "draw" + (g === gen ? " is-active" : "");
      b.innerHTML = '<img src="' + msrc(mod, id, "gen" + g) + '" alt="decode ' + (g + 1) + '" width="160" height="160">';
      b.addEventListener("click", function () {
        lastUser = Date.now();
        demoRun(i, g, false);
      });
      drawsEl.appendChild(b);
    })(g);
    var out = new Image();
    out.src = msrc(mod, id, "gen" + gen);
    function reveal() {
      if (token !== animToken) return;
      if (out.complete && out.naturalWidth) materialize(out, token);
      else out.onload = function () {
        materialize(out, token);
      };
    }
    // the output is noise until the recording has been read
    if (outCv) {
      var ctx = outCv.getContext("2d");
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(noiseCvs[0], 0, 0, 16, 16, 0, 0, outCv.width, outCv.height);
      ctx.restore();
    }
    sigNow = { mod: mod, sig: null, fraction: 0 };
    paintSig();
    loadSig(mod, id).then(function (sig) {
      if (token !== animToken) return;
      sigNow.sig = sig;
      var start = null, sweep = reduced ? 1 : 1100;
      function sweepFrame(ts) {
        if (token !== animToken) return;
        if (!start) start = ts;
        sigNow.fraction = Math.min(1, (ts - start) / sweep);
        paintSig();
        if (sigNow.fraction < 1) requestAnimationFrame(sweepFrame);
        else reveal();
      }
      requestAnimationFrame(sweepFrame);
    }, reveal);
    scheduleAuto();
  }

  function setMod(mod, auto) {
    if (!MODS[mod] || !MODS[mod].items.length) return;
    demoMod = mod;
    if (demoEl) demoEl.setAttribute("data-mod", mod);
    document.querySelectorAll(".mod").forEach(function (b) {
      var on = b.getAttribute("data-mod") === mod;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    setText("demo-fact", "dec.fact." + mod);
    setText("demo-seenlbl", mod === "tvsd" ? "dec.seen.tvsd" : "dec.seen");
    setText("demo-siglbl", "dec.sig." + mod);
    setText("demo-foot", "dec.foot." + mod);
    setText("demo-drawlbl", MODS[mod].draws > 1 ? "dec.draws" : "dec.draw1");
    demoIdx = idxOf[mod];
    buildPicker();
    demoRun(demoIdx, 0, auto);
  }
  document.querySelectorAll(".mod").forEach(function (b) {
    b.addEventListener("click", function () {
      lastUser = Date.now();
      setMod(b.getAttribute("data-mod"), false);
    });
  });
  // links elsewhere on the page that open the decoder on one recording
  document.querySelectorAll("[data-open-mod]").forEach(function (a) {
    a.addEventListener("click", function () {
      lastUser = Date.now();
      setMod(a.getAttribute("data-open-mod"), false);
    });
  });

  // left alone, the decoder moves to the next picture, and after three pictures to the next recording
  function scheduleAuto() {
    if (reduced) return;
    clearTimeout(demoTimer);
    demoTimer = setTimeout(function () {
      var zoomed = zoomEl && zoomEl.classList.contains("is-open");
      var rect = demoEl.getBoundingClientRect();
      var visible = rect.bottom > 0 && rect.top < window.innerHeight;
      if (zoomed || !visible || Date.now() - lastUser < 14000) {
        scheduleAuto();
        return;
      }
      autoRuns++;
      var ready = MOD_ORDER.filter(function (m) {
        return MODS[m].items.length;
      });
      if (autoRuns % 3 === 0 && ready.length > 1) {
        idxOf[demoMod] = (demoIdx + 1) % MODS[demoMod].items.length;
        setMod(ready[(ready.indexOf(demoMod) + 1) % ready.length], true);
      } else demoRun((demoIdx + 1) % MODS[demoMod].items.length, (demoGen + 1) % MODS[demoMod].draws, true);
    }, 6500);
  }

  /* ---------- wall: pairs of all four recordings in one row ---------- */
  function buildWall() {
    var rowEl = document.getElementById("wall-a");
    if (!rowEl) return;
    var queue = {}, left = 0;
    MOD_ORDER.forEach(function (m) {
      queue[m] = MODS[m].items.slice();
      left += queue[m].length;
    });
    var order = ["eeg", "meg", "eeg", "nsd", "eeg", "tvsd"], pairs = [], k = 0;
    while (pairs.length < left) {
      var mod = order[k++ % order.length];
      if (queue[mod].length) pairs.push([mod, queue[mod].shift()]);
    }
    var html = "";
    pairs.forEach(function (pair) {
      // small copies exist for one decode per picture
      var mod = pair[0], id = pair[1], decoded = mthumb(mod, id, "gen" + (mod === "eeg" ? id.length % 3 : 0));
      html += '<div class="pair"><img src="' + mthumb(mod, id, "gt") + '" alt="' + pretty(id) + ', seen" loading="lazy" width="140" height="140"><img src="' + decoded + '" alt="' + pretty(id) + ', decoded" loading="lazy" width="140" height="140"><i>' + t("wall." + mod) + "</i><i>" + t("wall.dec") + "</i></div>";
    });
    rowEl.innerHTML = html + html;
    // the same pace whatever the number of pairs
    rowEl.style.animationDuration = Math.round(pairs.length * 3.9) + "s";
  }
  manifestReady.then(function () {
    document.querySelectorAll(".mod").forEach(function (b) {
      if (!MODS[b.getAttribute("data-mod")].items.length) b.hidden = true;
    });
    buildWall();
    setMod("eeg", true);
  });

  /* ---------- record art (real EEG) ---------- */
  function startRecordArt() {
    var cv = document.getElementById("art-record");
    if (!cv || !eegNorm.length) return;
    var ctx = cv.getContext("2d");
    var W = cv.width, H = cv.height;
    var sig = [];
    for (var c = 0; c < 8; c++) {
      var arr = [];
      eegNorm.forEach(function (tr) {
        arr = arr.concat(tr[c]);
      });
      sig.push(arr);
    }
    var L = sig[0].length, span = 700, off = 0, last = 0;
    function draw(ts) {
      if (!last) last = ts;
      var dt = Math.min(50, ts - last);
      last = ts;
      if (!reduced) off = (off + dt * 0.12) % L;
      ctx.clearRect(0, 0, W, H);
      var rowH = H / 9;
      for (var c = 0; c < 8; c++) {
        var base = rowH * (c + 1);
        ctx.beginPath();
        for (var px = 0; px <= W; px += 3) {
          var idx = (off + (px / W) * span) % L;
          var i0 = Math.floor(idx), f = idx - i0;
          var v = sig[c][i0] * (1 - f) + sig[c][(i0 + 1) % L] * f;
          var y = base - v * rowH * 0.45;
          if (px === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
        var g = ctx.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, "rgba(6,199,241,0.1)");
        g.addColorStop(0.6, c >= 5 ? "rgba(159,208,255,0.95)" : "rgba(255,255,255,0.45)");
        g.addColorStop(1, "rgba(255,61,129,0.9)");
        ctx.strokeStyle = g;
        ctx.lineWidth = c >= 5 ? 2.4 : 1.6;
        ctx.stroke();
      }
      if (!reduced) requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  /* ---------- bars ---------- */
  var currentMod = "eeg";
  var barsList = document.getElementById("bars-list");
  function renderBars(mod) {
    if (!barsList) return;
    currentMod = mod;
    var rows = RET[mod].slice().sort(function (a, b) {
      return b[1] - a[1];
    });
    barsList.innerHTML = "";
    rows.forEach(function (r) {
      var ours = r[0] === "BHA";
      var el = document.createElement("div");
      el.className = "bar" + (ours ? " bar--ours" : "");
      var ext2 = ours && r[2] != null;
      el.innerHTML = '<span class="bar__name">' + r[0] + '</span><span class="bar__track"><span class="bar__fill"></span>' + (ext2 ? '<span class="bar__ext"></span>' : "") + '</span><span class="bar__v">' + (ext2 ? r[2] : r[1]).toFixed(1) + "%</span>";
      barsList.appendChild(el);
      var fill = el.querySelector(".bar__fill"), ext = el.querySelector(".bar__ext");
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          fill.style.width = r[1] + "%";
          if (ext) ext.style.width = r[2] + "%";
        });
      });
    });
    var leg = document.createElement("div");
    leg.className = "bars__legend";
    leg.innerHTML = '<span><i style="background:#c9cfe3"></i>' + t("bars.prior") + '</span><span><i style="background:linear-gradient(90deg,#2b5cff,#7c3aed)"></i>BHA · ' + t("bars.raw") + "</span>" + (mod === "eeg" || mod === "meg" ? '<span><i style="background:repeating-linear-gradient(135deg,rgba(124,58,237,.7) 0 3px,transparent 3px 6px)"></i>BHA · CSLS-2</span>' : "");
    barsList.appendChild(leg);
    var note = document.createElement("p");
    note.className = "bars__note";
    note.textContent = t("bars.note." + mod);
    barsList.appendChild(note);
  }
  document.querySelectorAll(".tab[data-mod]").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll(".tab[data-mod]").forEach(function (x) {
        x.classList.toggle("is-active", x === b);
      });
      renderBars(b.getAttribute("data-mod"));
    });
  });

  /* ---------- minis ---------- */
  var minis = document.getElementById("minis");
  (function renderMinis() {
    if (!minis) return;
    minis.innerHTML = "";
    REC.forEach(function (m) {
      var el = document.createElement("div");
      el.className = "mini";
      el.innerHTML = '<div class="mini__t">' + m[0] + "</div>" + m[2].map(function (g) {
        var row = function (name, v, ours) { return '<div class="bar' + (ours ? " bar--ours" : "") + (v >= Math.max(g[1], g[2]) ? " bar--best" : "") + '"><span class="bar__name">' + name + '</span><span class="bar__track"><span class="bar__fill" data-w="' + (v / m[1]) * 100 + '"></span></span><span class="bar__v">' + v.toFixed(3) + "</span></div>"; };
        return '<div class="mini__g"><span class="mini__k">' + g[0] + "</span>" + row("BHA", g[1], true) + row(g[3], g[2], false) + "</div>";
      }).join("");
      minis.appendChild(el);
    });
  })();
  function fillMinis() {
    if (!minis) return;
    minis.querySelectorAll(".bar__fill").forEach(function (f) {
      f.style.width = f.getAttribute("data-w") + "%";
    });
  }


  /* ---------- insights ---------- */
  (function insights() {
    var T = ["OpenCLIP", "DFN-6", "MAE-18", "DINOv2-12"];
    // L1: brain–image cosine, raw vs adapted (Fig. concept (a))
    var ALIGN = { raw: [0.204, 0.256, 0.041, 0.050], adapted: [0.399, 0.611, 0.545, 0.474], shared: 0.624 };
    var ab = document.getElementById("align-bars");
    function renderAlign(mode) {
      if (!ab) return;
      if (!ab.children.length) {
        T.concat(["Shared"]).forEach(function (n, i) {
          var el = document.createElement("div");
          el.className = "bar" + (i === 4 ? " bar--shared" : "");
          el.innerHTML = '<span class="bar__name">' + n + '</span><span class="bar__track"><span class="bar__fill"></span></span><span class="bar__v">0.00</span>';
          ab.appendChild(el);
        });
      }
      [].forEach.call(ab.children, function (el, i) {
        var v = i === 4 ? ALIGN.shared : ALIGN[mode][i];
        el.querySelector(".bar__fill").style.width = (v / 0.7) * 100 + "%";
        el.querySelector(".bar__v").textContent = v.toFixed(3);
      });
    }
    document.querySelectorAll(".seg__btn[data-align]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".seg__btn[data-align]").forEach(function (x) { x.classList.toggle("is-active", x === b); });
        renderAlign(b.getAttribute("data-align"));
      });
    });
    renderAlign("raw");

    // L2: RSM correlations (Fig. rsa (c))
    var N = T.concat(["Shared"]);
    var VFM = [[1, .334, .069, .191, .349], [.334, 1, .311, .490, .704], [.069, .311, 1, .379, .249], [.191, .490, .379, 1, .363], [.349, .704, .249, .363, 1]];
    var BHA = [[1, .839, .736, .748, .868], [.839, 1, .768, .793, .895], [.736, .768, 1, .911, .712], [.748, .793, .911, 1, .718], [.868, .895, .712, .718, 1]];
    var heat = document.getElementById("rsm"), note = document.getElementById("rsm-note");
    function col(v) { // -1..1 -> blue..green..yellow (viridis-ish)
      var p = Math.max(0, Math.min(1, (v + 1) / 2));
      var stops = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]];
      var x = p * (stops.length - 1), i = Math.floor(x), f = x - i, a = stops[i], b = stops[Math.min(i + 1, stops.length - 1)];
      return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * f) + "," + Math.round(a[1] + (b[1] - a[1]) * f) + "," + Math.round(a[2] + (b[2] - a[2]) * f) + ")";
    }
    function renderHeat(mode) {
      if (!heat) return;
      var M = mode === "bha" ? BHA : VFM;
      if (!heat.children.length) {
        heat.appendChild(document.createElement("div"));
        N.forEach(function (n) { var d = document.createElement("div"); d.className = "heat__top"; d.textContent = n; heat.appendChild(d); });
        N.forEach(function (n, i) {
          var l = document.createElement("div"); l.className = "heat__lab"; l.textContent = n; heat.appendChild(l);
          N.forEach(function (m, j) {
            var c = document.createElement("div"); c.className = "heat__cell"; c.dataset.i = i; c.dataset.j = j;
            c.addEventListener("mouseenter", function () {
              if (i === j) { note.textContent = n; return; }
              note.textContent = n + " vs " + m + ": r = " + VFM[i][j].toFixed(2) + " " + t("ins.l2.asAI") + " → " + BHA[i][j].toFixed(2) + " " + t("ins.l2.viaBrain");
            });
            heat.appendChild(c);
          });
        });
      }
      heat.querySelectorAll(".heat__cell").forEach(function (c) {
        var v = M[c.dataset.i][c.dataset.j];
        c.style.background = col(v);
        c.textContent = v.toFixed(2);
        c.style.color = v > 0.6 ? "#0b1020" : "#fff";
      });
    }
    document.querySelectorAll(".seg__btn[data-rsm]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".seg__btn[data-rsm]").forEach(function (x) { x.classList.toggle("is-active", x === b); });
        renderHeat(b.getAttribute("data-rsm"));
      });
    });
    renderHeat("vfm");

    // L3: occlusion attribution maps, drawn natively from the ten-participant means
    var IM = ["bonnet", "snowshoe", "gondola", "boat", "recorder", "bok_choy", "ostrich", "goose", "pocketknife", "chime"], GROUPS = ["openclip", "dfn", "mae", "dinov2l", "shared_fusion"];
    var GLAB = { openclip: "OpenCLIP", dfn: "DFN-6", mae: "MAE-18", dinov2l: "DINOv2-12", shared_fusion: "ins.l3.shared" };
    var picks = document.getElementById("attr-picks"), row = document.getElementById("attr-row"), ATTR = null, curAttr = "bonnet";
    function divColor(v) { // -1..1 -> blue..white..red
      var a = Math.abs(v), r, g, b;
      if (v >= 0) { r = 255; g = Math.round(255 - a * 215); b = Math.round(255 - a * 230); }
      else { r = Math.round(255 - a * 215); g = Math.round(255 - a * 160); b = 255; }
      return "rgb(" + r + "," + g + "," + b + ")";
    }
    function drawMap(cv, m) { // within-map signed percentile colouring, as in the manuscript
      var n = m.length, ctx = cv.getContext("2d"), flat = [];
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) flat.push(Math.abs(m[i][j]));
      var sorted = flat.slice().sort(function (a, b) { return a - b; });
      var rank = function (v) { var lo = 0, hi = sorted.length; while (lo < hi) { var mid = (lo + hi) >> 1; if (sorted[mid] < v) lo = mid + 1; else hi = mid; } return lo / (sorted.length - 1); };
      var cell = cv.width / n;
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) { var v = m[y][x]; ctx.fillStyle = divColor((v < 0 ? -1 : 1) * rank(Math.abs(v))); ctx.fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5); }
    }
    function renderAttr(id) {
      if (!row || !ATTR) return;
      curAttr = id;
      row.innerHTML = '<div class="attr__tile"><img src="assets/insight/img/' + id + '.jpg" alt="' + id + '" loading="lazy"><span>' + t("ins.l3.seen") + "</span></div>";
      GROUPS.forEach(function (g, k) {
        var l = GLAB[g].indexOf("ins.") === 0 ? t(GLAB[g]) : GLAB[g];
        var d = document.createElement("div"); d.className = "attr__tile";
        var cv = document.createElement("canvas"); cv.width = 160; cv.height = 160; d.appendChild(cv);
        var sp = document.createElement("span"); sp.textContent = l; d.appendChild(sp);
        row.appendChild(d);
        drawMap(cv, ATTR[id].maps[ATTR[id].groups.indexOf(g)]);
      });
      picks.querySelectorAll(".attr__pick").forEach(function (p) { p.classList.toggle("is-active", p.dataset.id === id); });
    }
    if (picks) {
      IM.forEach(function (id) {
        var b = document.createElement("button"); b.type = "button"; b.className = "attr__pick"; b.dataset.id = id;
        b.innerHTML = '<img src="assets/insight/img/' + id + '.jpg" alt="' + id + '" loading="lazy">';
        b.addEventListener("click", function () { renderAttr(id); });
        picks.appendChild(b);
      });
      fetch("assets/insight/attribution_maps.json").then(function (r) { return r.json(); }).then(function (d) { ATTR = d; renderAttr("bonnet"); });
    }

    // L4: concept-selective units, native cards
    var UNITS = [
      { id: "905", concept: "ins.l4.clothing", imgs: [["suit", 0.076], ["gorilla", 0.067], ["chaps", 0.063], ["kneepad", 0.057], ["coat", 0.057]] },
      { id: "4610", concept: "ins.l4.dessert", imgs: [["dessert", 0.074], ["calamari", 0.069], ["omelet", 0.067], ["crepe", 0.065], ["pie", 0.064]] },
      { id: "504", concept: "ins.l4.animal", imgs: [["piglet", 0.069], ["lamb", 0.055], ["antelope", 0.047], ["cat", 0.047], ["pajamas", 0.046]] }
    ];
    var unitsEl = document.getElementById("units");
    function renderUnits() {
      if (!unitsEl) return;
      unitsEl.innerHTML = UNITS.map(function (u) {
        var mx = u.imgs[0][1];
        return '<div class="unit"><div class="unit__tag"><span class="unit__id">' + t("ins.l4.unit") + " " + u.id + '</span><span class="unit__concept">' + t(u.concept) + '</span><span class="unit__sub">' + t("ins.l4.top5") + '</span></div><div class="unit__imgs">' +
          u.imgs.map(function (x) { return '<div class="unit__img"><img src="assets/insight/img/' + x[0] + '.jpg" alt="' + x[0] + '" loading="lazy"><b>' + x[0].replace(/_/g, " ") + "<span> · " + x[1].toFixed(3) + '</span></b><i style="width:' + (x[1] / mx) * 100 + '%"></i></div>'; }).join("") + "</div></div>";
      }).join("");
    }
    renderUnits();
    var cb = document.getElementById("concept-bars");
    if (cb) {
      [["OpenCLIP", .612], ["DFN-6", .726], ["MAE-18", .796], ["DINOv2-12", .812], ["Shared", .814], ["shuffle", 0.0]].forEach(function (r) {
        var el = document.createElement("div"); el.className = "bar" + (r[0] === "Shared" ? " bar--shared" : "");
        el.innerHTML = '<span class="bar__name">' + r[0] + '</span><span class="bar__track"><span class="bar__fill" data-w="' + (r[1] / 0.9) * 100 + '"></span></span><span class="bar__v">' + r[1].toFixed(2) + "</span>";
        cb.appendChild(el);
      });
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (es, o) { es.forEach(function (e) { if (!e.isIntersecting) return; cb.querySelectorAll(".bar__fill").forEach(function (f) { f.style.width = f.getAttribute("data-w") + "%"; }); o.disconnect(); }); }, { threshold: 0.3 }).observe(cb);
      } else cb.querySelectorAll(".bar__fill").forEach(function (f) { f.style.width = f.getAttribute("data-w") + "%"; });
    }

    // L5: temporal masking curves, native SVG. EEG and MEG: 50 ms windows; MUA: the five 25 ms bins of the input.
    var TEMP = null, OCC = null, curDs = "eeg";
    var TCOL = { bha: "#ff3d81", shared_fusion: "#9fd0ff", dfn: "#f59e0b", openclip: "#2b5cff", mae: "#4ade80", dinov2l: "#c084fc" };
    var TLAB = { bha: "ins.l5.composed", shared_fusion: "ins.l3.shared", dfn: "DFN-6", openclip: "OpenCLIP", mae: "MAE-18", dinov2l: "DINOv2-12" };
    function tlab(e) { return TLAB[e].indexOf("ins.") === 0 ? t(TLAB[e]) : TLAB[e]; }
    function tchart(svg, D, key, sdKey, title, yLabel, chance) {
      if (!svg) return;
      var W = 520, H = 300, L = 42, R = 14, Tp = 30, B = 40;
      var xs = D.centers, xmax = D.xmax || 800, few = xs.length < 12;
      var ymax = 0;
      Object.keys(D.series).forEach(function (e) { D.series[e][key].forEach(function (v) { ymax = Math.max(ymax, v); }); });
      ymax = ymax <= 8 ? 8 : ymax <= 12 ? 12 : Math.ceil(ymax / 20) * 20;      // four equal steps with whole-number labels
      var X = function (v) { return L + (v / xmax) * (W - L - R); }, Y = function (v) { return Tp + (1 - v / ymax) * (H - Tp - B); };
      var s = '<text class="ttl" x="' + L + '" y="18">' + title + ' · ' + yLabel + "</text>";
      for (var g = 0; g <= ymax; g += ymax / 4) s += '<line class="ax" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(g) + '" y2="' + Y(g) + '"/><text class="tick" x="' + (L - 6) + '" y="' + (Y(g) + 4) + '" text-anchor="end">' + Math.round(g) + "</text>";
      (D.ticks || [0, 200, 400, 600, 800]).forEach(function (x) { s += '<text class="tick" x="' + X(x) + '" y="' + (H - B + 18) + '" text-anchor="middle">' + x + "</text>"; });
      s += '<text class="tick" x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end">' + t(D.xlabel || "ins.l5.x") + "</text>";
      (D.marks || [100, 220]).forEach(function (m) { s += '<line class="mark" x1="' + X(m) + '" x2="' + X(m) + '" y1="' + Tp + '" y2="' + (H - B) + '"/><text class="mlab" x="' + (X(m) + 4) + '" y="' + (Tp + 12) + '">' + m + " ms</text>"; });
      if (chance != null) s += '<line class="ax" style="stroke:rgba(255,255,255,.4);stroke-dasharray:2 3" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(chance) + '" y2="' + Y(chance) + '"/>';
      // band for composed output
      var b = D.series.bha, up = "", dn = "";
      xs.forEach(function (x, i) { up += (i ? "L" : "M") + X(x) + " " + Y(Math.min(ymax, b[key][i] + b[sdKey][i])) + " "; });
      for (var i = xs.length - 1; i >= 0; i--) dn += "L" + X(xs[i]) + " " + Y(Math.max(0, b[key][i] - b[sdKey][i])) + " ";
      s += '<path class="band" d="' + up + dn + 'Z" fill="' + TCOL.bha + '"/>';
      ["dinov2l", "mae", "openclip", "dfn", "shared_fusion", "bha"].forEach(function (e) {
        var d = "";
        xs.forEach(function (x, i) { d += (i ? "L" : "M") + X(x).toFixed(1) + " " + Y(Math.max(0, D.series[e][key][i])).toFixed(1) + " "; });
        s += '<path class="ln" d="' + d + '" stroke="' + TCOL[e] + '" stroke-width="' + (e === "bha" ? 2.6 : 1.6) + '" opacity="' + (e === "bha" || e === "dfn" ? 1 : 0.8) + '"/>';
        if (few) xs.forEach(function (x, i) { s += '<circle cx="' + X(x).toFixed(1) + '" cy="' + Y(Math.max(0, D.series[e][key][i])).toFixed(1) + '" r="' + (e === "bha" ? 3.6 : 2.6) + '" fill="' + TCOL[e] + '"/>'; });
      });
      svg.innerHTML = s;
    }
    function renderTemporal() {
      var D = curDs === "mua" ? (OCC && OCC.mua.time) : (TEMP && TEMP[curDs]);
      if (!D) return;
      var w = curDs === "mua" ? "25" : "50";
      tchart(document.getElementById("tchart-del"), D, "del", "delSd", t("ins.l5.delete").replace("50", w), t("ins.l5.pp"), null);
      tchart(document.getElementById("tchart-keep"), D, "keep", "keepSd", t("ins.l5.keep").replace("50", w), t("ins.l5.top1"), D.chance == null ? 0.5 : D.chance);
      var lg = document.getElementById("tlegend");
      if (lg) lg.innerHTML = ["bha", "shared_fusion", "dfn", "openclip", "mae", "dinov2l"].map(function (e) { return '<span><i style="background:' + TCOL[e] + '"></i>' + tlab(e) + "</span>"; }).join("");
      var note = document.getElementById("tnote");
      if (note) note.textContent = t(curDs === "mua" ? "ins.l5.note.mua" : "ins.l5.note");
    }
    fetch("assets/insight/temporal.json").then(function (r) { return r.json(); }).then(function (d) { TEMP = d; renderTemporal(); });
    document.querySelectorAll(".seg__btn[data-temporal]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".seg__btn[data-temporal]").forEach(function (x) { x.classList.toggle("is-active", x === b); });
        curDs = b.getAttribute("data-temporal"); renderTemporal();
      });
    });

    // L6: which part of cortex the frozen model reads (areas of the MUA arrays, regions of the fMRI voxels)
    var occ = document.getElementById("occ"), occNote = document.getElementById("occ-note"), curOcc = "fmri";
    function occBar(v, rand, cls) {
      return '<span class="occ__bar' + (cls ? " " + cls : "") + '"><span class="occ__track"><span class="occ__fill" style="width:' + v + '%"></span>' +
        (rand == null ? "" : '<i class="occ__rand" style="left:' + rand + '%" title="' + t("ins.w.rand") + " " + rand.toFixed(1) + '%"></i>') + '</span><b>' + v.toFixed(1) + "</b></span>";
    }
    function renderOcc() {
      if (!occ || !OCC) return;
      var s = '<div class="occ__head"><span></span><span>' + t("ins.w.keep") + "</span><span>" + t("ins.w.del") + "</span></div>";
      if (curOcc === "mua") {
        OCC.mua.areas.forEach(function (g) {
          s += '<div class="occ__group">' + t("ins.w.monkey") + " " + g.animal + '<em>' + t("ins.w.full") + " " + g.full.toFixed(1) + "%</em></div>";
          g.rows.forEach(function (r) {
            s += '<div class="occ__row"><span class="occ__name">' + r.a + "<small>" + r.n + " " + t("ins.w.sites") + "</small></span>" + occBar(r.keep, null) + occBar(r.del, null, "occ__bar--del") + "</div>";
          });
        });
      } else {
        var F = OCC.fmri;
        s += '<div class="occ__group">' + t("ins.w.people") + '<em>' + t("ins.w.full") + " " + F.full.toFixed(1) + "%</em></div>";
        F.rows.forEach(function (r) {
          s += '<div class="occ__row"><span class="occ__name">' + t("ins.w.r." + r.r) + "<small>" + Math.round(r.share * 100) + "% " + t("ins.w.vox") + "</small></span>" + occBar(r.keep, r.keepRand) + occBar(r.del, r.delRand, "occ__bar--del") + "</div>";
        });
        s += '<div class="occ__key"><i class="occ__rand"></i>' + t("ins.w.rand") + "</div>";
      }
      occ.innerHTML = s;
      if (occNote) occNote.textContent = t("ins.w.note." + curOcc);
    }
    // L7: what every expert keeps of its own accuracy when one part of cortex is deleted
    var oe = document.getElementById("occ-exp"), oeNote = document.getElementById("occ-exp-note"), curExp = "fmri";
    function renderExp() {
      if (!oe || !OCC || !OCC[curExp]) return;
      var E = OCC[curExp].experts, s = '<div class="heat__corner">' + t("ins.e.without") + "</div>";
      E.cols.forEach(function (c) { s += '<div class="heat__top">' + (curExp === "fmri" ? t("ins.w.r." + c) : c) + "</div>"; });
      var lo = 100; E.rows.forEach(function (r) { r.left.forEach(function (v) { lo = Math.min(lo, v); }); });
      ["openclip", "dfn", "mae", "dinov2l", "shared_fusion", "bha"].forEach(function (e) {
        var r = E.rows.filter(function (x) { return x.e === e; })[0];
        s += '<div class="heat__lab">' + tlab(e) + "<small>" + r.full.toFixed(1) + "%</small></div>";
        r.left.forEach(function (v) {
          var p = (v - lo) / (100 - lo);                       // darkest cell = the largest loss in this table
          s += '<div class="heat__cell" style="background:' + col(2 * p - 1) + ";color:" + (p > 0.6 ? "#0b1020" : "#fff") + '">' + Math.round(v) + "%</div>";
        });
      });
      oe.innerHTML = s;
      if (oeNote) oeNote.textContent = t("ins.e.note." + curExp);
    }
    document.querySelectorAll(".seg__btn[data-exp]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".seg__btn[data-exp]").forEach(function (x) { x.classList.toggle("is-active", x === b); });
        curExp = b.getAttribute("data-exp"); renderExp();
      });
    });
    fetch("assets/insight/occlusion.json").then(function (r) { return r.json(); }).then(function (d) { OCC = d; renderOcc(); renderExp(); renderTemporal(); });
    document.querySelectorAll(".seg__btn[data-where]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".seg__btn[data-where]").forEach(function (x) { x.classList.toggle("is-active", x === b); });
        curOcc = b.getAttribute("data-where"); renderOcc();
      });
    });

    if (I18N && I18N.onChange) I18N.onChange(function () { renderAttr(curAttr); renderUnits(); renderTemporal(); renderOcc(); renderExp(); });
  })();

  /* ---------- project page: gallery of the four recordings ---------- */
  (function () {
    var tg = document.getElementById("tg");
    if (!tg) return;
    var tabs = tg.querySelectorAll(".tg__tab"), panels = tg.querySelectorAll(".tg__panel"), cur = 0, auto = false;
    // replay the reveal of the decoded row; the seen row is never animated (see paper.css).
    // The class comes off once it is over, so the finished state never depends on an animation's fill.
    function play(p) {
      p.classList.remove("is-wait", "is-play"); void p.offsetWidth; p.classList.add("is-play");
      clearTimeout(p._tgEnd); p._tgEnd = setTimeout(function () { p.classList.remove("is-play"); }, 2600);
    }
    // A decoded tile marked data-steps has a strip of four earlier states of the same sample: the latent
    // predicted from the recording, the noised start, and the generator's estimate of the image after its first and second step.
    // They are stacked over the final picture, and while the recording is up all of its tiles go through
    // them together, state by state, again and again (paper.css). The panel is marked is-steps only when
    // all of its strips are in, so every tile starts on the same frame; until then, and for a tile
    // without a strip, the tile keeps the plain unveiling.
    var narrow = window.matchMedia && window.matchMedia("(max-width: 760px)").matches;
    function steps(p, done) {
      var cells = p._tgStepsAsked ? [] : Array.prototype.filter.call(p.querySelectorAll(".tg__cell[data-steps]"), function (c) { return !narrow || Array.prototype.indexOf.call(c.parentNode.children, c) < 4; });
      p._tgStepsAsked = true;
      var left = cells.length, ready = [];
      if (!left) { if (done) done(); return; }
      function one() {
        if (--left) return;
        // the latent is the top layer, the estimate after the second step the bottom one
        ready.forEach(function (r) {
          for (var k = 3; k >= 0; k--) {
            var l = document.createElement("i");
            l.className = "tg__st"; l.setAttribute("aria-hidden", "true");
            l.setAttribute("data-k", k); l.style.setProperty("--k", k); l.style.backgroundImage = 'url("' + r[1] + '")';
            r[0].appendChild(l);
          }
          r[0].classList.add("has-steps");
        });
        if (ready.length) { p.classList.add("is-steps"); if (p === panels[cur] && p.classList.contains("is-active")) tabs[cur].classList.add("is-run"); }
        if (done) done();
      }
      cells.forEach(function (c) {
        var src = c.querySelector("img").getAttribute("src").replace(/_gen0\.jpg$/, "_steps.jpg"), pre = new Image();
        pre.onload = function () { ready.push([c, src]); one(); };
        pre.onerror = one;
        pre.src = src;
      });
    }
    function show(i, anim) {
      var prev = cur, move = anim && !reduced;
      cur = i;
      tabs.forEach(function (b, k) {
        b.classList.toggle("is-active", k === i); b.setAttribute("aria-selected", k === i ? "true" : "false");
        // is-run: this recording replays its steps, so the tab's clock runs in step with the replay (paper.css)
        b.classList.toggle("is-run", k === i && panels[i].classList.contains("is-steps"));
      });
      panels.forEach(function (p, k) {
        clearTimeout(p._tgLeave); p.classList.remove("is-leave");
        if (k === i) { p.hidden = false; p.classList.add("is-active"); return; }
        clearTimeout(p._tgSwap); p.classList.remove("is-active", "is-play", "is-pick", "is-swap");
        // the recording being left dissolves over the one coming up, as one state dissolves into the next (paper.css)
        if (move && k === prev) { p.classList.add("is-leave"); p._tgLeave = setTimeout(function () { p.hidden = true; p.classList.remove("is-leave"); }, 280); }
        else p.hidden = true;
      });
      if (!move) return;
      var p = panels[i];
      // A recording that replays its steps comes up already on its first state, under the one dissolving away,
      // so the change is one more beat of the replay. Without step strips it keeps the plain unveiling.
      if (i !== prev && p.classList.contains("is-steps")) {
        clearTimeout(p._tgEnd); p.classList.remove("is-wait", "is-play"); p.classList.add("is-swap");
        clearTimeout(p._tgSwap); p._tgSwap = setTimeout(function () { p.classList.remove("is-swap"); }, 330);
      } else play(p);
    }
    // The tour: each recording stays up for one full replay of its steps, then the next one comes up, round and
    // round. Picking a tab jumps there and the tour goes on from it. It waits while a pair is being pointed at
    // (with a mouse) or a tab has keyboard focus, and moves on when the replay in progress then ends.
    var canHover = window.matchMedia && window.matchMedia("(hover: hover)").matches;
    function held() {
      if (canHover && panels[cur].classList.contains("is-pick")) return true;
      var a = document.activeElement;
      try { return !!(a && a.matches && a.matches(".tg__tab:focus-visible")); } catch (e) { return false; }
    }
    function next() { if (auto && !held()) show((cur + 1) % tabs.length, true); }
    // the end of a replay: the latent layer of the first tile starts over
    tg.addEventListener("animationiteration", function (e) {
      if (e.animationName === "tg-st0" && e.target === panels[cur].querySelector('.tg__st[data-k="0"]')) next();
    });
    tabs.forEach(function (b, i) {
      // the fill of the active tab is the clock. A recording without step strips (not loaded yet) has no replay
      // to wait for: its tab fills once and the next recording comes up.
      var pr = document.createElement("i"); pr.className = "tg__prog"; pr.setAttribute("aria-hidden", "true"); b.appendChild(pr);
      pr.addEventListener("animationend", function () {
        if (!auto || i !== cur) return;
        if (held()) { pr.style.animation = "none"; void pr.offsetWidth; pr.style.animation = ""; return; }
        next();
      });
      b.addEventListener("click", function () { show(i, true); });
      b.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = (i + d + tabs.length) % tabs.length; show(n, true); tabs[n].focus();
      });
    });
    // point at a tile: its pair (seen above, decoded below) lifts; the other tiles keep replaying
    panels.forEach(function (p) {
      var rows = p.querySelectorAll(".tg__row");
      function clear() { p.classList.remove("is-pick"); tg.classList.remove("is-hold"); p.querySelectorAll(".is-hot").forEach(function (c) { c.classList.remove("is-hot"); }); }
      p.addEventListener("mouseover", function (e) {
        var cell = e.target.closest ? e.target.closest(".tg__cell") : null;
        if (!cell) return;
        var k = Array.prototype.indexOf.call(cell.parentNode.children, cell);
        if (cell.classList.contains("is-hot")) return;
        clear(); p.classList.add("is-pick"); if (canHover) tg.classList.add("is-hold");
        rows.forEach(function (r) { if (r.children[k]) r.children[k].classList.add("is-hot"); });
      });
      p.addEventListener("mouseleave", clear);
    });
    function preload() {
      // the other recordings' pictures are fetched and decoded now, so a tab never opens on empty tiles
      tg.querySelectorAll('img[loading="lazy"]').forEach(function (im) { im.loading = "eager"; if (im.decode) im.decode().catch(function () {}); });
      if (!reduced) panels.forEach(function (p) { steps(p); });
    }
    if (reduced) { window.addEventListener("load", preload); return; }
    if (tg.querySelector(".tg__cell[data-steps]")) tg.classList.add("tg--steps");
    // first view: the seen row shows as it loads; the decoded row waits for its pictures and step strips, then starts
    var first = panels[0], imgs = first.querySelectorAll(".tg__row--out img"), left = imgs.length + 1, started = false;
    first.classList.add("is-wait");
    function start() { if (started) return; started = true; play(first); }
    steps(first, function () { if (!--left) start(); });
    imgs.forEach(function (im) {
      if (im.complete) { if (!--left) start(); return; }
      function one() { if (!--left) start(); }
      im.addEventListener("load", one); im.addEventListener("error", one);
    });
    setTimeout(start, 2200);
    // then fetch the other recordings and start the tour
    window.addEventListener("load", function () {
      preload();
      auto = true; tg.classList.add("tg--auto");
      if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { tg.classList.toggle("is-off", !es[0].isIntersecting); }).observe(tg);
    });
  })();

  /* ---------- figures that scroll sideways on a phone: fade the edge while there is more to see ---------- */
  (function () {
    var boxes = document.querySelectorAll(".ptab__scroll");
    if (!boxes.length) return;
    function mark(b) { b.classList.toggle("is-more", b.scrollWidth - b.clientWidth - b.scrollLeft > 6); }
    function all() { boxes.forEach(mark); }
    boxes.forEach(function (b) { b.addEventListener("scroll", function () { mark(b); }, { passive: true }); });
    window.addEventListener("resize", all); window.addEventListener("load", all);
    document.querySelectorAll("details.more").forEach(function (d) { d.addEventListener("toggle", all); });
    all();
  })();

  /* ---------- copy BibTeX ---------- */
  var copyBtn = document.getElementById("cite-copy"), bib = document.getElementById("cite-bib");
  if (copyBtn && bib) {
    copyBtn.addEventListener("click", function () {
      var text = bib.textContent.replace(/\n\s{12}/g, " ");
      function done() {
        copyBtn.textContent = t("paper.copied");
        copyBtn.classList.add("is-done");
        setTimeout(function () { copyBtn.textContent = t("paper.copy"); copyBtn.classList.remove("is-done"); }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
      else {
        var r = document.createRange(); r.selectNodeContents(bib);
        var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        try { document.execCommand("copy"); done(); } catch (e) {}
        s.removeAllRanges();
      }
    });
  }

  /* ---------- i18n re-render ---------- */
  if (I18N && I18N.onChange) {
    I18N.onChange(function () {
      buildWall();
      var shown = MODS[demoMod].items[demoIdx];
      if (subEl && shown) subEl.textContent = subText(demoMod, shown);
      paintSig();
      if (barsList && barsList.children.length) renderBars(currentMod);
    });
  }
  // Front page: the timing figure, drawn from the same data as the technical report (Fig. 19), so its two
  // datasets can be switched. 50 ms windows, 10 ms stride; left, Top-1 lost when a window is deleted; right,
  // Top-1 when only that window is kept.
  (function paperTime() {
    var box = document.getElementById("ptime");
    if (!box) return;
    var DATA = null, cur = "eeg";
    var COL = { bha: "#2b5cff", shared_fusion: "#7c3aed", dfn: "#f59e0b", openclip: "#06c7f1", mae: "#16a34a", dinov2l: "#ff3d81" };
    var LAB = { bha: "ins.l5.composed", shared_fusion: "ins.l3.shared", dfn: "DFN-6", openclip: "OpenCLIP", mae: "MAE-18", dinov2l: "DINOv2-12" };
    function lab(e) { return LAB[e].indexOf("ins.") === 0 ? t(LAB[e]) : LAB[e]; }
    function chart(svg, D, key, sdKey, title, chance) {
      if (!svg) return;
      var W = 520, H = 300, L = 42, R = 14, Tp = 30, B = 40, xs = D.centers, xmax = 800, ymax = 0;
      Object.keys(D.series).forEach(function (e) { D.series[e][key].forEach(function (v) { ymax = Math.max(ymax, v); }); });
      ymax = ymax <= 8 ? 8 : ymax <= 12 ? 12 : Math.ceil(ymax / 20) * 20;      // four equal steps with whole-number labels
      var X = function (v) { return L + (v / xmax) * (W - L - R); }, Y = function (v) { return Tp + (1 - v / ymax) * (H - Tp - B); };
      var s = '<text class="ttl" x="' + L + '" y="18">' + title + "</text>";
      for (var g = 0; g <= ymax; g += ymax / 4) s += '<line class="ax" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(g) + '" y2="' + Y(g) + '"/><text class="tick" x="' + (L - 6) + '" y="' + (Y(g) + 4) + '" text-anchor="end">' + Math.round(g) + "</text>";
      [0, 200, 400, 600, 800].forEach(function (x) { s += '<text class="tick" x="' + X(x) + '" y="' + (H - B + 18) + '" text-anchor="middle">' + x + "</text>"; });
      s += '<text class="tick" x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end">' + t("ins.l5.x") + "</text>";
      [100, 220].forEach(function (m) { s += '<line class="mark" x1="' + X(m) + '" x2="' + X(m) + '" y1="' + Tp + '" y2="' + (H - B) + '"/><text class="mlab" x="' + (X(m) + 4) + '" y="' + (Tp + 12) + '">' + m + " ms</text>"; });
      if (chance != null) s += '<line class="chance" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(chance) + '" y2="' + Y(chance) + '"/>';
      var b = D.series.bha, up = "", dn = "";
      xs.forEach(function (x, i) { up += (i ? "L" : "M") + X(x).toFixed(1) + " " + Y(Math.min(ymax, b[key][i] + b[sdKey][i])).toFixed(1) + " "; });
      for (var i = xs.length - 1; i >= 0; i--) dn += "L" + X(xs[i]).toFixed(1) + " " + Y(Math.max(0, b[key][i] - b[sdKey][i])).toFixed(1) + " ";
      s += '<path class="band" d="' + up + dn + 'Z" fill="' + COL.bha + '"/>';
      ["dinov2l", "mae", "openclip", "dfn", "shared_fusion", "bha"].forEach(function (e) {
        var d = "";
        xs.forEach(function (x, i) { d += (i ? "L" : "M") + X(x).toFixed(1) + " " + Y(Math.max(0, D.series[e][key][i])).toFixed(1) + " "; });
        s += '<path class="ln" d="' + d + '" stroke="' + COL[e] + '" stroke-width="' + (e === "bha" ? 2.6 : 1.5) + '" opacity="' + (e === "bha" ? 1 : 0.8) + '"/>';
      });
      svg.innerHTML = s;
    }
    function render() {
      var D = DATA && DATA[cur];
      if (!D) return;
      chart(document.getElementById("ptime-del"), D, "del", "delSd", t("ins.l5.delete") + " · " + t("ins.l5.pp"), null);
      chart(document.getElementById("ptime-keep"), D, "keep", "keepSd", t("ins.l5.keep") + " · " + t("ins.l5.top1"), 0.5);
      var lg = document.getElementById("ptime-legend");
      if (lg) lg.innerHTML = ["bha", "shared_fusion", "dfn", "openclip", "mae", "dinov2l"].map(function (e) { return '<span><i style="background:' + COL[e] + '"></i>' + lab(e) + "</span>"; }).join("");
    }
    var tabs = [].slice.call(box.querySelectorAll(".ptime__tab"));
    tabs.forEach(function (b) {
      b.addEventListener("click", function () {
        cur = b.getAttribute("data-ptime");
        tabs.forEach(function (x) { var on = x === b; x.classList.toggle("is-active", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
        render();
      });
    });
    fetch("assets/insight/temporal.json").then(function (r) { return r.json(); }).then(function (d) { DATA = d; render(); }).catch(function () { box.classList.add("is-static"); });
    if (I18N && I18N.onChange) I18N.onChange(render);
  })();
})();
