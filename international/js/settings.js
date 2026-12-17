(function (root) {
  'use strict';
  const appId = 'international-cw-trainer';
  const storageKey = 'international-cw-trainer-v1';
  const defaults = Object.freeze({appId, version:1, mode:'reflex', order:'random', wpm:28, frequency:650,
    volume:50, recall:1.5, reveal:1, rest:0.5, count:50, groupLength:1, showCode:false,
    presets:['A～J'], custom:''});
  const limits = {wpm:[5,40,1], frequency:[300,1200,1], volume:[0,100,1],
    recall:[0,5,0.1], reveal:[0.2,5,0.1], rest:[0,3,0.1], count:[1,1000,1],
    groupLength:[1,5,1]};
  const maxJsonBytes = 64 * 1024;
  const maxCustomCharacters = 1024;
  const allowedKeys = Object.keys(defaults);
  const allowedSet = new Set(allowedKeys);
  const maxPresets = Object.keys(root.InternationalCW.presets).length;
  function checkCustomLength(value) {
    if (typeof value !== 'string' || value.length > maxCustomCharacters * 2 ||
        Array.from(value).length > maxCustomCharacters)
      throw new Error('カスタム文字は1,024文字以内で入力してください。');
  }
  function validate(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new Error('設定データが不正です。');
    if (value.appId !== appId)
      throw new Error('このJSONは欧文CWトレーナー用ではありません。和文版の設定は読み込めません。');
    for (const key of Reflect.ownKeys(value))
      if (typeof key !== 'string' || !allowedSet.has(key))
        throw new Error(`許可されていない設定項目: ${String(key)}`);
    for (const key of allowedKeys)
      if (key !== 'groupLength' && !Object.hasOwn(value,key))
        throw new Error(`必須の設定項目がありません: ${key}`);
    const data = {};
    for (const key of allowedKeys)
      data[key] = key === 'groupLength' && !Object.hasOwn(value,key) ? 1 : value[key];
    if (data.version !== 1) throw new Error('設定ファイルの版に対応していません。');
    if (!['reflex','learn'].includes(data.mode) || !['sequential','random','shuffle'].includes(data.order))
      throw new Error('モードまたは出題方式が不正です。');
    for (const [key,[min,max,step]] of Object.entries(limits)) {
      const number = data[key];
      if (typeof number !== 'number' || !Number.isFinite(number) ||
          number < min - 1e-9 || number > max + 1e-9 ||
          Math.abs(number / step - Math.round(number / step)) > 1e-7)
        throw new Error(`${key} の値が範囲外です。`);
    }
    if (data.count * data.groupLength > 1000)
      throw new Error('総文字数は1,000文字以内にしてください。');
    if (typeof data.showCode !== 'boolean' || !Array.isArray(data.presets) ||
        data.presets.length > maxPresets ||
        data.presets.some(p => typeof p !== 'string' || !Object.hasOwn(root.InternationalCW.presets,p)) ||
        new Set(data.presets).size !== data.presets.length || typeof data.custom !== 'string')
      throw new Error('出題文字または表示設定が不正です。');
    checkCustomLength(data.custom);
    const selection = root.InternationalCW.selectCharacters(data.presets,data.custom);
    if (selection.unsupported.length) throw new Error(`未対応文字: ${selection.unsupported.join(' ')}`);
    if (!selection.chosen.length) throw new Error('出題文字を1字以上選んでください。');
    data.presets = [...data.presets];
    return data;
  }
  function parse(raw) {
    if (typeof raw !== 'string' || raw.length > maxJsonBytes)
      throw new Error('設定JSONは64KiB以下にしてください。');
    let value;
    try { value = JSON.parse(raw); }
    catch (_) { throw new Error('設定JSONの形式が不正です。'); }
    return validate(value);
  }
  function load() {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? parse(raw) : {...defaults, presets:[...defaults.presets]};
    } catch (_) { return {...defaults, presets:[...defaults.presets]}; }
  }
  function save(data) {
    const checked = validate(data);
    try { localStorage.setItem(storageKey,JSON.stringify(checked)); }
    catch (_) { throw new Error('ブラウザに保存できません。JSONで保存してください。'); }
  }
  root.InternationalCW.settings = {appId, storageKey, defaults, limits,
    maxJsonBytes, maxCustomCharacters, checkCustomLength, validate, parse, load, save};
})(window);
