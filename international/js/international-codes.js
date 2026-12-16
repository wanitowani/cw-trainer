(function (root) {
  'use strict';
  const source = 'https://laws.e-gov.go.jp/law/325M50080000017';
  // 無線局運用規則・別表第一号「2 欧文」。英数字36種、記号14種。
  const rows = [
    ['A','.-'],['B','-...'],['C','-.-.'],['D','-..'],['E','.'],
    ['F','..-.'],['G','--.'],['H','....'],['I','..'],['J','.---'],
    ['K','-.-'],['L','.-..'],['M','--'],['N','-.'],['O','---'],
    ['P','.--.'],['Q','--.-'],['R','.-.'],['S','...'],['T','-'],
    ['U','..-'],['V','...-'],['W','.--'],['X','-..-'],['Y','-.--'],['Z','--..'],
    ['1','.----'],['2','..---'],['3','...--'],['4','....-'],['5','.....'],
    ['6','-....'],['7','--...'],['8','---..'],['9','----.'],['0','-----'],
    ['.','.-.-.-'],[',','--..--'],[':','---...'],['?','..--..'],["'",'.----.'],
    ['-','-....-'],['(','-.--.'],[')','-.--.-'],['/','-..-.'],['=','-...-'],
    ['+','.-.-.'],['"','.-..-.'],['×','-..-'],['@','.--.-.']
  ];
  const codes = Object.freeze(Object.fromEntries(rows.map(([character, pattern]) =>
    [character, Object.freeze({ character, pattern, source })])));
  // 記号の分類は提供された欧文暗語練習原稿と暫定試験原稿に基づく。
  // その他の記号が試験に出ないことを意味しない。
  const symbolGroups = Object.freeze({confirmed:'/=', other:".,:?'-()\"+@×"});
  const symbolPresetName = character => `記号:${character}`;
  const presets = Object.freeze({
    'ABCDE':'ABCDE', 'FGHIJ':'FGHIJ', 'KLMNO':'KLMNO', 'PQRST':'PQRST',
    'UVWXYZ':'UVWXYZ', 'A～J':'ABCDEFGHIJ', 'A～O':'ABCDEFGHIJKLMNO',
    'A～T':'ABCDEFGHIJKLMNOPQRST', 'A～Z':'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    '数字0～9':'0123456789', '欧文記号':'.,:?\'-()/=+"×@',
    'B・D':'BD', 'U・V':'UV', 'E・I・S・H':'EISH', 'T・M・O':'TMO',
    'A・R・L':'ARL',
    ...Object.fromEntries([...symbolGroups.confirmed, ...symbolGroups.other]
      .map(character => [symbolPresetName(character),character]))
  });
  function normalizeCharacter(character) {
    if (/^[０-９]$/.test(character)) return String(character.charCodeAt(0) - 0xff10);
    if (/^[ａ-ｚ]$/.test(character)) return String.fromCharCode(character.charCodeAt(0) - 0xfee0).toUpperCase();
    if (/^[Ａ-Ｚ]$/.test(character)) return String.fromCharCode(character.charCodeAt(0) - 0xfee0);
    if (/^[a-z]$/.test(character)) return character.toUpperCase();
    const aliases = {'．':'.','，':',','：':':','？':'?','’':"'",'‘':"'",'－':'-',
      '（':'(','）':')','／':'/','＝':'=','＋':'+','“':'"','”':'"','＠':'@'};
    return aliases[character] || character;
  }
  function selectCharacters(presetNames, customText) {
    const chosen = [], unsupported = [], seen = new Set();
    const text = presetNames.map(name => presets[name] || '').join('') + (customText || '');
    for (const raw of Array.from(text)) {
      if (/\s/.test(raw)) continue;
      const character = normalizeCharacter(raw);
      if (codes[character]) {
        if (!seen.has(character)) { seen.add(character); chosen.push(character); }
      } else if (!unsupported.includes(raw)) unsupported.push(raw);
    }
    return {chosen, unsupported};
  }
  root.InternationalCW = root.InternationalCW || {};
  root.InternationalCW.codes = codes;
  root.InternationalCW.presets = presets;
  root.InternationalCW.symbolGroups = symbolGroups;
  root.InternationalCW.symbolPresetName = symbolPresetName;
  root.InternationalCW.selectCharacters = selectCharacters;
})(window);
