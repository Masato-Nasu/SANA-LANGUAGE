# SANA Language

**語根ひとつから、語族が規則的に立ち上がる。**  
英語ゼロ・不規則ゼロ・生成的な人工言語。

![SANA Language screenshot](screenshot1.png)

## Live Demo

https://sana-language.pages.dev

## About

SANA は、語根と公開された規則から語を生成する人工言語／翻訳実験です。
同じ入力からは常に同じ語が生成され、語根・派生・品詞・文法標識を分解して扱えることを重視しています。

v1.4.0-alpha.10 は約 51,900 語根を収録し、PWA としてホーム画面へのインストールとオフライン起動に対応しています。

## Features

- 語根から動詞活用・派生語・品詞を決定的に生成
- 日本語 → SANA 変換
- SANA → 日本語の再構成
- 6SEG alphabet-v3 表示・画像保存
- 6SEG画像の形状読取
- SANA / 日本語のコピー・テキスト保存
- 語根辞書の検索とユーザー語根追加
- PWA対応（インストール / Service Worker / オフライン起動）

## PWA

HTTPS で公開すると、対応ブラウザからホーム画面へインストールできます。
初回オンライン読み込み後は、アプリシェルが Service Worker にキャッシュされ、オフラインでも起動できます。

## Deploy to Cloudflare Pages

```bash
npx wrangler pages deploy . --project-name sana-language
```

デプロイ時は、このリポジトリの `index.html`、`sana-numerals.js`、`manifest.webmanifest`、`sw.js`、`icons/` が同じルート階層にある状態で公開してください。

## Japanese lexical data / 日本語語彙データについて

SANA の日本語語彙処理の一部では、国立国語研究所が公開する
**『現代日本語書き言葉均衡コーパス』短単位語彙表 ver.1.0**
を参照して作成した加工語彙データを使用しています。

**出典**  
国立国語研究所  
『現代日本語書き言葉均衡コーパス』短単位語彙表 ver.1.0

**Original edited dataset copyright**  
National Institute for Japanese Language and Linguistics (NINJAL)  
国立国語研究所

SANA は、BCCWJ 語彙表そのもの、元データの頻度数値、頻度順位、ジャンル別頻度等を再配布しません。
SANA 内で使用・表示される語彙上の指標や分類がある場合、それらは開発者が独自に算出・設計したものであり、国立国語研究所による分類・評価・保証を示すものではありません。

本利用形態については国立国語研究所へ照会を行い、問題ない旨の回答を得ています（2026年7月）。
本プロジェクトは現在、無料・広告なし・非営利で公開しています。
広告、有料機能、寄付・スポンサー収入、法人向け提供など営利性を伴う形へ変更する場合は、変更前に国立国語研究所へ改めて確認する方針です。

元となるコーパスおよび語彙表には解析誤りが含まれる可能性があり、SANA の語彙情報についても完全な正確性を保証するものではありません。

### English note

Parts of SANA's Japanese lexical resources were created with reference to the **Balanced Corpus of Contemporary Written Japanese (BCCWJ) Short Unit Word Frequency List ver.1.0**, published by NINJAL.
SANA does not redistribute the original frequency list, raw frequency values, rankings, or register-specific frequency data. Any learning-oriented labels or classifications used by SANA are independently designed by the developer and are not evaluations or guarantees made by NINJAL.

## Version

`v1.4.0-alpha.10`

- ひらがな表記の定型挨拶（こんにちは・こんばんは・おやすみなさい）を辞書に追加
- 擬態語「ぎゅうぎゅう」・助数接尾「日目」を辞書に追加
- 動詞「ほどく」「ほどける」、副詞「先ほど」、名詞「円板・円周・円周率・一周・周・三葉」を追加
- 全動詞監査により一段活用クラス未登録31語を修正（過ぎる・駆ける・寝る・変える・得る等。「過ぎた」が 過＋ぎ＋た に断片化していた）
- 分野別プローブ235語により辞書欠落31語を追加（番目・枚目・回目・冊・匹・素数・写像・数列・級数・せっかく・もちろん・けっこう等）
- 単漢字白リストに 枚・回・数・個・何・頃・非・逆 を追加（辞書所収なのに漢字連続列の被覆に使えなかった）
- 未知文字に隣接する1文字かな語彙（名詞・副詞）を未知列ごと可逆リテラルへ統合する分割規則を追加（「ぎゅうぎゅう」型の単字サラダを構造的に防止。助詞・動詞トークンは対象外）
- 動詞「応える」（一段）「擦りむく」、名詞「手加減」「ぞう」、副詞「ぞっと」、終助詞「ぞ」（hezo、よ・ね系の文法トークン）を追加。単字白リストに「僕」を追加
- 否定標識を `un` から `nu` へ変更。`un ko...` の連続を避け、発音上の不快な偶然を解消。alpha.9以前の `un` は復号互換のみ維持
- NINJAL照会結果（利用可の回答）を出典表記へ反映
- BCCWJ reference / attribution notice
- GitHub-ready PWA package
- 6SEG alphabet-v3

## Author

**Masato Nasu / 那須 雅人**

### alpha.10 cache hotfix
- `index.html` / `sw.js` の旧版キャッシュ残留を防止
- Service Worker を `updateViaCache: "none"` で登録
- 新しい Service Worker はインストール後すぐ `skipWaiting()`
- Cloudflare Pages 用 `_headers` で `index.html` と `sw.js` を no-cache/no-store

## 数詞と発音仕様

6SEG alphabet-v3 の数字字形、変換結果、コピー・保存形式は従来どおりです。発音用の文字列は既存の数値表記から別途生成します。以下の読みは、辞書の追加や登録順にかかわらず固定です。

| 数字 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 読み | roze | chiii | ni | nsa | nyo | goi | kuroi | chishia | chihai | kyue |

- 0〜5、7、8は既存語根です。6の `kuroi` と9の `kyue` は「ろく」「きゅう」に既存のモーラ反転と衝突回避を適用した形です。数詞には品詞語尾を付けません。
- 十・百・千・万はそれぞれ `ju`、`kuhya`、`nseni`、`nma` です。「千」の語根は「せん」に既存の生成規則を適用した `nse2` で、衝突回避接尾の `2` を `ni` と発音して一語の `nseni` にします。これらの新規形は既存の語根と衝突しません。
- 整数は右から4桁ずつ区切り、上位から読みます。各桁の係数を桁名の前に置き、係数が1なら桁名だけを読みます。一の位は数字自体を読み、値が0の桁や4桁組は飛ばします。整数全体が0の場合は `roze` です。先頭ゼロを含む数字列は表記どおり一桁ずつ読みます。
- 万より上の4桁組は `[係数] take [十進指数の各桁] take` と読みます。係数1は省略します。両端の `take` が指数の範囲です。たとえば 300,000,002 は `nsa take chihai take ni`、1,000,000,000,003 は `take chiii ni take nsa` です。
- 負号は `fui`、明示された正号は `iseo`、小数点は `ntea` です。小数部のゼロも一桁ずつ読みます。たとえば −0.050 は `fui roze ntea roze goi roze` です。数量の3桁区切りカンマは発音しません。
- 日付は `年/月/日` の各数値を `nne`・`kitsu`・`chini` で標示します。和文の `2026年11月30日` と `2026-11-30`、`2026/11/30` に対応し、グレゴリオ暦で実在する日付を受け付けます。
- 時刻は `ji`・`nbua`・`ubyo` で時・分・秒を標示します。`09:05`、`09:05:00`、`9時5分`、`9時5分0秒` に対応し、時は0〜23、分・秒は0〜59です。年月日・時刻の各欄の先頭ゼロは発音しません。
- 型番・識別番号は数字部分を常に一桁ずつ読み、文字や区切り記号は出力に残します。たとえば `AB-0012` は `AB- roze roze chiii ni` です。数字だけの識別番号も、呼び出し元が識別番号として指定できます。

### 発音モジュール

ブラウザーでは `<script src="./sana-numerals.js"></script>` で `globalThis.SanaNumerals` が利用でき、Node.jsでは `require("./sana-numerals.js")` で読み込めます。モジュールはDOM・ネットワーク・AIに依存しません。入力には元の表記を文字列で渡してください。たとえば次のように使います。

```js
SanaNumerals.pronounceNumber("1000");        // "nseni"
SanaNumerals.pronounceDate("2026-11-30");    // 年、月、日のSANA読み
SanaNumerals.pronounceTime("09:05");        // "kyue ji goi nbua"
SanaNumerals.pronounceIdentifier("123");    // "chiii ni nsa"
SanaNumerals.pronounceText("温度は−0.050度");
```

`pronounceNumber`、`pronounceDate`、`pronounceTime` は書式・値が範囲外なら `null` を返します。`pronounceText` は文章中で有効な日付、時刻、数量を優先し、残るASCII系の英数字列やハイフン・ピリオド・スラッシュで連結された識別子を一桁読みします。このため日付に似た識別番号などは `pronounceIdentifier` で明示してください。既存SANA語根やリテラルの中の数字を保持しながら独立した数字表記を読む場合は、`pronounceText(text, { sana: true })` を使います。このモードでは、数字の間にある `lit-2c` と `lit-2e` も数量のカンマ・小数点として認識します。全角数字は発音時だけ半角数字と同様に解釈します。数量は任意桁の十進文字列として扱います。

回帰テストは `node --test tests/numerals.test.cjs` で実行できます。
