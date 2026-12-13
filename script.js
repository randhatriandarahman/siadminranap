(() => {
const $ = s => document.querySelector(s);
const NAMES = ["Budi","Siti","Andi","Rina","Joko","Dewi","Agus","Maya","Fajar","Lestari","Rizky","Wulan","Yusuf","Intan","Hendra","Nur"];
const DX = ["Kecelakaan lalu lintas","Demam berdarah","Gagal jantung","Pneumonia","Stroke ringan","Usus buntu","Diabetes komplikasi","Patah tulang"];
const CAP = { VIP: 2, "1": 4, "2": 6, "3": 8 };
const LABEL = { VIP: "VIP", "1": "Kelas 1", "2": "Kelas 2", "3": "Kelas 3" };
const BEST_KEY = "siAdminRawatInapBest";
let S, timer, muted = false, hold = null, ac;

const rnd = a => a[Math.floor(Math.random() * a.length)];
const free = k => CAP[k] - S.occ[k];

function beep(f = 600, d = .1, type = "sine") {
  if (muted) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f; g.gain.value = .08;
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
  } catch (e) {}
}
const good = () => { beep(660, .08); setTimeout(() => beep(880, .12), 90); };
const bad = () => beep(180, .25, "square");

function toast(msg, kind = "") {
  const t = $("#toast");
  t.textContent = msg; t.className = "toast show " + kind;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.className = "toast", 1800);
}

function newGame() {
  S = { score: 0, hearts: 3, level: 1, served: 0, combo: 0, q: [], step: 0, no: 0, spawn: 0,
        occ: { VIP: 1, "1": 2, "2": 3, "3": 4 }, over: false };
  $("#overlay").classList.add("hide");
  addPatient(); render();
  clearInterval(timer); timer = setInterval(tick, 250);
}

function addPatient() {
  const bpjs = Math.random() < .6;
  const hak = rnd(["1", "2", "3", "3"]);
  const docs = ["Surat pengantar IGD", "KTP keluarga"];
  if (bpjs) docs.push("Kartu BPJS");
  const missing = Math.random() < .3 ? rnd(docs) : null;
  const max = Math.max(35, 75 - S.level * 5);
  S.no++;
  S.q.push({
    no: "A" + String(S.no).padStart(2, "0"), name: rnd(NAMES) + " " + rnd(NAMES), dx: rnd(DX), bpjs,
    target: bpjs ? hak : rnd(["VIP", "1", "2", "3"]), docs, missing, fixed: false,
    pat: max, max
  });
}

function tick() {
  if (S.over) return;
  S.spawn += .25;
  const gap = Math.max(5, 13 - S.level);
  if (S.spawn >= gap && S.q.length < 5) { S.spawn = 0; addPatient(); render(); }
  // pasien lama pulang, kamar kosong
  if (Math.random() < .02) {
    const k = rnd(Object.keys(CAP).filter(x => S.occ[x] > 0));
    if (k) { S.occ[k]--; renderRooms(); }
  }
  for (let i = S.q.length - 1; i >= 0; i--) {
    const p = S.q[i];
    p.pat -= .25;
    if (p.pat <= 0) {
      S.q.splice(i, 1); S.hearts--; S.combo = 0; bad();
      toast(p.name + " pergi karena menunggu terlalu lama", "bad");
      if (i === 0) S.step = 0;
      if (S.hearts <= 0) return gameOver();
      render();
    }
  }
  if (!S.q.length) { addPatient(); render(); }
  updateBars();
}

function pctClass(p) { const r = p.pat / p.max; return r < .25 ? "low" : r < .55 ? "mid" : ""; }
function updateBars() {
  document.querySelectorAll("[data-bar]").forEach(el => {
    const p = S.q[+el.dataset.bar]; if (!p) return;
    el.style.width = Math.max(0, p.pat / p.max * 100) + "%";
    el.className = pctClass(p);
  });
}

function mistake(msg) {
  const p = S.q[0];
  S.combo = 0; S.score = Math.max(0, S.score - 20); p.pat = Math.max(1, p.pat - 8);
  bad(); toast(msg, "bad"); render();
}

function render() {
  $("#score").textContent = S.score; $("#level").textContent = S.level; $("#combo").textContent = S.combo;
  $("#hearts").textContent = "❤️".repeat(Math.max(0, S.hearts)) + "🖤".repeat(Math.max(0, 3 - S.hearts));
  $("#queue").innerHTML = S.q.map((p, i) =>
    `<div class="ticket ${i === 0 ? "now" : ""}"><small>Antrean</small><strong>${p.no}</strong>
     <div class="bar"><i data-bar="${i}"></i></div></div>`).join("") || '<p class="empty">Belum ada antrean.</p>';
  renderRooms(); renderDesk(); updateBars();
}

function renderRooms() {
  $("#rooms").innerHTML = Object.keys(CAP).map(k =>
    `<div class="room"><b>${LABEL[k]}</b><small>${free(k)} dari ${CAP[k]} kosong</small>
     <div class="beds">${Array.from({ length: CAP[k] }, (_, i) => `<span class="bed ${i < S.occ[k] ? "used" : ""}"></span>`).join("")}</div></div>`).join("");
}

function renderDesk() {
  const p = S.q[0]; const card = $("#card"), panel = $("#panel");
  if (!p) { card.innerHTML = ""; panel.innerHTML = ""; return; }
  card.classList.remove("enter"); void card.offsetWidth; card.classList.add("enter");
  card.innerHTML = `<h3>${p.name}</h3>
    <span class="tag ${p.bpjs ? "bpjs" : "umum"}">${p.bpjs ? "Pasien BPJS" : "Pasien umum"}</span>
    <p>Dari IGD · ${p.dx}</p>
    <p>${p.bpjs ? "Hak rawat: " + LABEL[p.target] : "Keluarga meminta: " + LABEL[p.target] + " (bayar pribadi)"}</p>
    <ul class="docs">${p.docs.map(d => `<li class="${d === p.missing && !p.fixed ? "miss" : ""}">${d === p.missing && !p.fixed ? "❌" : "✅"} ${d}${d === p.missing && !p.fixed ? " (tidak ada)" : ""}</li>`).join("")}</ul>`;
  if (S.step === 0) {
    panel.innerHTML = `<h3>1. Periksa berkas</h3><p class="hint">Berkas tidak lengkap? Minta keluarga melengkapi dulu.</p>
      <button class="btn" id="b-ask">Minta lengkapi berkas</button>
      <button class="btn primary" id="b-ok">Berkas lengkap, lanjut</button>`;
    $("#b-ask").onclick = () => {
      if (p.missing && !p.fixed) { p.fixed = true; p.pat -= 4; good(); toast("Keluarga melengkapi berkas", "good"); render(); }
      else mistake("Berkas sudah lengkap, jangan menunda keluarga");
    };
    $("#b-ok").onclick = () => {
      if (p.missing && !p.fixed) mistake("Berkas belum lengkap");
      else { S.step = 1; good(); render(); }
    };
  } else if (S.step === 1) {
    if (free(p.target) === 0) { S.occ[p.target]--; toast("Ada pasien pulang, " + LABEL[p.target] + " tersedia", "good"); }
    panel.innerHTML = `<h3>2. Pilih kelas kamar</h3><p class="hint">${p.bpjs ? "Sesuaikan dengan hak kelas BPJS." : "Sesuaikan dengan permintaan keluarga."}</p>
      <div class="opts">${Object.keys(CAP).map(k => `<button class="btn" data-k="${k}" ${free(k) === 0 ? "disabled" : ""}>${LABEL[k]}<br><small>${free(k)} kosong</small></button>`).join("")}</div>`;
    panel.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
      if (b.dataset.k === p.target) { S.step = 2; good(); render(); }
      else mistake("Kelas kamar tidak sesuai");
    });
  } else {
    panel.innerHTML = `<h3>3. Sidik jari</h3><p class="hint">${p.bpjs ? "Pasien BPJS: tahan jari di sensor sampai penuh." : "Cek jenis pasien sebelum scan."}</p>
      <div class="scan" id="scan"><span>☝️</span></div>
      <button class="btn" id="b-skip">Pasien umum, lewati scan</button>`;
    setupScan(p);
    $("#b-skip").onclick = () => p.bpjs ? mistake("Pasien BPJS wajib scan sidik jari") : finish(p);
  }
}

function setupScan(p) {
  const el = $("#scan"); let start = 0, raf;
  const step = () => {
    const v = Math.min(1, (performance.now() - start) / 1200);
    el.style.setProperty("--p", v * 100 + "%");
    if (v >= 1) return done();
    raf = requestAnimationFrame(step);
  };
  const stop = () => { cancelAnimationFrame(raf); start = 0; el.style.setProperty("--p", "0%"); };
  const done = () => {
    stop();
    if (!p.bpjs) return mistake("Pasien umum tidak perlu scan sidik jari");
    if (Math.random() < .2) {
      el.classList.add("fail"); bad(); toast("Jari basah, scan gagal. Ulangi", "bad");
      setTimeout(() => el.classList.remove("fail"), 350); return;
    }
    finish(p);
  };
  el.addEventListener("pointerdown", e => { e.preventDefault(); start = performance.now(); beep(400, .05); raf = requestAnimationFrame(step); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(ev => el.addEventListener(ev, () => start && stop()));
}

function finish(p) {
  const bonus = Math.round(p.pat / p.max * 60);
  S.combo++; S.served++;
  const gain = 100 + bonus + S.combo * 10;
  S.score += gain; S.occ[p.target] = Math.min(CAP[p.target], S.occ[p.target] + 1);
  S.q.shift(); S.step = 0; good();
  toast(`${p.name} masuk ${LABEL[p.target]} +${gain}`, "good");
  if (S.served % 5 === 0) { S.level++; toast("Level " + S.level + ": antrean makin ramai!", "good"); }
  if (!S.q.length) addPatient();
  render();
}

function gameOver() {
  S.over = true; clearInterval(timer);
  const best = Math.max(S.score, +localStorage.getItem(BEST_KEY) || 0);
  try { localStorage.setItem(BEST_KEY, best); } catch (e) {}
  $("#ovTitle").textContent = "Shift selesai";
  $("#ovText").textContent = `Skor ${S.score} · ${S.served} pasien terdaftar · Level ${S.level}`;
  $("#ovBest").textContent = "Skor terbaik: " + best;
  $("#start").textContent = "Main lagi";
  $("#overlay").classList.remove("hide");
}

$("#start").onclick = newGame;
$("#mute").onclick = e => { muted = !muted; e.target.textContent = muted ? "🔇" : "🔊"; };
try { const b = localStorage.getItem(BEST_KEY); if (b) $("#ovBest").textContent = "Skor terbaik: " + b; } catch (e) {}
})();
