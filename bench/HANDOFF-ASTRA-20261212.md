# SANA LENS — ASTRA開発引継ぎ書
2026年12月12日（日本時間）

## 1. 目的
SANA LANGUAGE専用WebカメラOCR。SANA ENCYCLOPAEDIAの文章をスマートフォンでかざして、日本語・英語へリアルタイム復元する。Google Lensに似た体験を目指すが、正式alphabet-v3の文字を実際に光学認識することが本質。ページ番号・URL・正解本文の検索や生成AIによる補完は禁止。

## 2. リポジトリと現状
- リポジトリ: https://github.com/Masato-Nasu/SANA-LANGUAGE
- 開発ブランチ: https://github.com/Masato-Nasu/SANA-LANGUAGE/tree/sana-lens/optical-benchmark-20261210
- プレビュー: https://sana-lens-benchmark-20261210.sana-language.pages.dev/lens/
- 最新実機テスト対象・安定した開発版: LAB11
- LAB11のアプリ実装コミット: ee470e419d9fd4817dd492843d847ced60a159f2
- LAB11 lens/index.html のGit blob SHA: 8984ca2f7b34935522f04d40137542ccf8efb2f8
- 旧比較対象: sana-lens/optics-r29、sana-lens/paragraph-r30
- 百科事典: https://masato-lab.pages.dev/apps/sana-encyclopaedia/
- 直近の実機確認ページ: #11（楕円）、ほか#16–19も検証対象

この文書と実験ファイルを追加した後も、アプリ本体はLAB11のまま。LAB12は未採用・未デプロイの実験候補である。

## 3. ユーザーの要望
- コード修正ごとにユーザーへ再デプロイ、撮影、設定操作を要求しない。
- 作業環境で画像生成・OCR実行・精度測定・改修を自律反復する。
- 既存シンプルUI・日本語/英語切替・カメラ・自動保持・履歴・TXT・コピー・PWA・任意BYOKは維持。
- OCRと日本語復元は端末内で完結し、無料運用可能にする。
- 不明文字を誤って確定したり、欠落を文章の意味から生成補完しない。
- mainを無断上書きしない。十分検証された改修だけを開発プレビューへ。
- 現在、ユーザーとの実機検証を繰り返しすぎている。次の公開は意味のある改善が確認された時にまとめて行うこと。

## 4. 実装済み
- LAB1–9: 複数閾値・アップサンプリング・モアレ対策、6SEG投票・行の傾き補正、段組み検出、複数フレーム融合、文字候補の正式辞書照合、同じ紙面の登録と保持、右段の欠けた部分を誤訳しない処理。
- LAB7: 複数光学候補の選択。設定画面からOCR入力画像をPNG保存。
- LAB8: 静止画像・詳細読取もライブと同じ6フェーズ認識へ統合。設定の最上部にPNG保存ボタン。
- LAB9: 左段の末尾が右段に割り込む問題の対策。狭く切れた右段は「［…］（右段の一部が範囲外）」と表示。
- LAB10: 正式alphabet-v3形状のみから生成した学習画像による小型MLP（198入力、48隠れユニット、44種類の線分マスク、約99KBの重みを埋め込み）。既存光学認識と高確信度の線分照合を行う。不確かな候補を辞書で無理に決めない。
- LAB11: 自動読取範囲の位置・拡大率をアンカー座標へ補正。OCR行の複数一致から拡大率を推定し、画像指紋で照合する。右段欠けは観測時点でマーク。既存モデルは変更なし。

## 5. 直近の実機症状（LAB11）
ユーザーのコピー結果:
> ［自動読取・暫定翻訳］
> 図版11楕円と二つの［…］
> 図版11楕円と二つの雨天
> ［…］
> 平面上に異なる二つの点を置く。この二点を焦点とル呼ぶ。両方の焦点からの距離ルの和が一定である空点を集める。その二和が二つのル、焦点の間の距離より大きければ楕円がル、現れる。
> 現れる。ル、
> ［…］（右段の一部が範囲外）

事実: 主文の意味はほぼ通る。右段の混入は改善。一方で見出しと末尾の重複、不要な短い音・誤った単語、未読部分が残る。
これは実機結果であり、過去の再現試験の高精度は実機全般を保証しない。今回の報告はテキストのみで、対応する実際のフレーム系列は入手していない。

## 6. 定量評価とその限界
以下は評価用の写真切り出しまたはシミュレーション。辞書一致率は正答率と区別。CERは正解との編集距離 / 正解文字数（空白を含む）。

| 試験 | 比較結果 |
|---|---|
| LAB10 最新左段291文字・静止 | 0誤り |
| LAB10 同じ画像・移動再現 | 1誤り |
| LAB11 直近左段291文字・読取範囲拡縮 | LAB10 22誤り/14行 → LAB11 2誤り/13行 |
| LAB11 過去4枚・拡縮860文字 | LAB10 137誤り/46行 → LAB11 1誤り/40行 |
| LAB11 過去2枚・拡縮512文字 | LAB10 44誤り → LAB11 5誤り |
| LAB11 合成120枚 | CER 15.55% |
| LAB11 合成240枚（新規seed 68112） | CER 17.94% |
| LAB11 別ページ誤混入 | 各拡縮試験群0/10 |

合成画像のCERには無辞書ランダム文字・回収拒否が含まれる。純粋な光学OCR評価と翻訳可能性を分離する必要がある。静止写真、疑似移動、実機動画を混同しないこと。Androidの本当の処理時間・メモリは未測定。

LAB10モデル単体: 14,487文字学習、独立seedの4,158文字でマスク正答86.77%、別の4,183文字で86.52%。高確信度2,013文字は99.21%だが選択サブセット。鮮明な44マスクのテストは44/44。文字体系に同一マスクの別文字が存在するためマスク正答≠文字正答。

## 7. LAB12未公開候補（最優先で確認）
実験コード: bench/experimental-lab12-row-provenance.patch
実験用ハーネス: bench/evaluate-row-drift.mjs
結果: bench/lab12-experimental-results.json

内容:
1. 物理行に観測フレームIDを付与し、複数観測をまとめてもID履歴を保持。新しい読取でリセットし、再開だけではIDを再使用しない。
2. 同一フレームに共存した別行を、緩い類似性判定だけで消さない。別フレームで観測した、近い位置で高い文字列類似性を持つ行だけを重複候補とする。
3. ページ登録後、独立した3行以上の高信頼OCRが一貫して同じ位置の残差を示す場合、アンカー座標を再補正。
4. 記録した結果を比較し、既存の座標正規化と保持を維持。

既存写真に24フレームの変形と意図的な残差（x最大1.2%、y最大2.2%）を加える試験で、直近左段291文字はLAB11 90誤り/17行 → 候補24誤り/14行（正解13行）。改善したが完全ではない。
従来の拡縮試験（過去4枚・2枚）は既存精度維持。低信頼行を強い行に吸収する別候補は75誤りに悪化したため採用しない。
LAB12はまだ全回帰テスト・独立検証・実機確認が完了していない。絶対に公開済みと報告しないこと。パッチは検討用で適用後にテスト必須。

## 8. 重要ファイル
- lens/index.html: 内蔵光学エンジン、Web Worker、認識・翻訳・UI。
- index.html: 正式文字体系・辞書・文法。無断変更禁止。
- sw.js: PWAキャッシュ、版更新時のみ適切にIDを変更。
- tests/lens-r30.test.mjs、tests/lens-benchmark.test.mjs: 回帰テスト。
- bench/alphabet.json、alphabet.mjs: 正式マスク・座標。
- bench/generate.py、sentences.json: 再現可能な合成画像生成。
- bench/train-glyph-model.py、requirements-glyph.txt: 形状モデルの再現。
- bench/evaluate-phases.mjs、evaluate-motion.mjs、evaluate-crop-motion.mjs、evaluate-detailed.mjs、evaluate-row-drift.mjs: 画像/移動/静止/残差評価。
- bench/lab10-20261211.md、lab11-20261211.md、各results.json: 詳細な評価履歴。
- bench/camera-reference-*.json: 評価のみに用いる写真のcrop座標と正解文字列。元画像は私的な作業環境にあり、GitHubに原画像は未収録。実行環境に存在するものを確認し、なければ合成データで独立検証を進める。

主要関数: liveRead、fitSeparated、fitPitchWords、fitSilhouette、fitMLGlyphs、reconcileMeasuredGlyphs、fuseLiveFrames、selectOpticalRows、pageAlignment、cropPageAlignment、registerPage、alignPageObservations、samePageRow、mergePageRows、dedupePageRows、translatePageParagraphs、liveTick。

## 9. ASTRAへの作業指示
1. まずブランチを取得し、LAB11のテストを実行。候補パッチの差分を確認。
2. 重複の原因を単純な文字列重複除去に頼らず、物理座標・フレームID・行間隔・複数観測で解決。正当に繰り返される文章を削除しない。
3. 新しい乱数seedと未使用文章・記号を使った画像を生成し、古い方式・LAB11・候補を公平に比較。正解は評価段階でのみ参照。
4. 実機の劣化を再現する撮影の模擬（ぼけ、縮小、遠近、モアレ、露出、回転、読取範囲の変動、残差）と長時間のフレーム蓄積を試験。
5. OCR単体のCER/WER、行再現率、重複率、挿入率、文字欠落率、読取順序、辞書復元、処理時間、別ページ混入を分離測定。
6. 改善した仕組みを統合して回帰。精度が悪化した候補は採用しない。目標は鮮明合成99%以上、鮮明実写95%以上、行再現率95%以上。
7. 一連の開発と数値確認を行う。設計のみで終わらずコード・テスト・結果を残す。頻繁な実機試験をユーザーに要求しない。
8. mainの変更や本番反映はしない。次のプレビュー版をリリースする場合、バージョンとキャッシュは揃え、報告には実測値と限界を明記。

## 10. コマンド例
```bash
git clone --single-branch --branch sana-lens/optical-benchmark-20261210 https://github.com/Masato-Nasu/SANA-LANGUAGE.git
cd SANA-LANGUAGE
node tests/lens-r30.test.mjs
node tests/lens-benchmark.test.mjs
python bench/generate.py --alphabet bench/alphabet.json --corpus bench/sentences.json --count 240 --seed 77201 --out /tmp/sana-holdout
STRIDE=1 node bench/evaluate-phases.mjs /tmp/sana-holdout index.html lab11=lens/index.html
git apply --check bench/experimental-lab12-row-provenance.patch
# 候補は別作業ブランチで適用・検証
```

Cloudflareプロジェクト: sana-language。ユーザーのマシンはWrangler認証済み。こちらの開発環境にはデプロイ資格情報なし。対象プレビューのブランチ名は sana-lens-benchmark-20261210。正式な判定後のみ、クリーンなチェックアウトで以下を実行:
```bash
npx wrangler pages deploy . --project-name sana-language --branch sana-lens-benchmark-20261210
```
既存ユーザーファイルやホーム全体をデプロイしてはならない。これまでホームディレクトリで実行し失敗したことがあるため、クリーンな一時フォルダを使用。

## 11. 最終目標
人工言語SANAを、実際の文字形状だけから安定して読み取る翻訳装置。原文にない文章や単語は補完しないこと。残る認識誤りと重複を、実機に近い反復可能な検証で減らす。
