(function (root) {
  'use strict';
  const defaults = Object.freeze({version:1, mode:'reflex', order:'random', wpm:28, frequency:650,
    volume:50, recall:1.5, reveal:1, rest:0.5, count:50, groupLength:1, showCode:false,
    presets:['イロハニホ'], custom:'', selectionMode:'normal', voicedGroups:[], mixPlain:false});
  const limits = {wpm:[5,40,1], frequency:[300,1200,1], volume:[0,100,1],
    recall:[0,5,0.1], reveal:[0.2,5,0.1], rest:[0,3,0.1], count:[1,1000,1],
    groupLength:[1,5,1]};
  const maxJsonBytes = 64 * 1024;
  const maxCustomCharacters = 1024;
  const allowedKeys = Object.keys(defaults);
  const allowedSet = new Set(allowedKeys);
  const maxPresets = Object.keys(root.Wabun.presets).length;
  const voicedGroups = Object.freeze({
    'ガ行':Object.freeze({voiced:'ガギグゲゴ',plain:'カキクケコ',mark:'゛'}),
    'ザ行':Object.freeze({voiced:'ザジズゼゾ',plain:'サシスセソ',mark:'゛'}),
    'ダ行':Object.freeze({voiced:'ダヂヅデド',plain:'タチツテト',mark:'゛'}),
    'バ行':Object.freeze({voiced:'バビブベボ',plain:'ハヒフヘホ',mark:'゛'}),
    'パ行':Object.freeze({voiced:'パピプペポ',plain:'ハヒフヘホ',mark:'゜'})
  });
  const components = Object.freeze(Object.fromEntries(Object.values(voicedGroups).flatMap(group =>
    Array.from(group.voiced, (char,index) => [char,Object.freeze([group.plain[index],group.mark])]))));
  function normalizeDisplay(text) {
    return Array.from(text.normalize('NFC')).map(raw => {
      if (/^[が-ぽ]$/.test(raw)) return String.fromCharCode(raw.charCodeAt(0) + 0x60);
      return raw;
    }).join('');
  }
  function transmissionUnits(text) {
    return Array.from(normalizeDisplay(text)).flatMap(char => {
      if (Object.hasOwn(components,char)) return components[char];
      if (Object.hasOwn(root.Wabun.codes,char)) return [char];
      throw new Error(`未対応文字: ${char}`);
    });
  }
  function selectCharacters(data) {
    if (data.selectionMode === 'voiced') {
      const chosen=[], seen=new Set();
      for (const name of data.voicedGroups) {
        const group=voicedGroups[name];
        if (!group) continue;
        for (const char of group.voiced + (data.mixPlain ? group.plain : ''))
          if (!seen.has(char)) { seen.add(char); chosen.push(char); }
      }
      return {chosen,unsupported:[]};
    }
    const names=data.presets || [], custom=data.custom || '';
    const normalized=normalizeDisplay(names.map(name => root.Wabun.presets[name] || '').join('') + custom);
    const chosen=[], unsupported=[], seen=new Set();
    for (const raw of Array.from(normalized)) {
      if (/\s/.test(raw)) continue;
      const converted=root.Wabun.selectCharacters([],raw);
      const char=Object.hasOwn(components,raw) ? raw : converted.chosen[0];
      if (char) { if (!seen.has(char)) { seen.add(char); chosen.push(char); } }
      else if (!unsupported.includes(raw)) unsupported.push(raw);
    }
    return {chosen,unsupported};
  }
  function maximumUnits(data, characters) {
    const perCharacter=characters.some(char => Object.hasOwn(components,char)) ? 2 : 1;
    return data.count * data.groupLength * perCharacter;
  }
  function checkCustomLength(value) {
    if (typeof value !== 'string' || value.length > maxCustomCharacters * 2 ||
        Array.from(value).length > maxCustomCharacters)
      throw new Error('カスタム文字は1,024文字以内で入力してください。');
  }
  function validate(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new Error('設定データが不正です。');
    for (const key of Reflect.ownKeys(value))
      if (typeof key !== 'string' || !allowedSet.has(key))
        throw new Error(`許可されていない設定項目: ${String(key)}`);
    for (const key of allowedKeys)
      if (!['groupLength','selectionMode','voicedGroups','mixPlain'].includes(key) && !Object.hasOwn(value,key))
        throw new Error(`必須の設定項目がありません: ${key}`);
    const data = {};
    for (const key of allowedKeys)
      data[key] = !Object.hasOwn(value,key) ?
        (key === 'groupLength' ? 1 : key === 'selectionMode' ? 'normal' :
          key === 'voicedGroups' ? [] : key === 'mixPlain' ? false : undefined) : value[key];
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
    if (!['normal','voiced'].includes(data.selectionMode) ||
        !Array.isArray(data.voicedGroups) || data.voicedGroups.length > 5 ||
        data.voicedGroups.some(name => typeof name !== 'string' || !Object.hasOwn(voicedGroups,name)) ||
        new Set(data.voicedGroups).size !== data.voicedGroups.length || typeof data.mixPlain !== 'boolean')
      throw new Error('濁音・半濁音の選択設定が不正です。');
    if (typeof data.showCode !== 'boolean' || !Array.isArray(data.presets) ||
        data.presets.length > maxPresets ||
        data.presets.some(p => typeof p !== 'string' || !Object.hasOwn(root.Wabun.presets,p)) ||
        new Set(data.presets).size !== data.presets.length || typeof data.custom !== 'string')
      throw new Error('出題文字または表示設定が不正です。');
    checkCustomLength(data.custom);
    const normalSelection=selectCharacters({...data,selectionMode:'normal'});
    if (normalSelection.unsupported.length) throw new Error(`未対応文字: ${normalSelection.unsupported.join(' ')}`);
    const selection=selectCharacters(data);
    if (!selection.chosen.length) throw new Error('出題文字を1字以上選んでください。');
    if (maximumUnits(data,selection.chosen)>1000)
      throw new Error('総送信符号数は1,000以内にしてください。');
    data.presets = [...data.presets];
    data.voicedGroups = [...data.voicedGroups];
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
      const raw = localStorage.getItem('wabun-cw-trainer-v1');
      return raw ? parse(raw) : {...defaults, presets:[...defaults.presets],voicedGroups:[]};
    } catch (_) { return {...defaults, presets:[...defaults.presets],voicedGroups:[]}; }
  }
  function save(data) {
    const checked = validate(data);
    try { localStorage.setItem('wabun-cw-trainer-v1',JSON.stringify(checked)); }
    catch (_) { throw new Error('ブラウザに保存できません。JSONで保存してください。'); }
  }
  root.Wabun.settings = {defaults, limits, maxJsonBytes, maxCustomCharacters, voicedGroups,
    normalizeDisplay, transmissionUnits, selectCharacters, maximumUnits,
    checkCustomLength, validate, parse, load, save};
})(window);
