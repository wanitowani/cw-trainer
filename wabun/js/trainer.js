(function (root) {
  'use strict';
  class Trainer {
    constructor(audio, update) {
      this.audio = audio; this.update = update; this.state = 'idle';
      this.generation = 0; this.timer = null; this.pendingWait = null;
      this.completed = 0; this.current = null; this.shuffleBag = [];
      this.recorded = []; this.currentRecorded = false; this.fixedScript = null; this.lastResult = null;
    }
    snapshot() { this.update({state:this.state, current:this.current, completed:this.completed,
      total:this.config?.count || 0, showAnswer:this.showAnswer || false,
      result:['idle','finished'].includes(this.state) ? this.lastResult : null}); }
    choose(offset = 0) {
      const chars = this.characters;
      if (this.config.order === 'sequential')
        return chars[(this.completed * (this.config.groupLength || 1) + offset) % chars.length];
      if (this.config.order === 'random') return chars[Math.floor(Math.random() * chars.length)];
      if (!this.shuffleBag.length) {
        this.shuffleBag = [...chars];
        for (let i=this.shuffleBag.length-1;i>0;i--) {
          const j = Math.floor(Math.random() * (i+1));
          [this.shuffleBag[i],this.shuffleBag[j]] = [this.shuffleBag[j],this.shuffleBag[i]];
        }
      }
      return this.shuffleBag.pop();
    }
    chooseGroup() {
      if (this.fixedScript) return this.fixedScript[this.completed];
      return Array.from({length:this.config.groupLength || 1},(_,index) => this.choose(index)).join('');
    }
    wait(seconds, generation) {
      return new Promise(resolve => {
        if (this.generation !== generation) { resolve(false); return; }
        this.pendingWait = resolve;
        this.timer = setTimeout(() => {
          this.timer = null; this.pendingWait = null;
          resolve(this.generation === generation);
        }, seconds * 1000);
      });
    }
    cancel() {
      this.generation++;
      if (this.timer !== null) clearTimeout(this.timer);
      this.timer = null;
      if (this.pendingWait) { this.pendingWait(false); this.pendingWait = null; }
      this.audio.stop();
    }
    async start(config, characters, fixedScript = null) {
      if (!['idle','finished'].includes(this.state)) return;
      const groupLength = config.groupLength === undefined ? 1 : config.groupLength;
      if (!Number.isInteger(groupLength) || groupLength < 1 || groupLength > 5 ||
          !Number.isInteger(config.count) || config.count < 1 || config.count * groupLength > 1000)
        throw new Error('総文字数は1,000文字以内にしてください。');
      const units=root.Wabun.settings.transmissionUnits;
      if (fixedScript && (!fixedScript.length || fixedScript.length * groupLength > 1000 ||
          fixedScript.some(group => typeof group !== 'string' ||
            Array.from(root.Wabun.settings.normalizeDisplay(group)).length !== groupLength) ||
          fixedScript.reduce((sum,group) => sum + units(group).length,0)>1000))
        throw new Error('再訓練できる出題原稿がありません。');
      if (!fixedScript && root.Wabun.settings.maximumUnits({...config,groupLength},characters)>1000)
        throw new Error('総送信符号数は1,000以内にしてください。');
      this.cancel();
      this.config = {...config, groupLength, count:fixedScript ? fixedScript.length : config.count,
        fixedManuscript:Boolean(fixedScript)};
      this.characters = [...characters]; this.completed = 0;
      this.current = null; this.shuffleBag = []; this.showAnswer = false;
      this.recorded = []; this.currentRecorded = false;
      this.fixedScript = fixedScript ? fixedScript.map(group => root.Wabun.settings.normalizeDisplay(group)) : null;
      this.lastResult = null;
      const generation = this.generation;
      this.state = 'preparing'; this.snapshot();
      try { await this.audio.prepare(); }
      catch (_) {
        if (this.generation === generation) { this.state = 'idle'; this.snapshot(); }
        throw new Error('音声を開始できません。開始ボタンを再度押してください。');
      }
      if (this.generation === generation && this.state === 'preparing') this.run(generation);
    }
    async run(generation) {
      while (this.generation === generation && this.completed < this.config.count) {
        if (!this.current) { this.current = this.chooseGroup(); this.currentRecorded = false; }
        this.showAnswer = this.config.mode === 'learn';
        this.state = 'playing'; this.snapshot();
        if (this.config.mode === 'learn' && !(await this.wait(0.3,generation))) return;
        let result;
        try { result = await this.audio.play(root.Wabun.settings.transmissionUnits(this.current)
          .map(char => root.Wabun.codes[char].pattern),
          this.config.wpm,this.config.frequency,this.config.volume); }
        catch (_) { this.stop(); this.update({error:'音声の再生に失敗しました。'}); return; }
        if (result.cancelled || this.generation !== generation) return;
        if (!this.currentRecorded) { this.recorded.push(this.current); this.currentRecorded = true; }
        if (this.config.mode === 'reflex') {
          this.state = 'recalling'; this.snapshot();
          const remaining = typeof result.endTime === 'number' && this.audio.context ?
            Math.max(0, result.endTime + this.config.recall - this.audio.context.currentTime) :
            this.config.recall;
          if (!(await this.wait(remaining,generation))) return;
          this.showAnswer = true;
          this.state = 'revealing'; this.snapshot();
          if (!(await this.wait(this.config.reveal,generation))) return;
        }
        this.state = 'resting'; this.showAnswer = false; this.snapshot();
        if (!(await this.wait(this.config.rest,generation))) return;
        this.completed++; this.current = null; this.snapshot();
      }
      if (this.generation === generation) {
        this.lastResult = {outcome:'finished', manuscript:[...this.recorded], config:{...this.config}};
        this.state = 'finished'; this.showAnswer = false; this.snapshot();
      }
    }
    pause() {
      if (!['playing','recalling','revealing','resting'].includes(this.state)) return;
      this.cancel(); this.state = 'paused'; this.showAnswer = false; this.snapshot();
    }
    async resume() {
      if (this.state !== 'paused') return;
      const generation = this.generation;
      this.state = 'preparing'; this.snapshot();
      try { await this.audio.prepare(); }
      catch (_) {
        if (this.generation === generation) { this.state = 'paused'; this.snapshot(); }
        throw new Error('音声を再開できません。再開ボタンを再度押してください。');
      }
      if (this.generation === generation && this.state === 'preparing') this.run(generation);
    }
    stop() {
      if (['idle','finished'].includes(this.state)) return;
      this.cancel(); this.state = 'idle'; this.current = null; this.completed = 0;
      this.lastResult = {outcome:'stopped', manuscript:[...this.recorded], config:{...this.config}};
      this.showAnswer = false; this.shuffleBag = []; this.snapshot();
    }
  }
  root.Wabun.manuscriptText = (chars, groupLength = 1) =>
    groupLength === 1 ? chars.join('') : chars.join(' ');
  root.Wabun.formatManuscript = (chars, groupSize, groupLength = 1) => {
    const text = [...chars];
    if (groupLength > 1) {
      if (!groupSize) return text.join(' ');
      const lines = [];
      for (let i = 0; i < text.length; i += groupSize)
        lines.push(text.slice(i,i + groupSize).join(' '));
      return lines.join('\n');
    }
    if (!groupSize) return text.join('');
    const groups = [];
    for (let i = 0; i < text.length; i += groupSize) groups.push(text.slice(i,i + groupSize).join(''));
    return groups.join(' ');
  };
  root.Wabun.Trainer = Trainer;
})(window);
