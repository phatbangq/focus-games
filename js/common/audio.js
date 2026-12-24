/**
 * js/common/audio.js
 * Chức năng: Tạo âm thanh phản hồi (đúng, sai, đếm ngược, bắt đầu) bằng Web Audio API không cần file âm thanh ngoài.
 * Cách gọi:
 *   AudioModule.enabled = true/false;
 *   AudioModule.unlock(); // Gọi khi người dùng tương tác lần đầu
 *   AudioModule.playCorrect() / AudioModule.playWrong() / AudioModule.playTick() / AudioModule.playStart()
 */
(function (global) {
  'use strict';

  const AudioModule = {
    ctx: null,
    enabled: true,

    unlock() {
      if (!this.ctx) {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },

    playTone(freq, durationMs, type = 'sine', peakGain = 0.08) {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + durationMs / 1000 + 0.02);
      } catch { /* ignore audio errors */ }
    },

    playCorrect() { this.playTone(880, 48, 'sine', 0.07); },
    playWrong() { this.playTone(210, 115, 'triangle', 0.09); },
    playTick() { this.playTone(520, 55, 'sine', 0.05); },
    playStart() { this.playTone(740, 140, 'sine', 0.08); }
  };

  global.AudioModule = AudioModule;
})(window);
