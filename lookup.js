// 話した文から言葉を取り出して、words.js の中から探す。ネットにはつながらない。
const RUBY = /\{([^{}|]+)\|([^{}|]+)\}/g;
const plain = (s) => (s || "").replace(RUBY, "$1"), kana = (s) => (s || "").replace(RUBY, "$2");

function makeLookup(words) {
  const norm = (s) => s.normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[\s「」『』、。,.!?！？・"'“”]/g, "");
  const items = words.map((d) => ({ d, forms: [...new Set([plain(d.w), kana(d.w), ...(d.k || [])].map(norm))], kana: norm(kana(d.w)) }));

  const HEAD = /^(えっと|えーと|えと|あのね|あのー?|ねえねえ|ねえ|ねぇ|ことちゃん|じゃあ|では)+/;
  const TAIL = [
    /(を|は|って|のこと)?(英語|日本語)で(は)?(何|なん|なに).*$/, /(の|って)?(意味|いみ)(は|を|が|って|も)?.*$/,
    /(って|とは|は|て)?(一体|いったい)?(何|なに|なん)(です|でしょう|だろう|だっけ|なの|の|か|ですか|と|て|って|言|い).*$/, /(って|とは|は|て)?(何|なに|なん)$/,
    /(って|とは|は)?(どういう|どんな|どうゆう).*$/, /(について|のこと|を|って)?(おしえて|教えて|知りたい|しりたい|調べて|しらべて|説明して).*$/, /(って|とは)$/,
  ];
  // 聞き方の部分（「って何」など）を後ろから切る。「ぎんなん」「タイミング」のような言葉を切りすぎないように、長い順に全部の切り方を試す
  const ENDS = TAIL.map((t) => new RegExp("^(?:" + t.source + ")"));
  const cores = (text) => {
    const out = [];
    for (const s of new Set([norm(text), norm(text).replace(HEAD, "")])) {
      out.push(s);
      for (let k = s.length - 1; k > 0; k--) if (ENDS.some((t) => t.test(s.slice(k)))) out.push(s.slice(0, k));
    }
    return out;
  };
  const nameOf = (text) => { const c = cores(text); return c.slice(1).find((s) => !/(って|とは|は|の|を|が|っ|と|て|どういう|何|なん|なに)$/.test(s)) || c[c.length - 1] };
  // 「守って」「守ります」から「守る」、「なつかしく」から「なつかしい」を見つける。活用の形に合うときだけにする
  const ROW = { う: "わいえお", く: "かきけこ", ぐ: "がぎげご", す: "さしせそ", つ: "たちてと", ぬ: "なにねの", ぶ: "ばびべぼ", む: "まみめも", る: "らりれろ" };
  const TE = { う: "っ", く: "い", ぐ: "い", す: "し", つ: "っ", ぬ: "ん", ぶ: "ん", む: "ん", る: "っ" };
  const A = /^(ない|なく|なかっ|ず|れ|せ)/, I = /^(ます|まし|ませ|たい|たく|そう|ながら|なさい)/, T = /^[てたでだ]/;
  const ICHI = /^(て|た|ない|なく|なかっ|ず|ます|まし|ませ|られ|させ|れば|よう|ろ|そう|ながら|なさい)/, ADJ = /^(く|かっ|けれ|さ$|そう)/;
  const bends = (form, q) => {
    const end = form.slice(-1), stem = form.slice(0, -1), kanji = /[一-龠々]/.test(stem);
    if (!(stem.length > 1 || kanji) || !q.startsWith(stem)) return false;
    const t = q.slice(stem.length); if (!t || t.length > 6 || !/^[ぁ-ん]+$/.test(t)) return false;
    if (end === "い") return ADJ.test(t);
    const row = ROW[end]; if (!row) return false;
    const a = t[0], r = t.slice(1);
    if (a === row[0] && A.test(r) || a === row[1] && (I.test(r) || (kanji && !r)) || a === row[2] && /^(ば|る|ます|ない|$)/.test(r) && (r || kanji) || a === row[3] && r === "う") return true;
    if ((a === TE[end] || (/(行く|いく)$/.test(form) && a === "っ")) && T.test(r)) return true;
    return end === "る" && ICHI.test(t);
  };
  const near = (a, b) => {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, miss = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue }
      if (++miss > 1) return false;
      if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++ }
    }
    return miss + (a.length - i) + (b.length - j) <= 1;
  };
  const same = (it) => items.filter((o) => o !== it && o.kana === it.kana).map((o) => o.d);

  // texts: 音声認識の候補（たしかな順）。 { hit, others, maybe, asked }
  return (texts) => {
    texts = [].concat(texts).filter((t) => t && t.trim());
    const qs = [...new Set(texts.flatMap(cores))].filter(Boolean), asked = texts.length ? nameOf(texts[0]) : "";
    // 見出しと同じ → ほかの書き方と同じ → 活用した形 → 「〜する」「〜な」などをとった形、の順に探す
    const cut = (q) => q.replace(/(する|した|な|に|です|だ|を|が|は|の)$/, "");
    const tests = [(q, i) => i.forms[0] === q, (q, i) => i.forms.includes(q), (q, i) => i.forms.some((f) => bends(f, q)), (q, i) => i.forms.includes(cut(q))];
    for (const test of tests) for (const q of qs) {
      const all = items.filter((i) => test(q, i)), it = all.find((i) => texts[0].includes(plain(i.d.w))) || all[0]; // 「デモ」と「でも」は、聞こえた字のほうを先に出す
      if (it) return { hit: it.d, others: [...new Set([...same(it), ...all.slice(1).map((o) => o.d)])].slice(0, 8), maybe: [], asked };
    }
    // 見つからないときは、にた言葉をすすめるだけにして、答えを決めつけない
    const score = (i) => Math.max(0, ...qs.flatMap((q) => i.forms.map((f) => (f.length > 2 || (f.length > 1 && /[一-龠]/.test(f))) && q.includes(f) ? f.length + 1 : f.length > 2 && (q === asked || !qs.includes(asked)) && near(f, q) ? f.length : 0)));
    const maybe = items.map((i) => [score(i), i.d]).filter((p) => p[0]).sort((x, y) => y[0] - x[0]).slice(0, 4).map((p) => p[1]);
    return { hit: null, others: [], maybe, asked };
  };
}
if (typeof module !== "undefined") module.exports = { makeLookup, plain, kana };
