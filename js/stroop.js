/**
 * js/stroop.js
 * Chức năng: Chứa hằng số màu sắc, phím tắt, bộ sinh lượt chơi (65% nhiễu / 35% khớp)
 *            và logic chấm điểm từng lượt cho game Stroop Test.
 * Cách gọi:
 *   StroopGame.COLORS / StroopGame.KEY_MAP / StroopGame.ui
 *   StroopGame.reset() / StroopGame.nextTrial(stimEl) / StroopGame.evaluate(trial, answer, n, rt, t)
 */
(function (global) {
  'use strict';

  const STROOP_COLORS = [
    { id: 'red', label: 'ĐỎ', keyNum: '1', keyChar: 'R', cssVar: '--stroop-red' },
    { id: 'blue', label: 'XANH DƯƠNG', keyNum: '2', keyChar: 'B', cssVar: '--stroop-blue' },
    { id: 'green', label: 'XANH LÁ', keyNum: '3', keyChar: 'G', cssVar: '--stroop-green' },
    { id: 'yellow', label: 'VÀNG', keyNum: '4', keyChar: 'Y', cssVar: '--stroop-yellow' }
  ];

  const KEY_MAP = {
    '1': 'red', r: 'red',
    '2': 'blue', b: 'blue',
    '3': 'green', g: 'green',
    '4': 'yellow', y: 'yellow'
  };

  const StroopGame = {
    id: 'stroop',
    COLORS: STROOP_COLORS,
    KEY_MAP: KEY_MAP,
    ui: {
      controlsId: 'controls-stroop',
      showLevelHud: false,
      hintText: 'Hãy bấm MÀU CỦA CHỮ · Phím tắt: 1, 2, 3, 4 hoặc R, B, G, Y'
    },

    lastWord: null,
    lastColor: null,

    reset() {
      this.lastWord = null;
      this.lastColor = null;
    },

    getMaxLevel() {
      return 1;
    },

    nextTrial(stimEl) {
      // 65% incongruent, 35% congruent; never repeat exact word or exact color
      const isIncongruent = Math.random() < 0.65;
      const availColors = STROOP_COLORS.filter(c => c.id !== this.lastColor);
      const colorObj = availColors[Math.floor(Math.random() * availColors.length)];

      let wordObj;
      if (isIncongruent) {
        const availWords = STROOP_COLORS.filter(w => w.id !== colorObj.id && w.label !== this.lastWord);
        wordObj = availWords[Math.floor(Math.random() * availWords.length)];
      } else {
        wordObj = colorObj.label !== this.lastWord
          ? colorObj
          : STROOP_COLORS.find(w => w.id !== colorObj.id && w.label !== this.lastWord);
      }

      const actualType = wordObj.id === colorObj.id ? 'congruent' : 'incongruent';
      this.lastWord = wordObj.label;
      this.lastColor = colorObj.id;

      stimEl.className = 'stroop-word';
      stimEl.style.color = `var(${colorObj.cssVar})`;
      stimEl.textContent = wordObj.label;

      return {
        word: wordObj.label,
        color: colorObj.id,
        type: actualType
      };
    },

    evaluate(trial, answer, n, rt, t) {
      const correct = answer === trial.color;
      return {
        correct,
        record: {
          n,
          word: trial.word,
          color: trial.color,
          type: trial.type,
          answer,
          correct,
          rt,
          t
        }
      };
    }
  };

  global.StroopGame = StroopGame;
})(window);
