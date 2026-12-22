// 消火器よみの問題を作る（ブラウザと node の両方で使う）。
// 中身は、消火器の技術上の規格を定める省令・消防法 別表第一と、消防の公的な資料（下の SRC）に書いてあることだけ（2026-11-20 に読んだ。要点は共有フォルダ games/shokaki-yomi-research.md）。
// 扱うのは「消火器の適応火災の表示（普通火災用・油火災用・電気火災用と絵表示）」「消火器の使い方の順番と注意」だけ。
// 火事から守る（kaji-mamoru）・防災の判断（bousai-handan）とは重ねない。
// 1問は、火事の場面を見て、使える表示の消火器を選ぶ（正解したら2段目「普通火災・油火災・電気火災のどれ？」）か、表示・使い方の問いに答える。
// 乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。同じ tag なら、どの端末でも同じ問題になる。
// KINDS・言い回し・まちがいの選び肢は、足すだけでも過去の日の問題が変わる（選ぶ範囲が変わるため）。公開したあとは変えず、変えるときは qa/run.mjs の PINS を作り直して PR に理由を書く。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];

  // 出典（画面の「なぜ」に出す）
  const SRC = {
    kikaku: ["消火器の技術上の規格を定める省令（e-Gov法令検索）", "https://laws.e-gov.go.jp/law/339M50000008027"],
    shoboho: ["消防法 別表第一（e-Gov法令検索）", "https://laws.e-gov.go.jp/law/323AC1000000186"],
    fdma: ["総務省消防庁「消火器の正しい使い方」", "https://www.fdma.go.jp/mission/prevention/suisin/post2.html"],
    tfd: ["東京消防庁「消火器の取扱い要領」", "https://www.tfd.metro.tokyo.lg.jp/content/000022482.pdf"],
    tenken: ["消防庁「消防用設備等点検報告を自ら行っていただくために」", "https://www.tfd.metro.tokyo.lg.jp/content/000030575.pdf"],
    kyoto: ["京都市消防局「消火器」", "https://www.city.kyoto.lg.jp/shobo/cmsfiles/contents/0000179/179033/01_shoukaki.pdf"],
    yokohama: ["横浜市「消火器の使用方法」", "https://www.city.yokohama.lg.jp/bousai-kyukyu-bohan/shobo/kasaisonae/shoki/shoukaki/shoukaki.html"],
    toyonaka: ["豊中市消防局「消火器の使い方」", "https://www.city.toyonaka.osaka.jp/kurashi/bosai/toyonakafiredept/license/sonota/hyoshi_handbook.files/3-1shokaki_bosaihandbook.pdf"],
  };

  // 2段目「どの火災？」の3つ。小さい字は消防庁の点検の資料の言葉（例の物の名前は書かない。場面から考えて選ぶ）
  const GROUPS = {
    futsu: { name: "普通火災", sub: "建物その他の工作物の火災" },
    abura: { name: "油火災", sub: "引火性の液体等の火災" },
    denki: { name: "電気火災", sub: "通電中の電気設備等の火災" },
  };
  const GRP_WHY = {
    futsu: "普通火災は、木材・紙・繊維などが燃える火災です。「普通火災用」の絵表示は、地が白色で、炎は赤色、可燃物は黒色です。",
    abura: "油火災は、灯油・天ぷら油などが燃える火災です。「油火災用」の絵表示は、地が黄色で、炎は赤色、可燃物は黒色です。",
    denki: "電気火災は、変圧器・配電盤などの電気設備や電気器具の火災です。「電気火災用」の絵表示は、地が青色で、電気の閃光は黄色です。",
  };
  // 表示の言葉（省令 第38条第4項）と、絵表示の名前
  const LABEL = { futsu: "普通火災用", abura: "油火災用", denki: "電気火災用" };
  const SHORT = { futsu: "普通", abura: "油", denki: "電気" };
  const GK = ["futsu", "abura", "denki"];
  // 消火器の表示の組（3つの表示のうち1つ以上）。文字は「普通火災用・油火災用」のように並べる
  const SETS = [1, 2, 3, 4, 5, 6, 7].map((b) => GK.filter((_, i) => b & (1 << i)));
  const setText = (s) => s.map((g) => LABEL[g]).join("・");
  // 文字から表示の組に戻す（画面で絵表示を並べるときに使う）
  const marksOf = (t) => GK.filter((g) => String(t).includes(LABEL[g]));

  // 絵表示（自作。省令の色：普通＝地は白・油＝地は黄・電気＝地は青。炎は赤・可燃物は黒、電気の閃光は黄）。形も3つでちがう
  const FLAME = '<path d="M20 6c6 6 8 11 5 16 0-4-2-6-4-8-1 4-5 5-4 9-4-3-3-11 3-17z" fill="#d1271b"/>';
  function markSvg(g, size = 30) {
    const ring = '<circle cx="20" cy="20" r="18" fill="FILL" stroke="#1d2a3f" stroke-width="2"/>';
    const body = g === "futsu"
      ? ring.replace("FILL", "#ffffff") + FLAME + '<rect x="9" y="25" width="22" height="4" rx="2" fill="#111"/><rect x="12" y="30" width="16" height="4" rx="2" fill="#111"/>'
      : g === "abura"
        ? ring.replace("FILL", "#f5c400") + FLAME + '<path d="M9 25h22l-3 9H12z" fill="#111"/>'
        : ring.replace("FILL", "#1f5fbf") + '<path d="M23 6 12 22h7l-3 12 12-17h-7z" fill="#f5d400" stroke="#1d2a3f" stroke-width=".8"/>';
    return `<svg class="pic" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true" focusable="false">${body}</svg>`;
  }

  // 場面の絵（燃えている物と炎。文字は入れない。読み上げは場面の文で）
  const OBJ = {
    pan: '<rect x="70" y="96" width="180" height="8" fill="#5b6475"/><path d="M110 70h100l-8 24h-84z" fill="#3a3f4a"/><rect x="210" y="74" width="50" height="7" rx="3" fill="#3a3f4a"/>',
    paper: '<rect x="112" y="78" width="96" height="10" fill="#fff" stroke="#6b7280"/><rect x="116" y="68" width="92" height="10" fill="#f8f8f2" stroke="#6b7280" transform="rotate(-3 160 73)"/><rect x="110" y="88" width="100" height="12" fill="#fff" stroke="#6b7280"/>',
    wood: '<rect x="96" y="84" width="128" height="14" rx="7" fill="#8a5a2b"/><rect x="104" y="70" width="112" height="14" rx="7" fill="#9c6a35"/><rect x="118" y="56" width="84" height="14" rx="7" fill="#8a5a2b"/>',
    cloth: '<rect x="96" y="20" width="128" height="6" fill="#5b6475"/><path d="M104 26c0 30 8 50 0 76h20c8-26 0-46 0-76zm32 0c0 30 8 50 0 76h20c8-26 0-46 0-76zm32 0c0 30 8 50 0 76h20c8-26 0-46 0-76z" fill="#7d93b5"/>',
    tank: '<rect x="122" y="58" width="76" height="44" rx="6" fill="#c94e2a"/><rect x="176" y="48" width="12" height="12" fill="#3a3f4a"/><rect x="134" y="50" width="30" height="8" rx="4" fill="#3a3f4a"/>',
    can: '<path d="M126 52h56l10 10v40h-66z" fill="#b0281c"/><rect x="132" y="44" width="16" height="10" fill="#3a3f4a"/><rect x="140" y="66" width="34" height="22" fill="#e9c46a"/>',
    kigu: '<rect x="118" y="56" width="84" height="46" rx="6" fill="#d9dde3" stroke="#3a3f4a" stroke-width="2"/><rect x="128" y="64" width="44" height="30" fill="#3a3f4a"/><path d="M202 92c30 0 30 10 54 10" stroke="#111" stroke-width="3" fill="none"/><rect x="254" y="96" width="12" height="10" fill="#111"/>',
    panel: '<rect x="118" y="24" width="84" height="80" rx="4" fill="#c8ccd2" stroke="#3a3f4a" stroke-width="2"/><g fill="#3a3f4a"><rect x="130" y="40" width="14" height="22"/><rect x="153" y="40" width="14" height="22"/><rect x="176" y="40" width="14" height="22"/><rect x="130" y="72" width="60" height="8"/></g>',
    trans: '<rect x="154" y="10" width="12" height="96" fill="#7a7f88"/><rect x="128" y="52" width="64" height="44" rx="10" fill="#9aa1ab" stroke="#3a3f4a" stroke-width="2"/><g stroke="#3a3f4a" stroke-width="3"><path d="M136 52v-12M160 52v-12M184 52v-12"/></g>',
  };
  const FIRE = '<g><path d="M150 70c12-14 6-30 18-44 2 14 14 22 10 40-2-8-8-10-10-14-2 8-10 10-8 18z" fill="#e2461b"/><path d="M124 74c6-10 2-20 10-28 2 10 8 14 6 26-2-4-6-6-6-8-2 4-6 6-6 10z" fill="#f28b1c"/><path d="M178 74c6-10 2-20 10-28 2 10 8 14 6 26-2-4-6-6-6-8-2 4-6 6-6 10z" fill="#f28b1c"/></g>';
  const sceneSvg = (o) => `<svg viewBox="0 0 320 112" aria-hidden="true" focusable="false"><rect width="320" height="112" fill="#fbf3e6"/>${OBJ[o]}${FIRE}</svg>`;

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  // part:shuffle:begin（shared-workflows の template/parts/data/shuffle.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function shuffle(R, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(R, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // part:shuffle:end
  // part:pickN:begin（shared-workflows の template/parts/data/pickN.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function pickN(R, a, n) { return shuffle(R, a).slice(0, n); }
  // part:pickN:end
  // 数の選び肢のまちがいを n 個選ぶ。正解より小さいまちがいの個数を、取れる範囲で等しい確率で決める（そうしないと、正解がいつも大きさの真ん中になり「真ん中を選べば当たる」）。数でない・上下が足りないときは今までどおり a の先頭から
  // 2027-01-02 より前の日の問題は、作ったときのまま（rankOn。QA の PINS が見張る）
  let rankOn = true;
  const numOf = (x) => { const m = String(x).replace(/(\d),(?=\d{3})/g, "$1").match(/-?\d+(?:\.\d+)?/g); return m && m.length === 1 ? parseFloat(m[0]) : NaN; };
  function pickByRank(R, ans, a, n) {
    const x = numOf(ans), v = a.map(numOf);
    if (rankOn && !isNaN(x) && a.length >= n && v.every((y) => !isNaN(y) && y !== x)) {
      const lo = a.filter((_, i) => v[i] < x), hi = a.filter((_, i) => v[i] > x);
      const min = Math.max(0, n - hi.length), max = Math.min(n, lo.length);
      if (min <= max) { const r = ri(R, min, max); return [...lo.slice(0, r), ...hi.slice(0, n - r)]; }
    }
    return a.slice(0, n);
  }
  const MEDIA = { bamen: "火事の場面", hyoji: "消火器の表示", tsukau: "消火器の使い方", chui: "使うときの注意", kubun: "火災の区分" };

  // 場面の問題。g：火災の区分、thing：燃えている物（説明に出す）、obj：絵、sit：場面の言い方（区分の名前は出さない）
  // やさしいは選び肢3つ、ふつうは4つ（使える表示の組を1つ選ぶ）。むずかしいは4つで、合う表示が「無い」組を1つ選ぶ（ひねりの1問）
  function scene(g, sit, obj) {
    return (R, lv) => {
      const si = ri(R, 0, sit.length - 1), yes = SETS.filter((s) => s.includes(g)), no = SETS.filter((s) => !s.includes(g));
      let ans, ds, q;
      if (lv === 2) { ans = no[ri(R, 0, no.length - 1)]; ds = pickN(R, yes, 3); q = sit[si] + "　この火事に合う表示が無い消火器は？"; }
      else { ans = yes[ri(R, 0, yes.length - 1)]; ds = pickN(R, no, lv === 0 ? 2 : 3); q = sit[si] + "　使える表示の消火器は？"; }
      const id = (s) => SETS.indexOf(s);
      return { type: "act", media: MEDIA.bamen, svg: sceneSvg(obj), q, opts: shuffle(R, [ans, ...ds]).map(setText), ans: setText(ans), rev: lv === 2, v: `${si}:${id(ans)}:${ds.map(id).join(".")}` };
    };
  }
  const T = (id, lv, g, thing, obj, src, sit) => {
    const L = LABEL[g], C = GROUPS[g].name;
    return { id, lv, a: GK.indexOf(g), ans: L, grp: g, col: "bamen", name: `${thing}：${C}`, look: "燃えている物が何かを見ます。",
      key: lv === 2 ? `${thing}は${C}です。「${L}」が無い組をさがします。` : `${thing}は${C}です。「${L}」がある組をさがします。`,
      why: lv === 2 ? `${thing}は${C}です。「${L}」の表示が無い消火器は、この火事に合う表示がありません。` : `${thing}は${C}です。「${L}」の表示がある消火器を選びます。ほかの表示が並んでいてもかまいません。`,
      src: [src, "kikaku"], make: scene(g, sit, obj) };
  };
  // 表示・使い方の問題。ans：答え、ws：まちがいの選び肢の候補（やさしいは2つ、ほかは3つ使う）、sit：問いの言い方
  function fact(col, sit, ans, ws0, more = []) {
    return (R, lv) => {
      const ws = rankOn ? [...ws0, ...more] : ws0, si = ri(R, 0, sit.length - 1), ds = pickByRank(R, ans, shuffle(R, ws), lv === 0 ? 2 : 3);
      return { type: "fact", media: MEDIA[col], q: sit[si], opts: shuffle(R, [ans, ...ds]), ans, rev: false, v: `${si}:${ds.map((d) => ws.indexOf(d)).join(".")}` };
    };
  }
  const F = (id, lv, col, src, name, look, key, why, sit, ans, ws, more) => ({ id, lv, a: -1, ans, grp: null, col, name, look, key, why, src: [].concat(src), make: fact(col, sit, ans, ws, more) });
  const COLORS = ["白色", "黄色", "青色", "緑色", "黒色", "赤色"];
  const CW = (ans) => COLORS.filter((x) => x !== ans);

  const KINDS = [
    // ---- やさしい ----
    T("tenpura", 0, "abura", "天ぷら油", "pan", "toyonaka", ["台所で、天ぷら鍋の油が燃えている。", "コンロの上の天ぷら鍋から火が出た。", "揚げ物をしていた鍋の油に火がついた。", "天ぷら鍋の中の油が燃え上がった。"]),
    T("kami", 0, "futsu", "紙", "paper", "toyonaka", ["机の上の紙の束が燃えている。", "積んであった古い紙に火がついた。", "書類の紙が燃え上がった。", "段ボールの横で、紙の山が燃えている。"]),
    T("kigu", 0, "denki", "電源につながった電気器具", "kigu", "toyonaka", ["コンセントにつないだままの電気器具から火が出た。", "電源が入ったままの電気器具が燃えている。", "通電中の電気器具から炎が上がった。", "電源コードがつながった電気器具が燃えている。"]),
    F("anzen", 0, "tsukau", "fdma", "最初に安全栓を引き抜く", "レバーをにぎれるようにするのが先です。", "消防庁の順は、安全栓を引き抜く→ホースをはずし火元に向ける→レバーを強くにぎる。",
      "総務省消防庁「消火器の正しい使い方」の1番目は「安全栓を引き抜く」です。次にホースを火元に向け、レバーを強くにぎります。",
      ["消火器の使い方。いちばん初めにすることは？", "消火器を火元の近くまで運んだ。まずすることは？", "消火器の3つの動作。1番目は？"], "安全栓を引き抜く", ["レバーを強くにぎる", "ホースをはずし火元に向ける", "ノズルを天井に向ける", "本体を横にねかせる", "ホースを本体に巻きつける"]),
    F("shiro", 0, "hyoji", "kikaku", "普通火災の絵表示は地が白色", "3つの絵表示の地の色は白・黄・青です。", "絵表示の地色は、普通火災が白色・油火災が黄色・電気火災が青色です。",
      "省令第38条で、普通火災（Ａ火災）の絵表示は「地色は白色」と決まっています。炎は赤色、可燃物は黒色です。",
      ["「普通火災用」の絵表示。地の色は？", "普通火災に合う消火器の絵表示。地の色は何色？", "Ａ火災（普通火災）の絵表示の地の色は？"], "白色", CW("白色")),
    F("tenjo", 0, "chui", ["kyoto", "tfd"], "火が天井に達したら避難する", "消火器で消す限界の目安を思い出します。", "東京消防庁の資料では、消火器で消す限界の目安は、炎が天井に届くまでです。",
      "京都市消防局の資料に「火が天井に達したら 避難する」とあります。東京消防庁も、消火の限界の目安を炎が天井に届くまでとしています。",
      ["消火器で消そうとしたが、火が天井に達した。資料ではどうする？", "炎が天井に届いた。消火器の資料に書いてあることは？", "火が天井まで上がった。京都市消防局の資料では？"], "避難する", ["もう1本の消火器で続ける", "近づいて火元をたたく", "燃えている物を外へ運ぶ", "窓を閉めて、火が消えるのを待つ", "水を少しずつかけ続ける"]),
    // ---- ふつう ----
    T("toyu", 1, "abura", "灯油", "tank", "toyonaka", ["こぼれた灯油に火がついた。", "容器からあふれた灯油が燃えている。", "床にこぼれた灯油が燃えて、炎が広がった。", "給油中にこぼれた灯油が燃え上がった。"]),
    T("mokuzai", 1, "futsu", "木材", "wood", "toyonaka", ["積んであった木材が燃えている。", "木の板の山から火が出た。", "物置の木材に火が燃え移った。", "たき木の束が燃え上がった。"]),
    T("haiden", 1, "denki", "配電盤", "panel", "kikaku", ["電気が来ている配電盤から火が出た。", "通電中の配電盤が燃えている。", "建物の配電盤の中から炎が上がった。", "電気を配る配電盤が、電気が通ったまま燃えている。"]),
    F("kiiro", 1, "hyoji", "kikaku", "油火災の絵表示は地が黄色", "3つの絵表示の地の色は白・黄・青です。", "絵表示の地色は、普通火災が白色・油火災が黄色・電気火災が青色です。",
      "省令第38条で、油火災（Ｂ火災）の絵表示は「地色は黄色」と決まっています。炎は赤色、可燃物は黒色です。",
      ["「油火災用」の絵表示。地の色は？", "油火災に合う消火器の絵表示。地の色は何色？", "Ｂ火災（油火災）の絵表示の地の色は？"], "黄色", CW("黄色")),
    F("ao", 1, "hyoji", "kikaku", "電気火災の絵表示は地が青色", "3つの絵表示の地の色は白・黄・青です。", "絵表示の地色は、普通火災が白色・油火災が黄色・電気火災が青色です。",
      "省令第38条で、電気火災の絵表示は「地色は青色」と決まっています。電気の閃光は黄色です。",
      ["「電気火災用」の絵表示。地の色は？", "電気火災に合う消火器の絵表示。地の色は何色？", "閃光の絵の電気火災の絵表示。地の色は？"], "青色", CW("青色")),
    F("senko", 1, "hyoji", "kikaku", "電気火災の絵表示の閃光は黄色", "地の色とはちがう色です。", "電気火災の絵表示は、電気の閃光が黄色、地が青色です。",
      "省令第38条で、電気火災の絵表示は「電気の閃光は黄色とし、地色は青色とする」と決まっています。",
      ["電気火災の絵表示。電気の閃光の色は？", "「電気火災用」の絵表示に描く閃光は何色？", "省令の電気火災の絵表示。閃光の色は？"], "黄色", CW("黄色")),
    F("hose", 1, "tsukau", "fdma", "2番目はホースをはずし火元に向ける", "レバーをにぎる前に、ねらいを決めます。", "消防庁の順は、安全栓を引き抜く→ホースをはずし火元に向ける→レバーを強くにぎる。",
      "総務省消防庁「消火器の正しい使い方」の2番目は「ホースをはずし火元に向ける」です。",
      ["安全栓を引き抜いた。次にすることは？", "消火器の3つの動作。2番目は？", "安全栓を抜いたあと、レバーをにぎる前にすることは？"], "ホースをはずし火元に向ける", ["レバーを強くにぎる", "安全栓を引き抜く", "本体を横にねかせる", "ホースを天井に向ける", "ノズルを自分の足元に向ける"]),
    F("lever", 1, "tsukau", ["fdma", "yokohama"], "3番目はレバーを強くにぎる", "薬剤を出す動作です。", "消防庁の順は、安全栓を引き抜く→ホースをはずし火元に向ける→レバーを強くにぎる。",
      "総務省消防庁「消火器の正しい使い方」の3番目は「レバーを強くにぎる」です。レバーを強く握ると消火薬剤が放射されます。",
      ["ホースを火元に向けた。次にすることは？", "消火器の3つの動作。3番目は？", "消火器から薬剤を出すためにすることは？"], "レバーを強くにぎる", ["安全栓を引き抜く", "ホースをはずし火元に向ける", "レバーを軽くたたく", "本体を上下に振る", "ノズルを本体から外す"]),
    F("hakobu", 1, "chui", ["tfd", "kyoto"], "運ぶ前に安全ピンを抜かない", "抜くのは火元の近くに着いてからです。", "東京消防庁の資料に「運ぶ前に安全ピンを抜いてしまわないようにしましょう」とあります。",
      "東京消防庁の資料に「運ぶ前に安全ピンを抜いてしまわないようにしましょう」、京都市消防局の資料に「持ち運び前に ピンを抜かない」とあります。",
      ["消火器を火元まで運ぶ。運ぶ前にしないことは？", "資料が「持ち運び前に」しないように言うことは？", "消火器を持って移動するとき、まだしないことは？"], "安全ピンを抜く", ["本体をしっかり持つ", "「火事だ」と大きな声で知らせる", "逃げ道をたしかめる", "ホースのある場所を見る", "ノズルの先の場所をたしかめる"]),
    F("nigeguchi", 1, "chui", "tfd", "逃げ口を背にして消火する", "消せなかった時を考えます。", "東京消防庁の資料に「消火不能になった場合を考えて、逃げ口を背面にして消火します」とあります。",
      "東京消防庁の資料では、消火不能になった場合を考えて、逃げ口を背面にして消火します。",
      ["消火器を使うとき、どこを背にする？", "消せなかった時のために、背中の側にしておく所は？", "東京消防庁の資料。消火するときに背面にするのは？"], "逃げ口", ["火元", "部屋の奥のすみ", "行き止まりの壁", "押し入れ", "窓のない物置"]),
    // ---- むずかしい ----
    T("gasorin", 2, "abura", "ガソリン", "can", "shoboho", ["こぼれたガソリンが燃えている。", "ガソリンの携行缶のまわりから火が出た。", "床に広がったガソリンに火がついた。", "ガソリンが燃えて、炎が横に広がった。"]),
    T("nuno", 2, "futsu", "布（繊維）", "cloth", "toyonaka", ["窓の布のカーテンが燃えている。", "干してあった布に火が燃え移った。", "布のカーテンのすそから火が出た。", "積んであった布が燃え上がった。"]),
    T("henatsu", 2, "denki", "変圧器", "trans", "kikaku", ["電気が通っている変圧器から火が出た。", "通電中の変圧器が燃えている。", "建物の変圧器から炎が上がった。", "電気の流れている変圧器が燃えている。"]),
    F("aka25", 2, "hyoji", "kikaku", "外面の25パーセント以上が赤色", "全部ではありません。4分の1です。", "省令第37条は、消火器の外面の25パーセント以上を赤色仕上げとする、と決めています。",
      "省令第37条（塗色）は「消火器の外面は、その二十五パーセント以上を赤色仕上げとしなければならない」と決めています。",
      ["消火器の外面。どれだけを赤色にする決まり？", "省令の「塗色」。赤色仕上げにするのは外面の何パーセント以上？", "消火器の外側の赤色。決まりで要る広さは？"], "25パーセント以上", ["5パーセント以上", "10パーセント以上", "50パーセント以上", "75パーセント以上", "100パーセント（全部）"], ["15パーセント以上"]),
    F("bdef", 2, "kubun", ["kikaku", "shoboho"], "Ｂ火災は第四類の危険物などの火災", "消防法の別表第一を使って決めています。", "省令はＢ火災を、消防法 別表第一の第四類の危険物などの火災としています。",
      "省令はＢ火災を「消防法 別表第一に掲げる第四類の危険物」などの火災と決めています。第四類は引火性液体で、灯油・ガソリンもふくみます。",
      ["省令の「Ｂ火災」とは、どんな火災？", "Ｂ火災（油火災のもと）を、省令はどう決めている？", "消火器の規格で、Ｂ火災の中身は？"], "第四類の危険物などの火災", ["Ｂ火災以外の火災", "変圧器・配電盤などの火災", "建物の火災だけ", "第一類の危険物の火災", "木材や紙の火災"]),
    F("denkirei", 2, "kubun", "kikaku", "電気火災の例は変圧器・配電盤", "電気設備の名前が入ります。", "省令は電気火災を「変圧器、配電盤その他これらに類する電気設備の火災」としています。",
      "省令第38条は、電気火災を「変圧器、配電盤その他これらに類する電気設備の火災」と決めています。",
      ["省令が「電気火災」の例にあげる物は？", "省令の電気火災。「〇〇その他これらに類する電気設備の火災」の〇〇は？", "消火器の規格で、電気火災の例として書かれているのは？"], "変圧器・配電盤", ["ガソリン・灯油", "木材・紙", "天ぷら鍋・揚げ油", "カーテン・ふとん", "重油・軽油"]),
    F("hankei", 2, "hyoji", "kikaku", "小さめの消火器の絵表示は半径1センチメートル以上", "大きい消火器はもっと大きくします。", "消火剤が2リットル・3キログラム以下なら半径1センチメートル以上、超えると1.5センチメートル以上です。",
      "省令第38条で、消火剤が2リットルか3キログラム以下の消火器の絵表示は、半径1センチメートル以上です（超えると1.5センチメートル以上）。",
      ["消火剤が2リットル以下の消火器。絵表示の大きさは？", "小さめの消火器（3キログラム以下）の絵表示。決まりの大きさは？", "省令。消火剤3キログラム以下の消火器の絵表示は？"], "半径1センチメートル以上", ["半径1.5センチメートル以上", "半径5ミリメートル以上", "半径3センチメートル以上", "半径5センチメートル以上", "大きさの決まりは無い"]),
    F("jutaku", 2, "hyoji", "kikaku", "住宅用消火器は電気火災に適応する", "「かつ」のあとに書いてある火災です。", "省令第40条は、住宅用消火器は消火性能を持ち、かつ、電気火災に適応するものとしています。",
      "省令第40条は、住宅用消火器は決められた消火性能を持ち「かつ、電気火災に適応するもの」でなければならない、としています。",
      ["住宅用消火器の決まり。「かつ、〇〇に適応するもの」の〇〇は？", "省令第40条。住宅用消火器が「かつ」適応するものとされる火災は？", "住宅用消火器は、消火性能に加えて、どの火災に適応する決まり？"], "電気火災", ["ガス火災", "金属火災", "車両火災", "林野火災", "船舶火災"]),
    F("nozzle", 2, "hyoji", "kikaku", "ノズルの切替えは「○○ノズルの場合は、油火災用」", "どのノズルのときかを書きます。", "ノズルの切替えで適応が変わる消火器は「○○ノズルの場合は、油火災用」のように表示します。",
      "省令第38条で、ノズルの切替えで適応する火災が変わる消火器は、油火災に合うノズルなら「○○ノズルの場合は、油火災用」と表示します。",
      ["ノズルの切替えで適応が変わる消火器。油火災に合うノズルの表示は？", "省令。ノズルを替えると油火災に使える消火器の書き方は？", "切替えノズルの消火器。油火災用のノズルのときに書く言葉は？"], "○○ノズルの場合は、油火災用", ["油火災専用", "油火災用ノズル付き", "○○ノズルなら全部の火災用", "油火災のときは逆さに使う", "ノズルを替えれば何でも消せる"]),
    F("honoo", 2, "hyoji", "kikaku", "普通・油の絵表示は炎が赤色・可燃物が黒色", "地の色だけが2つでちがいます。", "普通火災と油火災の絵表示は、炎は赤色、可燃物は黒色。地が白色か黄色かでちがいます。",
      "省令第38条で、普通火災と油火災の絵表示は「炎は赤色、可燃物は黒色」です。地色は普通火災が白色、油火災が黄色です。",
      ["普通火災と油火災の絵表示。炎と可燃物の色は？", "地が黄色の油火災の絵表示。炎と可燃物の色は？", "省令の絵表示の色。普通火災の炎と可燃物は？"], "炎は赤色・可燃物は黒色", ["炎は黄色・可燃物は青色", "炎は黒色・可燃物は赤色", "炎は白色・可燃物は黄色", "炎は青色・可燃物は白色", "炎も可燃物も赤色"]),
    F("kyori", 2, "chui", "yokohama", "燃えている物から3～5メートル程度はなれる", "近づきすぎないようにします。", "横浜市の資料に「燃えている物から3～5メートル程度の距離を取り」とあります。",
      "横浜市の資料では、燃えている物から3～5メートル程度の距離を取り、近づきすぎないようにします。遠すぎると薬剤が無くなることもあります。",
      ["燃えている物から、どれくらいはなれて放射する？", "横浜市の資料。燃えている物からとる距離は？", "近づきすぎないように。火からの距離の目安は？"], "3～5メートル程度", ["10センチメートル程度", "30センチメートル程度", "20～30メートル程度", "50メートル以上", "手が届く近さ"]),
    F("kazakami", 2, "chui", "kyoto", "風上側から使う", "煙や薬剤が自分にかからない側です。", "京都市消防局の資料に「風上側から使う」とあります。",
      "京都市消防局の資料に、消火器の注意として「風上側から使う」とあります。",
      ["京都市消防局の資料。消火器はどちら側から使う？", "外で消火器を使うとき。風に対してどこから？", "消火器を使う位置。資料にあるのは？"], "風上側から", ["風下側から", "火の真上から", "煙の中から", "火の向こう側から", "風の向きは気にしない"]),
    F("tomaru", 2, "tsukau", "kyoto", "蓄圧式の粉末ＡＢＣ消火器はレバーをはなすと放出が止まる", "京都市消防局の資料の、蓄圧式の消火器です。", "資料の粉末ＡＢＣ消火器（蓄圧式）は、レバーを握るのをやめると薬剤の放出が止まります。",
      "京都市消防局の資料は、粉末ＡＢＣ消火器（蓄圧式）について「レバーを握るのをやめると 薬剤の放出は 止まります」としています。",
      ["京都市消防局の資料の蓄圧式の消火器。レバーを握るのをやめると？", "粉末ＡＢＣ消火器（蓄圧式）で、レバーから手をはなした。資料では？", "京都市消防局の資料。蓄圧式の消火器でレバーを握るのをやめたら？"], "薬剤の放出は止まる", ["最後まで出続ける", "前より強い勢いで出る", "本体がこわれる", "ホースが外れる", "安全栓がもとにもどる"]),
    F("nerau", 2, "chui", "yokohama", "炎と煙でなく燃えている物をねらう", "炎と煙に惑わされないようにします。", "横浜市の資料に「炎と煙に惑わされることなく、燃えている物をねらってください」とあります。",
      "横浜市の資料に「炎と煙に惑わされることなく、燃えている物をねらってください」とあります。",
      ["消火器の薬剤は、どこをねらう？", "横浜市の資料。炎と煙に惑わされず、ねらうのは？", "放射するときのねらいどころは？"], "燃えている物", ["炎の先", "煙のいちばん濃い所", "天井", "火の上の空中", "自分の足元"]),
  ];
  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const kindsOf = (lv) => KINDS.filter((k) => k.lv === lv).map((k) => k.id);

  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end

  // 1問を作る。tag は「種類|種」（例 "tenpura|2026-11-20:d0"）。同じ tag ならいつも同じ問題
  function make(tag) {
    const [kind] = String(tag).split("|"), k = BY[kind];
    if (!k) return null;
    const dt = String(tag).match(/\d{4}-\d{2}-\d{2}/);
    rankOn = !dt || dt[0] >= "2027-01-02";
    const p = k.make(rng(seedOf(tag)), k.lv);
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, key: k.key, why: k.why, grp: k.grp, gwhy: k.grp ? GRP_WHY[k.grp] : "", src: k.src.map((s) => SRC[s]), ...p };
  }
  const keyOf = (P) => `${P.kind}:${P.q}:${P.opts.slice().sort().join("/")}`;

  // part:hardPick:begin（shared-workflows の template/parts/data/hardPick.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function hardPick(date, pool, extra, n) { const ord = (a) => a.slice().sort((x, y) => seedOf("hard-order:" + x) - seedOf("hard-order:" + y)), p = ord(pool), e = ord(extra || []); while (p.length < 2 * n && e.length) p.push(e.shift()); const s = (Math.floor(Date.parse(date) / 864e5) * n) % p.length; return Array.from({ length: Math.min(n, p.length) }, (_, i) => p[(s + i) % p.length]); }
  // part:hardPick:end
  // 2026-12-24 から上級の種類は前の日と重ならないよう回して選ぶ（上級が前の日と同じ種類 63%。5種類から3つをでたらめに選ぶと6割重なる）。
  // 足りない種類は「ふつう」から足す。今日のむずかしい1問は上級の3種類のほかから選ぶ。過去の日の問題は変えない
  const HARD_ROT_FROM = "2026-12-24";
  const hardWin = (date) => hardPick(date, kindsOf(2), kindsOf(1), 3);
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0), 2), n = pickN(R, kindsOf(1), 2), h = pickN(R, date >= HARD_ROT_FROM ? kindsOf(2).filter((x) => !hardWin(date).includes(x)) : kindsOf(2), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  function hardTags(date) {
    if (date >= HARD_ROT_FROM) return hardWin(date).map((id, i) => `${id}|${date}:h${i}`);
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2).filter((x) => x !== dh), 3);
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }

  const SKYO = { KINDS, BY, GROUPS, GRP_WHY, LV, SRC, LABEL, SHORT, SETS, setText, marksOf, markSvg, sceneSvg, MEDIA, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = SKYO; else root.SKYO = SKYO;
})(typeof self !== "undefined" ? self : this);
