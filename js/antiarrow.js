/**
 * js/antiarrow.js
 * Chức năng: Chứa hằng số hướng mũi tên, hàm vẽ SVG mũi tên, công thức tăng cấp độ/tốc độ,
 *            bộ sinh lượt chơi và logic chấm đáp án / hết giờ cho game Anti-arrow.
 * Cách gọi:
 *   AntiArrowGame.DIRS / OPPOSITE_DIR / DIR_LABEL / KEY_MAP / arrowSVG(dir, size)
 *   AntiArrowGame.reset() / AntiArrowGame.updateHUD(score)
 *   AntiArrowGame.nextTrial(stimEl, context) / AntiArrowGame.evaluate(...) / AntiArrowGame.buildTimeoutRecord(...)
 * Phụ thuộc: TimerModule
 */
(function (global) {
  'use strict';

  const ARROW_DIRS = ['up', 'down', 'left', 'right'];
  const OPPOSITE_DIR = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const DIR_LABEL = { up: 'LÊN', down: 'XUỐNG', left: 'TRÁI', right: 'PHẢI' };

  const KEY_MAP = {
    arrowup: 'up',
    arrowdown: 'down',
    arrowleft: 'left',
    arrowright: 'right'
  };

  function arrowSVG(dir, size = 128) {
    const paths = {
      up: '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
      down: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
      left: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
      right: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>'
    };
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[dir] || ''}</svg>`;
  }

  function getLevelInfo(score) {
    const level = Math.min(7, 1 + Math.floor(score / 10));
    const timeoutMs = Math.max(800, 2000 - (level - 1) * 200);
    return { level, timeoutMs };
  }

  const AntiArrowGame = {
    id: 'antiarrow',
    DIRS: ARROW_DIRS,
    OPPOSITE_DIR: OPPOSITE_DIR,
    DIR_LABEL: DIR_LABEL,
    KEY_MAP: KEY_MAP,
    arrowSVG: arrowSVG,
    getLevelInfo: getLevelInfo,
    ui: {
      controlsId: 'controls-antiarrow',
      showLevelHud: true,
      hintText: 'Bấm HƯỚNG NGƯỢC LẠI với mũi tên · Dùng 4 phím mũi tên hoặc chạm nút'
    },

    lastArrow: null,
    maxLevel: 1,

    reset() {
      this.lastArrow = null;
      this.maxLevel = 1;
    },

    getMaxLevel() {
      return this.maxLevel;
    },

    updateHUD(score) {
      const { level, timeoutMs } = getLevelInfo(score);
      const levelEl = document.getElementById('hud-level');
      if (levelEl) {
        levelEl.textContent = `Cấp ${level} (${timeoutMs}ms)`;
      }
    },

    nextTrial(stimEl, context) {
      const availDirs = ARROW_DIRS.filter(d => d !== this.lastArrow);
      const dir = availDirs[Math.floor(Math.random() * availDirs.length)];
      this.lastArrow = dir;

      const { level, timeoutMs } = getLevelInfo(context.score);
      if (level > this.maxLevel) this.maxLevel = level;

      const trial = {
        arrow: dir,
        expected: OPPOSITE_DIR[dir],
        level,
        timeoutMs
      };

      stimEl.className = 'arrow-wrap';
      stimEl.style.color = 'var(--accent)';
      stimEl.innerHTML = arrowSVG(dir, 132);

      document.getElementById('trial-meta-line').textContent = `Giới hạn lượt này: ${timeoutMs}ms`;

      const bar = document.getElementById('trial-progress-fill');
      TimerModule.startTrialTimer(
        timeoutMs,
        (ratio) => { bar.style.width = `${ratio * 100}%`; },
        () => context.onTimeout()
      );

      return trial;
    },

    evaluate(trial, answer, n, rt, t) {
      TimerModule.clearTrialTimer();
      const correct = answer === trial.expected;
      return {
        correct,
        record: {
          n,
          arrow: trial.arrow,
          expected: trial.expected,
          answer,
          correct,
          rt,
          level: trial.level,
          timeout: false,
          t
        }
      };
    },

    buildTimeoutRecord(trial, n, t) {
      return {
        n,
        arrow: trial.arrow,
        expected: trial.expected,
        answer: '',
        correct: false,
        rt: trial.timeoutMs,
        level: trial.level,
        timeout: true,
        t
      };
    }
  };

  global.AntiArrowGame = AntiArrowGame;
})(window);
