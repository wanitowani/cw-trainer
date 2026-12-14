# SECURITY

対象：CW Trainer Ver.0.1.2。実機受入とGitHub公開は未完了です。

公開Web版の和文・欧文アプリとトップページにはmeta CSPを適用します。外部通信、外部スクリプト、eval、プラグイン読み込みを許可しません。オフラインZIPと単一HTMLにはこのCSPを適用していません。meta CSPではframe-ancestorsやReport-Onlyを適用できません。

脆弱性はGitHub Private vulnerability reportingで非公開報告する方針です。予定する入口：[非公開で脆弱性を報告する](https://github.com/wanitowani/cw-trainer/security/advisories/new)。リポジトリ作成後に機能を有効化し、入口が利用可能であることを確認します。それまではリンクは利用できません。公開Issueに認証情報や個人情報を書かないでください。
