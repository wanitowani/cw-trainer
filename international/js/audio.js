(function (root) {
  'use strict';
  function unitSeconds(wpm) { return 1.2 / wpm; }
  function events(pattern, wpm) {
    const unit = unitSeconds(wpm);
    const result = [];
    let cursor = 0;
    const letters = Array.isArray(pattern) ? pattern : [pattern];
    for (let letter=0; letter<letters.length; letter++) {
      const marks = letters[letter];
      for (let i=0; i<marks.length; i++) {
        const length = (marks[i] === '-' ? 3 : 1) * unit;
        result.push({start:cursor, end:cursor + length});
        cursor += length + (i < marks.length - 1 ? unit : 0);
      }
      if (letter < letters.length - 1) cursor += 3 * unit;
    }
    return {events:result, duration:cursor};
  }
  class MorseAudio {
    constructor() { this.context = null; this.active = null; }
    async prepare() {
      if (!this.context || this.context.state === 'closed') this.context = new AudioContext();
      if (this.context.state === 'suspended') await this.context.resume();
    }
    play(pattern, wpm, frequency, volume) {
      if (!this.context || this.context.state !== 'running') throw new Error('音声を開始できません。');
      this.stop();
      const context = this.context;
      const osc = context.createOscillator();
      const gain = context.createGain();
      const plan = events(pattern,wpm);
      const start = context.currentTime + 0.03;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency,start);
      gain.gain.setValueAtTime(0,start);
      const amplitude = volume / 100 * 0.25;
      for (const event of plan.events) {
        const begin = start + event.start, end = start + event.end;
        gain.gain.setValueAtTime(0,begin);
        gain.gain.linearRampToValueAtTime(amplitude,begin + 0.004);
        gain.gain.setValueAtTime(amplitude,end - 0.004);
        gain.gain.linearRampToValueAtTime(0,end);
      }
      osc.connect(gain).connect(context.destination);
      return new Promise(resolve => {
        const active = {osc,gain,resolve};
        this.active = active;
        osc.onended = () => {
          if (this.active === active) this.active = null;
          gain.disconnect();
          resolve({cancelled:false, endTime:start + plan.duration});
        };
        osc.start(start);
        osc.stop(start + plan.duration + 0.01);
      });
    }
    stop() {
      const active = this.active;
      if (!active) return;
      this.active = null;
      active.osc.onended = null;
      active.gain.disconnect();
      try { active.osc.stop(); } catch (_) { /* already ended */ }
      active.resolve({cancelled:true});
    }
  }
  root.InternationalCW.audio = {unitSeconds, events, MorseAudio};
})(window);
