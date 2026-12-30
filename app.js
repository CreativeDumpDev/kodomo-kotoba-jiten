{
const $ = (id) => document.getElementById(id), app = $("app");
const store = { get(k) { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : [] } catch { return [] } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } };
const find = makeLookup(WORDS), byName = new Map();
const sameName = (d) => { const f = byName.get(plain(d.w)); return f && f !== d };
const keyOf = (d) => sameName(d) ? plain(d.w) + "（" + d.e + "）" : plain(d.w); // 同じ字で意味がちがう言葉は、英語をつけて見分ける
for (const d of WORDS) byName.set(keyOf(d), d);
let hist = store.get("jiten-hist").filter((w) => byName.has(w)), lacks = store.get("jiten-lack");
let state = "idle", run = 0, session = null, again = null;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const homeScreen = navigator.standalone === true;   // ホーム画面から開くと、iPadでは声の聞き取りが動かない
let micOk = !!SR && !homeScreen;
const HELP = /死にたい|しにたい|消えたい|きえたい|自殺|殺され|ころされ|(叩|たた|殴|なぐ)かれ|(殴|なぐ)られ/;

// ---- 画面 ----
function ruby(el, s = "") {
  el.textContent = ""; let at = 0;
  for (const m of s.matchAll(RUBY)) {
    const r = document.createElement("ruby"), t = document.createElement("rt");
    t.textContent = m[2]; r.append(m[1], t); el.append(s.slice(at, m.index), r); at = m.index + m[0].length;
  }
  el.append(s.slice(at));
}
const button = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.onclick = fn; return b };
function setState(s, msg) {
  state = s; const busy = s !== "idle";
  app.className = { hear: "hear", talk: "talk" }[s] || "";
  $("stat").textContent = msg || { idle: micOk ? "マイクをおして「○○って何？」と聞いてね" : homeScreen ? "声で聞くときは、Safariで開いてね" : "下のらんに文字で書いて聞いてね", hear: "聞いているよ", talk: "話しているよ" }[s];
  $("im").toggleAttribute("hidden", busy); $("is").toggleAttribute("hidden", !busy);
  $("mic").setAttribute("aria-label", busy ? "とめる" : "話す"); $("mic").disabled = !busy && !micOk;
}
function show({ q = "", w = "", m = "", e = "", x = "", care = false, sos = false, acts = [] }) {
  $("you").textContent = q ? "「" + q + "」" : "";
  ruby($("word"), w); ruby($("mean"), m); ruby($("ex"), x); $("ent").textContent = e;
  $("ex").hidden = !x; $("en").hidden = !e; $("care").hidden = !care; $("sos").hidden = !sos;
  $("acts").replaceChildren(...acts);
}
const open = (d) => button(plain(d.w) + "って何？", () => answer(d));
function nearby(d) { const g = WORDS.filter((o) => o.g === d.g), i = g.indexOf(d); return [1, 2].map((n) => g[(i + n) % g.length]).filter((o) => o !== d) }
function welcome() {
  const pick = [...WORDS].sort(() => Math.random() - 0.5).slice(0, 4);
  show({ m: "{知|し}りたい{言葉|ことば}を、{声|こえ}で{聞|き}いてね。", acts: pick.map(open) });
}
function drawLists() {
  $("none").hidden = hist.length > 0; $("clr").disabled = !hist.length;
  $("hist").replaceChildren(...hist.map((name) => {
    const d = byName.get(name), li = document.createElement("li"), o = button("", () => { scrollTo({ top: 0 }); answer(d) }), b = document.createElement("b");
    const t = plain(d.m); b.textContent = name; o.className = "o"; o.append(b, t.length > 34 ? t.slice(0, 34) + "…" : t);
    const x = button("×", () => { hist = hist.filter((n) => n !== name); save() }); x.className = "x"; x.setAttribute("aria-label", name + "を消す");
    li.append(o, x); return li;
  }));
  $("lack").hidden = !lacks.length; $("lacks").textContent = lacks.join("、");
}
function save() { store.set("jiten-hist", hist); store.set("jiten-lack", lacks); drawLists() }

// ---- 答える ----
const ja = (text) => ({ text, lang: "ja-JP", rate: 0.9 });
function answer(d, q = "", others = []) {
  stopAll();
  again = [ja(kana(d.w) + "。"), ja(plain(d.m)), ja("英語では、"), ...d.e.replace(/\([^)]*\)/g, "").split("／").map((s) => ({ text: s.trim() + ".", lang: "en-US", rate: 0.8 })), ja("たとえば、" + plain(d.x))];
  if (d.c) again.push(ja($("care").textContent));
  show({ q, w: d.w, m: d.m, e: d.e, x: d.x, care: d.c, acts: [button("もう一度聞く", () => speak(again)), ...others.map((o) => button("ほかの「" + kana(o.w) + "」: " + (plain(o.w) === plain(d.w) ? keyOf(o) === plain(o.w) ? plain(o.w) + "（" + o.e + "）" : keyOf(o) : plain(o.w)), () => answer(o, q, [d, ...others].filter((z) => z !== o)))), ...nearby(d).map(open)] });
  const name = keyOf(d); hist = [name, ...hist.filter((n) => n !== name)].slice(0, 60); save();
  speak(again);
}
function ask(texts) {
  texts = [].concat(texts); const q = texts[0].trim();
  if (HELP.test(q)) { stopAll(); show({ q, m: "{話|はな}してくれてありがとう。あなたは{悪|わる}くないよ。", sos: true }); return speak([ja("話してくれてありがとう。あなたは悪くないよ。"), ja($("sos").textContent)]) }
  const r = find(texts);
  if (r.hit) return answer(r.hit, q, r.others);
  stopAll();
  const m = r.maybe.length ? "その{言葉|ことば}は、まだこの{辞典|じてん}にのっていないよ。もしかして、この{言葉|ことば}かな？" : "その{言葉|ことば}は、まだこの{辞典|じてん}にのっていないよ。おうちの{人|ひと}に{聞|き}いてみてね。";
  if (r.asked) { lacks = [r.asked, ...lacks.filter((n) => n !== r.asked)].slice(0, 100); save() }
  show({ q, m, acts: r.maybe.map(open) }); speak([ja(plain(m))]);
}
async function speak(lines) {
  stopAll(); const id = run, s = window.speechSynthesis; if (!s) return;
  setState("talk");
  for (const l of lines) { if (id !== run) return; await say(s, l, id) }
  if (id === run) setState("idle");
}
function say(s, l, id) {
  return new Promise((ok) => {
    const u = new SpeechSynthesisUtterance(l.text); u.lang = l.lang; u.rate = l.rate;
    const v = s.getVoices().find((x) => x.lang.replace("_", "-") === l.lang); if (v) u.voice = v;
    const poll = setInterval(() => { if (id !== run) end() }, 200), late = setTimeout(() => { if (!s.speaking) end() }, 3000);
    const end = () => { clearInterval(poll); clearTimeout(late); ok() };
    u.onend = u.onerror = end; s.speak(u);
  });
}
function stopAll() { run++; window.speechSynthesis?.cancel(); if (session) { const s = session; session = null; s.cancel() } }

// ---- 声を聞く ----
function listen() {
  stopAll();
  const r = new SR(), id = run; let best = [], timer, over = false;
  r.lang = "ja-JP"; r.interimResults = true; r.maxAlternatives = 5;
  const close = () => { over = true; clearTimeout(timer); if (session === me) session = null };
  const finish = () => {
    if (over) return; close(); try { r.abort() } catch {}
    if (id !== run) return;
    if (best.length) return ask(best);
    welcome(); setState("idle", "聞こえなかったよ。もう一度おしてね");
  };
  const wait = (ms) => { clearTimeout(timer); timer = setTimeout(finish, ms) };
  const me = { finish: () => { try { r.stop() } catch {} wait(700) }, cancel: () => { close(); try { r.abort() } catch {} } };
  r.onresult = (e) => {
    const parts = [...e.results], n = Math.max(...parts.map((p) => p.length));
    best = [...new Set(Array.from({ length: n }, (_, i) => parts.map((p) => (p[i] || p[0]).transcript).join("").trim()))].filter(Boolean);
    $("you").textContent = best[0] ? "「" + best[0] + "」" : ""; wait(parts.every((p) => p.isFinal) ? 300 : 1600);
  };
  r.onerror = (e) => {
    if (over || e.error === "no-speech" || e.error === "aborted") return;
    close(); if (id !== run) return; welcome();
    if (["not-allowed", "service-not-allowed", "audio-capture"].includes(e.error)) return setState("idle", "マイクが使えないよ。おうちの人に見てもらってね");
    setState("idle", e.error === "network" ? "ネットにつながらなくて、声が聞き取れないよ。文字で聞いてね" : "うまく聞けなかったよ。もう一度おしてね");
  };
  r.onend = finish;
  session = me; show({}); setState("hear"); wait(9000);
  try { r.start() } catch { close(); welcome(); setState("idle", "もう一度マイクをおしてね") }
}

// iPadのSafariは、タップの中で一度しゃべらせておかないと、あとから声を出せない
let primed = false;
document.addEventListener("click", () => { if (primed || !window.speechSynthesis) return; primed = true; const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u) }, true);

$("mic").onclick = () => { if (state === "hear" && session) return session.finish(); if (state === "talk") { stopAll(); return setState("idle") } listen() };
$("f").onsubmit = (e) => { e.preventDefault(); const q = $("q").value.trim(); if (!q) return; $("q").value = ""; ask(q) };
$("clr").onclick = () => { hist = []; save() };
$("lclr").onclick = () => { lacks = []; save() };
$("num").textContent = WORDS.length + "語";
welcome(); drawLists(); setState("idle");
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
}
