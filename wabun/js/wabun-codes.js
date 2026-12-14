(function (root) {
  'use strict';
  const source = 'https://laws.e-gov.go.jp/law/325M50080000017';
  const rows = [
    ['イ','.-'],['ロ','.-.-'],['ハ','-...'],['ニ','-.-.'],['ホ','-..'],
    ['ヘ','.'],['ト','..-..'],['チ','..-.'],['リ','--.'],['ヌ','....'],
    ['ル','-.--.'],['ヲ','.---'],['ワ','-.-'],['カ','.-..'],['ヨ','--'],
    ['タ','-.'],['レ','---'],['ソ','---.'],['ツ','.--.'],['ネ','--.-'],
    ['ナ','.-.'],['ラ','...'],['ム','-'],['ウ','..-'],['ヰ','.-..-'],
    ['ノ','..--'],['オ','.-...'],['ク','...-'],['ヤ','.--'],['マ','-..-'],
    ['ケ','-.--'],['フ','--..'],['コ','----'],['エ','-.---'],['テ','.-.--'],
    ['ア','--.--'],['サ','-.-.-'],['キ','-.-..'],['ユ','-..--'],['メ','-...-'],
    ['ミ','..-.-'],['シ','--.-.'],['ヱ','.--..'],['ヒ','--..-'],['モ','-..-.'],
    ['セ','.---.'],['ス','---.-'],['ン','.-.-.'],
    ['゛','..'],['゜','..--.'],
    ['1','.----'],['2','..---'],['3','...--'],['4','....-'],['5','.....'],
    ['6','-....'],['7','--...'],['8','---..'],['9','----.'],['0','-----'],
    ['ー','.--.-'],['、','.-.-.-'],['」','.-.-..'],['（','-.--.-'],['）','.-..-.']
  ];
  const codes = Object.freeze(Object.fromEntries(rows.map(([character, pattern]) =>
    [character, Object.freeze({ character, pattern, source })])));
  const presets = Object.freeze({
    'イロハニホ':'イロハニホ', 'ヘトチリヌ':'ヘトチリヌ',
    'ルヲワカヨ':'ルヲワカヨ', 'タレソツネ':'タレソツネ',
    'ナラムウヰ':'ナラムウヰ', 'ノオクヤマ':'ノオクヤマ',
    'ケフコエテ':'ケフコエテ', 'アサキユメ':'アサキユメ',
    'ミシヱヒモ':'ミシヱヒモ', 'セスン':'セスン', 'マモ':'マモ',
    '現代仮名46文字':'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン',
    '旧仮名を含む和文仮名48文字':'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヰヱヲン',
    '濁点・半濁点・長音':'゛゜ー', '数字':'1234567890',
    '対応する記号':'ー、」（）'
  });
  function normalizeCharacter(character) {
    if (/^[０-９]$/.test(character)) return String(character.charCodeAt(0) - 0xff10);
    if (character === 'ﾞ' || character === '゙') return '゛';
    if (character === 'ﾟ' || character === '゚') return '゜';
    if (character === '－' || character === '-') return 'ー';
    if (character === '(') return '（';
    if (character === ')') return '）';
    if (character === '，') return '、';
    if (/^[ぁ-ゖ]$/.test(character)) return String.fromCharCode(character.charCodeAt(0) + 0x60);
    return character;
  }
  function selectCharacters(presetNames, customText) {
    const chosen = [];
    const unsupported = [];
    const seen = new Set();
    const text = presetNames.map(name => presets[name] || '').join('') + (customText || '');
    for (const raw of Array.from(text)) {
      if (/\s/.test(raw)) continue;
      const character = normalizeCharacter(raw);
      if (codes[character]) {
        if (!seen.has(character)) { seen.add(character); chosen.push(character); }
      } else if (!unsupported.includes(raw)) unsupported.push(raw);
    }
    return { chosen, unsupported };
  }
  root.Wabun = root.Wabun || {};
  root.Wabun.codes = codes;
  root.Wabun.presets = presets;
  root.Wabun.selectCharacters = selectCharacters;
})(window);
