// node test.js で、言葉さがしと言葉のデータを確かめる
const { WORDS } = require("./words.js"), { makeLookup, plain, kana } = require("./lookup.js");
const find = makeLookup(WORDS); let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log("NG", m) } };
for (const [q, want] of [["勇気って何", "勇気"], ["ゆうきってなに？", "勇気"], ["ねえ、勇気ってどういう意味ですか", "勇気"], ["努力の意味を教えて", "努力"], ["重力とは何ですか", "重力"], ["重力は英語で何て言うの", "重力"],
  ["守って", "守る"], ["守りますって何", "守る"], ["まもるって何", "守る"], ["なつかしくってどういうこと", "なつかしい"], ["懐かしいって何", "なつかしい"], ["親切な", "親切"], ["オセッカイって何", "おせっかい"], ["おはしって何", "箸"], ["箸って何", "箸"],
  ["地球", "地球"], ["湖ってなんだっけ", "湖"], ["もったいないって何", "もったいない"], ["努力するって何", "努力"], ["宇宙って何", "宇宙"], ["って何", null], ["", null], ["何", null], ["足って何", "足"], ["羽子板って何", "羽子板"], ["はごいたってなに", "羽子板"], ["いたちって何", null], ["かわいそうって何", "かわいそう"], ["警察って何", "警察"], ["あさってって何", "あさって"], ["ねえねえ、朝って何", "朝"], ["えっと、羽子板を英語で何て言うの", "羽子板"], ["食べたって何", "食べる"], ["美しくってどういう意味", "美しい"], ["話したって何", "話す"], ["書かないって何", "書く"], ["トイレって何", "便所"], ["一石二鳥ってどういう意味", "一石二鳥"], ["橋本さんって何", null], ["泣いてるって何", "泣く"], ["熱いって何","熱い"], ["お城って何","城"], ["借りたって何","借りる"], ["何で空は青いの", null]]) {
  const r = find(q).hit; ok((r ? plain(r.w) : null) === want, `${q} → ${r && plain(r.w)}（正しくは ${want}）`);
}
ok(find("はしって何").others.length >= 2, "はし は3つ以上"); ok(find("こいって何").others.some((d) => d.e === "carp"), "こい（魚）も出る"); ok(find(["自身って何", "自信って何"]).hit === WORDS.find((d) => plain(d.w) === "自信"), "2番目の候補も使う");
ok(find("じゅうりょって何").maybe.some((d) => plain(d.w) === "重力"), "にた言葉");
const names = WORDS.map((d) => plain(d.w));
const twin = names.filter((n, i) => names.indexOf(n) !== i); ok(twin.join() === "こい,のり,かえる,開く,表", "同じ言葉が2回ある: " + twin);
for (const d of WORDS) {
  for (const key of ["w", "m", "e", "x"]) ok(d[key], plain(d.w) + " に " + key + " がない");
  for (const s of [d.w, d.m, d.x]) ok(!/[一-龠々]/.test(kana(s)), plain(d.w) + ": 読みのない漢字 " + s);
  ok(!/[|{}＝]/.test(plain(d.w + d.m + d.x)), plain(d.w) + ": 記号のまちがい");
  const f = find(plain(d.w) + "って何"); ok(f.hit === d || (plain(f.hit?.w || "") === plain(d.w) && f.others.includes(d)), plain(d.w) + " が見つからない");
}
const G4 = "愛案以衣位茨印英栄媛塩岡億加果貨課芽賀改械害街各覚潟完官管関観願岐希季旗器機議求泣給挙漁共協鏡競極熊訓軍郡群径景芸欠結建健験固功好香候康佐差菜最埼材崎昨札刷察参産散残氏司試児治滋辞鹿失借種周祝順初松笑唱焼照城縄臣信井成省清静席積折節説浅戦選然争倉巣束側続卒孫帯隊達単置仲沖兆低底的典伝徒努灯働特徳栃奈梨熱念敗梅博阪飯飛必票標不夫付府阜富副兵別辺変便包法望牧末満未民無約勇要養浴利陸良料量輪類令冷例連老労録";
ok(new Set(G4).size === 202, "4年生の漢字は202字: " + new Set(G4).size);
const heads = WORDS.map((d) => plain(d.w)).join("");
ok([...G4].every((c) => heads.includes(c)), "見出しにない4年生の漢字: " + [...G4].filter((c) => !heads.includes(c)).join(""));
console.log(bad ? bad + "件の問題" : "すべて合格（" + WORDS.length + "語）"); process.exit(bad ? 1 : 0);
