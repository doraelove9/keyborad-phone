# keyborad-phone

スマホでも右上のオプションマークから英数字・記号の仮想キーボードを開き、JavaScript の `keydown` / `keypress` / `keyup` イベントを発火できる軽量ライブラリです。

- **GitHub Pages URL**: `https://doraelove9.github.io/keyborad-phone/`
- **Script URL**: `https://doraelove9.github.io/keyborad-phone/keyborad-phone.js`

## 導入方法

HTML に以下を追加するだけで使えます。

```html
<script src="https://doraelove9.github.io/keyborad-phone/keyborad-phone.js"></script>
<script>
  keyborad.output = true;
</script>
```

## API

### `keyborad.output` (`boolean`)
- `true` にすると、画面右上に常時追従するオプションマークが表示されます。クリックすると英数字・記号の仮想キーボードが開きます。
- `false` にすると、オプションマークと仮想キーボードを非表示にします。

### `isKeyOption()` (`boolean`)
オプション画面（仮想キーボード）が現在開いているかを `true` / `false` で返します。

```js
if (isKeyOption()) {
  console.log('オプション画面が開いています');
}
```

### `isKey(event?)` (`boolean`)
このライブラリの仮想キーによる入力か、本物のキーボードからの入力かを `Boolean` で返します。
- `true`: `keyborad-phone` の仮想キー
- `false`: 本物のキーボード

```js
window.addEventListener('keydown', (e) => {
  console.log('ライブラリ由来？:', isKey(e)); // e を省略して isKey() も可
});
```

## GitHub Pages 公開手順

1. GitHub で `doraelove9/keyborad-phone` リポジトリを作成します。
2. `keyborad-phone.js`、`index.html`、`README.md` を `main` ブランチにプッシュします。
3. リポジトリの **Settings > Pages** を開き、Source に **Deploy from a branch**、Branch に **main / (root)** を選択して保存します。
4. 数分後に `https://doraelove9.github.io/keyborad-phone/` で公開されます。
