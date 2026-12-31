(function (root) {
  'use strict';
  const W = root.InternationalCW, form = document.getElementById('settings-form');
  const presetBox = document.getElementById('presets');
  const similarBox = document.getElementById('similar-groups');
  const symbolBoxes = {confirmed:[], other:[]};
  const symbolGroupInputs = {confirmed:document.getElementById('group-confirmed'),
    other:document.getElementById('group-other')};
  const message = document.getElementById('message');
  const resultPanel = document.getElementById('result-panel');
  const resultMessage = document.getElementById('result-message');
  let activeResult = null;
  for (const name of Object.keys(W.presets).filter(name =>
    name !== '欧文記号' && ![...W.symbolGroups.confirmed,...W.symbolGroups.other]
      .some(character => name === W.symbolPresetName(character)))) {
    const label = document.createElement('label'); label.className = 'preset';
    const input = document.createElement('input'); input.type = 'checkbox'; input.value = name;
    input.name = 'preset'; label.append(input, document.createTextNode(name)); presetBox.append(label);
  }
  for (const [name,characters] of Object.entries(W.settings.similarGroups)) {
    const label = document.createElement('label'); label.className = 'preset';
    const input = document.createElement('input'); input.type = 'checkbox'; input.value = name;
    input.name = 'similarGroup';
    label.append(input,document.createTextNode(`${name}（${characters}）`)); similarBox.append(label);
  }
  for (const [group,characters] of Object.entries(W.symbolGroups)) {
    const container = document.getElementById(`symbols-${group}`);
    for (const character of characters) {
      const label = document.createElement('label'); label.className = 'checkbox';
      const input = document.createElement('input'); input.type = 'checkbox';
      input.name = 'symbol'; input.value = W.symbolPresetName(character);
      label.append(input,document.createTextNode(character === '=' ? '=（BT）' : character));
      container.append(label); symbolBoxes[group].push(input);
      input.addEventListener('change',() => { syncSymbolGroups(); preview(); });
    }
    symbolGroupInputs[group].addEventListener('change',event => {
      for (const input of symbolBoxes[group]) input.checked = event.target.checked;
      syncSymbolGroups(); preview();
    });
  }
  function selectedPresets() {
    const generic = [...presetBox.querySelectorAll('input:checked')].map(input => input.value);
    const symbols = [...symbolBoxes.confirmed,...symbolBoxes.other];
    // 全記号選択時は従来のプリセット名と出題順を保つ。
    return [...generic,...(symbols.every(input => input.checked) ? ['欧文記号'] :
      symbols.filter(input => input.checked).map(input => input.value))];
  }
  function syncSymbolGroups() {
    const selected = [];
    for (const [group,inputs] of Object.entries(symbolBoxes)) {
      const count = inputs.filter(input => input.checked).length;
      symbolGroupInputs[group].checked = count === inputs.length;
      symbolGroupInputs[group].indeterminate = count > 0 && count < inputs.length;
      selected.push(...inputs.filter(input => input.checked).map(input => W.presets[input.value]));
    }
    document.getElementById('selected-symbols').textContent =
      selected.length ? `選択中の記号（${selected.length}字）：${selected.join(' ')}` : '選択中の記号：なし';
  }
  function setSymbols(confirmed,other) {
    for (const input of symbolBoxes.confirmed) input.checked = confirmed;
    for (const input of symbolBoxes.other) input.checked = other;
    syncSymbolGroups(); preview();
  }
  document.getElementById('exam-symbols').addEventListener('click',() => setSymbols(true,false));
  document.getElementById('all-symbols').addEventListener('click',() => setSymbols(true,true));
  document.getElementById('clear-symbols').addEventListener('click',() => setSymbols(false,false));
  document.getElementById('similar-all').addEventListener('click',() => {
    for (const input of similarBox.querySelectorAll('input')) input.checked = true;
    preview();
  });
  document.getElementById('similar-clear').addEventListener('click',() => {
    for (const input of similarBox.querySelectorAll('input')) input.checked = false;
    preview();
  });
  function put(data) {
    for (const key of ['mode','order','wpm','frequency','volume','recall','reveal','rest','count','groupLength','custom','selectionMode'])
      form.elements[key].value = data[key];
    form.elements.showCode.checked = data.showCode;
    for (const input of presetBox.querySelectorAll('input')) input.checked = data.presets.includes(input.value);
    for (const input of [...symbolBoxes.confirmed,...symbolBoxes.other])
      input.checked = data.presets.includes('欧文記号') || data.presets.includes(input.value);
    for (const input of similarBox.querySelectorAll('input'))
      input.checked = data.similarGroups.includes(input.value);
    syncSymbolGroups();
    preview();
  }
  function read(overrides = {}) {
    const data = {appId:W.settings.appId,version:1};
    for (const key of ['mode','order','custom','selectionMode']) data[key] = form.elements[key].value;
    for (const key of ['wpm','frequency','volume','recall','reveal','rest','count','groupLength']) {
      if (form.elements[key].value.trim() === '') throw new Error(`${key} を入力してください。`);
      data[key] = Number(form.elements[key].value);
    }
    data.showCode = form.elements.showCode.checked;
    data.presets = selectedPresets();
    data.similarGroups = [...similarBox.querySelectorAll('input:checked')].map(input => input.value);
    return W.settings.validate({...data,...overrides});
  }
  function preview() {
    syncSymbolGroups();
    const similar = form.elements.selectionMode.value === 'similar';
    document.getElementById('normal-selection').hidden = similar;
    document.getElementById('similar-selection').hidden = !similar;
    const total = Number(form.elements.count.value) * Number(form.elements.groupLength.value);
    document.getElementById('total-characters').textContent = Number.isFinite(total) ?
      String(total) : '—';
    document.getElementById('total-warning').textContent = total > 1000 ?
      '総文字数は1,000文字以内にしてください。' : '';
    const names = selectedPresets();
    try { W.settings.checkCustomLength(form.elements.custom.value); }
    catch (error) {
      document.getElementById('selected-count').textContent = '0';
      document.getElementById('selected-characters').textContent = '文字数の上限を超えています';
      document.getElementById('unsupported').textContent = error.message;
      document.getElementById('ambiguity').textContent = '';
      return;
    }
    const {chosen,unsupported} = W.settings.selectTrainingCharacters({
      selectionMode:form.elements.selectionMode.value,
      similarGroups:[...similarBox.querySelectorAll('input:checked')].map(input=>input.value),
      presets:names,custom:form.elements.custom.value
    });
    document.getElementById('selected-count').textContent = chosen.length;
    document.getElementById('selected-characters').textContent = chosen.join(' ' ) || '選択されていません';
    document.getElementById('unsupported').textContent = unsupported.length ? `未対応文字: ${unsupported.join(' ')}` : '';
    document.getElementById('ambiguity').textContent = chosen.includes('X') && chosen.includes('×') ?
      'X と × は同じ符号です。音だけでは区別できません。' : '';
  }
  function report(error) { message.textContent = error?.message || String(error); }
  function renderManuscript() {
    document.getElementById('manuscript').textContent = activeResult ?
      W.formatManuscript(activeResult.manuscript,Number(document.getElementById('group-size').value),
        activeResult.config.groupLength) : '';
  }
  function exportManuscript() {
    return activeResult.config.groupLength === 1 ? W.manuscriptText(activeResult.manuscript) :
      W.formatManuscript(activeResult.manuscript,Number(document.getElementById('group-size').value),
        activeResult.config.groupLength);
  }
  function renderResult(result) {
    if (activeResult === result) return;
    activeResult = result;
    resultPanel.hidden = !result;
    document.getElementById('manual-copy-label').hidden = true;
    resultMessage.textContent = '';
    if (!result) return;
    const config = result.config;
    const orderNames = {sequential:'順番出題',random:'完全ランダム',shuffle:'均等シャッフル'};
    document.getElementById('result-outcome').textContent = result.outcome === 'finished' ?
      '正常終了' : '途中停止（送信完了した文字群のみ）';
    document.getElementById('result-count').textContent =
      String(result.manuscript.length * config.groupLength);
    document.getElementById('result-groups').textContent = String(result.manuscript.length);
    document.getElementById('result-group-length').textContent = String(config.groupLength);
    const grouped = config.groupLength > 1;
    document.getElementById('group-size-label').textContent = grouped ?
      '原稿の表示形式（文字群の境界は保持）' : '原稿の表示形式';
    const options = document.getElementById('group-size').options;
    options[0].textContent = grouped ? '改行なし' : '区切りなし';
    options[1].textContent = grouped ? '5群ごとに改行' : '5文字区切り';
    options[2].textContent = grouped ? '10群ごとに改行' : '10文字区切り';
    document.getElementById('result-wpm').textContent = `${config.wpm} WPM`;
    for (const key of ['recall','reveal','rest'])
      document.getElementById(`result-${key}`).textContent = `${config[key]} 秒`;
    document.getElementById('result-order').textContent = config.fixedManuscript ?
      '同じ原稿で再訓練（固定順）' : orderNames[config.order];
    document.getElementById('retry-manuscript').disabled = result.manuscript.length === 0;
    document.getElementById('copy-manuscript').disabled = result.manuscript.length === 0;
    document.getElementById('download-manuscript').disabled = result.manuscript.length === 0;
    renderManuscript();
  }
  function update(view) {
    if (view.error) { message.textContent = view.error; return; }
    const stateNames = {idle:'待機中',preparing:'音声準備中',playing:'再生中',recalling:'想起中',revealing:'正解表示中',
      resting:'休止中',paused:'一時停止中',finished:'完了'};
    document.getElementById('state').textContent = stateNames[view.state] || view.state;
    const currentNumber = view.state === 'finished' ? view.total :
      (view.current ? view.completed + 1 : view.completed);
    document.getElementById('progress').textContent = `${currentNumber} / ${view.total || W.settings.defaults.count}`;
    const answer = document.getElementById('answer');
    const visible = view.showAnswer && view.current;
    answer.textContent = visible ? view.current : view.state === 'finished' ? '完了' :
      view.state === 'idle' ? '開始してください' : view.state === 'paused' ? '一時停止' : '？';
    answer.classList.toggle('placeholder',!visible);
    answer.classList.toggle('group-answer',Boolean(visible && view.current.length > 1));
    document.getElementById('code').textContent = visible && trainer.config.showCode ?
      [...view.current].map(char => W.codes[char].pattern.replaceAll('.', '・').replaceAll('-', '－')).join('　') : '';
    const locked = !['idle','finished'].includes(view.state);
    for (const element of form.querySelectorAll('input,select,button')) element.disabled = locked;
    document.getElementById('start').disabled = locked;
    document.getElementById('pause').disabled = !['playing','recalling','revealing','resting'].includes(view.state);
    document.getElementById('resume').disabled = view.state !== 'paused';
    document.getElementById('stop').disabled = !locked;
    renderResult(view.result);
  }
  const trainer = new W.Trainer(new W.audio.MorseAudio(),update);
  put(W.settings.load()); trainer.snapshot();
  form.addEventListener('submit',event => event.preventDefault());
  form.addEventListener('input',event => {
    // 親チェックボックスのchangeより前に子の状態から親を上書きしない。
    if (event.target !== symbolGroupInputs.confirmed && event.target !== symbolGroupInputs.other)
      preview();
  });
  async function startTraining(script = null, fixedGroupLength = null) {
    try {
      const fixedSelection = script && activeResult ? {
        selectionMode:activeResult.config.selectionMode,
        similarGroups:activeResult.config.similarGroups,
        presets:activeResult.config.presets, custom:activeResult.config.custom
      } : {};
      const config = read(script ? {...fixedSelection,groupLength:fixedGroupLength,count:script.length} : {});
      message.textContent = '';
      await trainer.start(config,W.settings.selectTrainingCharacters(config).chosen,script);
    } catch (error) { report(error); }
  }
  document.getElementById('start').addEventListener('click',() => startTraining());
  document.getElementById('new-manuscript').addEventListener('click',() => startTraining());
  document.getElementById('retry-manuscript').addEventListener('click',() => {
    if (activeResult?.manuscript.length)
      startTraining([...activeResult.manuscript],activeResult.config.groupLength);
  });
  document.getElementById('group-size').addEventListener('change',renderManuscript);
  document.getElementById('copy-manuscript').addEventListener('click',async () => {
    if (!activeResult?.manuscript.length) return;
    const raw = exportManuscript();
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(raw);
      resultMessage.textContent = '原稿をコピーしました。';
    } catch (_) {
      const manualLabel = document.getElementById('manual-copy-label');
      const manual = document.getElementById('manual-copy');
      manual.value = raw; manualLabel.hidden = false; manual.focus(); manual.select();
      resultMessage.textContent = '自動コピーできませんでした。下の原稿を選択して手動でコピーしてください。';
    }
  });
  document.getElementById('download-manuscript').addEventListener('click',() => {
    if (!activeResult?.manuscript.length) return;
    try {
      const blob = new Blob([exportManuscript()],{type:'text/plain;charset=utf-8'});
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = url; link.download = 'cw-manuscript-v0.1.6.txt'; link.click();
      setTimeout(() => URL.revokeObjectURL(url),1000);
      resultMessage.textContent = 'TXTの保存を開始しました。';
    } catch (_) { resultMessage.textContent = 'TXTを保存できませんでした。'; }
  });
  document.getElementById('pause').addEventListener('click',() => trainer.pause());
  document.getElementById('resume').addEventListener('click',async () => {
    try { await trainer.resume(); } catch (error) { report(error); }
  });
  document.getElementById('stop').addEventListener('click',() => { trainer.stop(); message.textContent = ''; });
  document.getElementById('save').addEventListener('click',() => {
    try { W.settings.save(read()); message.textContent = 'ブラウザに保存しました。'; }
    catch (error) { report(error); }
  });
  document.getElementById('restore').addEventListener('click',() => {
    try {
      const raw = localStorage.getItem(W.settings.storageKey);
      if (!raw) { message.textContent = 'ブラウザに保存された設定がありません。'; return; }
      put(W.settings.parse(raw));
      message.textContent = '保存設定を復元しました。';
    } catch (error) { report(error); }
  });
  document.getElementById('export').addEventListener('click',() => {
    try {
      const blob = new Blob([JSON.stringify(read(),null,2)],{type:'application/json'});
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = url; link.download = 'international-cw-settings-v1.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(url),1000);
      message.textContent = '設定を JSON で保存しました。';
    } catch (error) { report(error); }
  });
  document.getElementById('import').addEventListener('change',async event => {
    const file = event.target.files[0]; if (!file) return;
    try {
      if (!Number.isSafeInteger(file.size) || file.size > W.settings.maxJsonBytes)
        throw new Error('設定JSONファイルは64KiB以下にしてください。');
      put(W.settings.parse(await file.text()));
      message.textContent = '設定を読み込みました。';
    }
    catch (error) { report(error); }
    event.target.value = '';
  });
})(window);
