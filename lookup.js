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
  const core = (text) => {
    let s = norm(text).replace(HEAD, "");
    for (let i = 0; i < 3; i++) for (const t of TAIL) { const r = s.replace(t, ""); if (r) s = r }
    return s;
  };
  // 「守って」「守ります」から「守る」、「なつかしく」から「なつかしい」を見つける
  const bends = (form, q) => {
    if (!/[うくぐすつぬぶむるい]$/.test(form)) return false;
    const stem = form.slice(0, -1);
    return (stem.length > 1 || /[一-龠]/.test(stem)) && q.startsWith(stem) && q.length <= stem.length + 4 && /^[ぁ-ん]*$/.test(q.slice(stem.length)) && q.length > stem.length;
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
    const qs = [...new Set(texts.flatMap((t) => [core(t), norm(t)]))].filter(Boolean);
    const tests = [(q, f) => q === f, (q, f) => q.replace(/(する|した|な|に|です|だ|を|が|は|の)$/, "") === f, (q, f) => bends(f, q)];
    for (const test of tests) for (const q of qs) {
      const it = items.find((i) => i.forms.some((f) => test(q, f)));
      if (it) return { hit: it.d, others: same(it), maybe: [], asked: qs[0] };
    }
    // 見つからないときは、にた言葉をすすめるだけにして、答えを決めつけない
    const maybe = items.filter((i) => qs.some((q) => i.forms.some((f) => (f.length > 1 && q.includes(f)) || (f.length > 2 && near(f, q))))).slice(0, 4).map((i) => i.d);
    return { hit: null, others: [], maybe, asked: qs[0] || "" };
  };
}
if (typeof module !== "undefined") module.exports = { makeLookup, plain, kana };
