/**
 * js/common/timer.js
 * Chức năng: Quản lý đếm ngược 3-2-1 trước ván, bộ đếm thời gian phiên chơi (neo theo performance.now)
 *            và bộ đếm giới hạn từng lượt (dùng cho Anti-arrow).
 * Cách gọi:
 *   TimerModule.startCountdown(onComplete)
 *   TimerModule.startSessionTimer(durationMs, onTick, onFinish)
 *   TimerModule.startTrialTimer(limitMs, onProgress, onTimeout)
 *   TimerModule.clearTrialTimer() / TimerModule.stopAll()
 * Phụ thuộc: AudioModule
 */
(function (global) {
  'use strict';

  const TimerModule = {
    rafId: null,
    countdownTimer: null,
    trialTimeoutId: null,
    trialRafId: null,

    stopAll() {
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
      if (this.countdownTimer) { clearInterval(this.countdownTimer); this.countdownTimer = null; }
      if (this.trialTimeoutId) { clearTimeout(this.trialTimeoutId); this.trialTimeoutId = null; }
      if (this.trialRafId) { cancelAnimationFrame(this.trialRafId); this.trialRafId = null; }
    },

    startCountdown(onComplete) {
      this.stopAll();
      const layer = document.getElementById('countdown-layer');
      const numEl = document.getElementById('countdown-number');
      const ring = document.getElementById('countdown-ring-fg');
      const stim = document.getElementById('stimulus');

      stim.innerHTML = '';
      layer.classList.remove('hidden');

      let count = 3;
      const circumference = 377;

      const showStep = () => {
        numEl.textContent = String(count);
        ring.style.transition = 'none';
        ring.style.strokeDashoffset = '0';
        void ring.offsetWidth;
        ring.style.transition = 'stroke-dashoffset 0.95s linear';
        ring.style.strokeDashoffset = String(circumference);
        AudioModule.playTick();
      };

      showStep();
      this.countdownTimer = setInterval(() => {
        count -= 1;
        if (count > 0) {
          showStep();
        } else {
          clearInterval(this.countdownTimer);
          this.countdownTimer = null;
          layer.classList.add('hidden');
          AudioModule.playStart();
          onComplete();
        }
      }, 1000);
    },

    startSessionTimer(durationMs, onTick, onFinish) {
      const startAt = performance.now();
      const loop = (now) => {
        const elapsed = now - startAt;
        const remaining = Math.max(0, durationMs - elapsed);
        onTick(remaining, elapsed);
        if (remaining <= 0) {
          this.rafId = null;
          onFinish();
          return;
        }
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    },

    startTrialTimer(limitMs, onProgress, onTimeout) {
      this.clearTrialTimer();
      const startAt = performance.now();
      const tick = (now) => {
        const elapsed = now - startAt;
        const ratio = Math.max(0, 1 - elapsed / limitMs);
        onProgress(ratio);
        if (ratio > 0) {
          this.trialRafId = requestAnimationFrame(tick);
        }
      };
      this.trialRafId = requestAnimationFrame(tick);
      this.trialTimeoutId = setTimeout(() => {
        this.clearTrialTimer();
        onTimeout();
      }, limitMs);
    },

    clearTrialTimer() {
      if (this.trialTimeoutId) { clearTimeout(this.trialTimeoutId); this.trialTimeoutId = null; }
      if (this.trialRafId) { cancelAnimationFrame(this.trialRafId); this.trialRafId = null; }
    }
  };

  global.TimerModule = TimerModule;
})(window);
