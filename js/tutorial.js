/**
 * js/tutorial.js
 * Chức năng: Điều khiển màn hướng dẫn luật chơi và 3 lượt luyện tập thử (không tính giờ, không lưu điểm)
 *            cho cả Stroop Test và Anti-arrow.
 * Cách gọi:
 *   TutorialController.open(game) // 'stroop' hoặc 'antiarrow'
 *   TutorialController.resetPractice() / TutorialController.answer(value)
 * Phụ thuộc: AudioModule, StroopGame, AntiArrowGame, AppRouter (lúc chạy)
 */
(function (global) {
  'use strict';

  const TutorialController = {
    game: 'stroop',
    step: 0,
    current: null,
    active: false,

    open(game) {
      this.game = game;
      this.step = 0;
      this.active = true;
      AppRouter.show('tutorial');

      const isStroop = game === 'stroop';
      document.getElementById('tut-title').textContent = isStroop ? 'Luật chơi: Stroop Test' : 'Luật chơi: Anti-arrow';
      document.getElementById('tut-rule').innerHTML = isStroop
        ? '<strong>Quy tắc chính:</strong> Hãy nhìn <strong>MÀU SẮC CỦA CHỮ</strong> và bấm nút tương ứng. Tuyệt đối <em>không</em> bấm theo nghĩa của chữ!'
        : '<strong>Quy tắc chính:</strong> Mũi tên chỉ hướng nào, hãy bấm <strong>HƯỚNG NGƯỢC LẠI</strong> bằng 4 phím mũi tên hoặc 4 nút bấm.';

      document.getElementById('tut-example').innerHTML = isStroop
        ? `<div><div class="text-muted" style="font-size:0.78rem;text-align:center;margin-bottom:4px;">Kích thích xuất hiện:</div><div class="example-stimulus" style="color:var(--stroop-green);">ĐỎ</div></div>
           <span class="example-arrow">→</span>
           <div class="badge badge-correct" style="font-size:0.95rem;padding:10px 16px;">✓ Chọn màu XANH LÁ</div>`
        : `<div><div class="text-muted" style="font-size:0.78rem;text-align:center;margin-bottom:4px;">Kích thích xuất hiện:</div><div class="example-stimulus" style="color:var(--accent);">${AntiArrowGame.arrowSVG('left', 40)}</div></div>
           <span class="example-arrow">→</span>
           <div class="badge badge-correct" style="font-size:0.95rem;padding:10px 16px;">✓ Bấm hướng PHẢI (→)</div>`;

      this.renderControls();
      this.resetPractice();
    },

    renderControls() {
      const wrap = document.getElementById('tut-controls');
      if (this.game === 'stroop') {
        wrap.innerHTML = `<div class="stroop-controls" style="margin-bottom:0;">
          ${StroopGame.COLORS.map(c => `
            <button class="stroop-btn" data-color="${c.id}" style="min-height:60px;padding:10px;">
              <span class="stroop-btn-label" style="font-size:0.92rem;">[${c.keyNum}] ${c.label}</span>
            </button>`).join('')}
        </div>`;
        wrap.querySelectorAll('button').forEach(btn => {
          btn.addEventListener('click', () => this.answer(btn.dataset.color));
        });
      } else {
        wrap.innerHTML = `<div class="arrow-pad" style="margin-bottom:0;">
          <button class="arrow-btn up" data-dir="up" aria-label="Lên">${AntiArrowGame.arrowSVG('up', 22)}</button>
          <button class="arrow-btn left" data-dir="left" aria-label="Trái">${AntiArrowGame.arrowSVG('left', 22)}</button>
          <button class="arrow-btn down" data-dir="down" aria-label="Xuống">${AntiArrowGame.arrowSVG('down', 22)}</button>
          <button class="arrow-btn right" data-dir="right" aria-label="Phải">${AntiArrowGame.arrowSVG('right', 22)}</button>
        </div>`;
        wrap.querySelectorAll('button').forEach(btn => {
          btn.addEventListener('click', () => this.answer(btn.dataset.dir));
        });
      }
    },

    resetPractice() {
      this.step = 0;
      document.getElementById('tut-practice-body').classList.remove('hidden');
      document.getElementById('tut-done-banner').classList.add('hidden');
      document.getElementById('tut-feedback').textContent = '';
      this.nextPracticeTrial();
    },

    nextPracticeTrial() {
      document.getElementById('tut-counter').textContent = `Lượt ${Math.min(3, this.step + 1)} / 3`;
      const stim = document.getElementById('tut-stimulus');
      if (this.game === 'stroop') {
        const colors = StroopGame.COLORS;
        const preset = [
          { word: colors[0], color: colors[2] },
          { word: colors[1], color: colors[0] },
          { word: colors[3], color: colors[1] }
        ][this.step % 3];
        this.current = { expected: preset.color.id };
        stim.innerHTML = `<span style="font-size:2.8rem;font-weight:800;color:var(${preset.color.cssVar});">${preset.word.label}</span>`;
      } else {
        const dirs = ['left', 'up', 'right'];
        const d = dirs[this.step % 3];
        this.current = { expected: AntiArrowGame.OPPOSITE_DIR[d], arrow: d };
        stim.innerHTML = `<span style="color:var(--accent);display:flex;">${AntiArrowGame.arrowSVG(d, 72)}</span>`;
      }
    },

    answer(val) {
      if (!this.active || !this.current || this.step >= 3) return;
      const ok = val === this.current.expected;
      const stage = document.getElementById('tut-stage');
      const fb = document.getElementById('tut-feedback');

      stage.classList.remove('flash-correct', 'flash-wrong');
      stage.classList.add(ok ? 'flash-correct' : 'flash-wrong');
      setTimeout(() => stage.classList.remove('flash-correct', 'flash-wrong'), 220);

      if (ok) {
        AudioModule.playCorrect();
        fb.className = 'practice-feedback text-correct';
        fb.textContent = 'Chính xác!';
      } else {
        AudioModule.playWrong();
        fb.className = 'practice-feedback text-wrong';
        fb.textContent = this.game === 'stroop'
          ? 'Chưa đúng — nhớ chọn MÀU của chữ nhé!'
          : `Chưa đúng — mũi tên chỉ ${AntiArrowGame.DIR_LABEL[this.current.arrow]} thì bấm ${AntiArrowGame.DIR_LABEL[this.current.expected]}!`;
      }

      this.step += 1;
      if (this.step >= 3) {
        setTimeout(() => {
          document.getElementById('tut-practice-body').classList.add('hidden');
          document.getElementById('tut-done-banner').classList.remove('hidden');
          document.getElementById('tut-counter').textContent = '3 / 3';
        }, 350);
      } else {
        setTimeout(() => {
          if (this.active && this.step < 3) this.nextPracticeTrial();
        }, 380);
      }
    }
  };

  global.TutorialController = TutorialController;
})(window);
