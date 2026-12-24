/**
 * js/app.js
 * Chức năng: Chứa GameEngine dùng chung điều phối 2 game (StroopGame & AntiArrowGame),
 *            AppRouter điều hướng 6 màn hình, showToast, gắn sự kiện toàn cục và khởi chạy app.
 * Cách gọi:
 *   Tự động khởi chạy khi tải trang qua thẻ <script src="js/app.js"></script>
 *   Hàm công khai cho nút kết quả/lịch sử: window.__FG.replay(game), window.__FG.goHome(), window.__FG.goHistory()
 *   AppRouter.show(screenName) / GameEngine.start(game)
 * Phụ thuộc: StorageModule, AudioModule, ScoreModule, TimerModule, StroopGame, AntiArrowGame, TutorialController, StatsModule
 */
(function (global) {
  'use strict';

  const SESSION_DURATION_MS = 60000;
  const GAMES = {
    stroop: StroopGame,
    antiarrow: AntiArrowGame
  };

  function showToast(msg, type = 'warning') {
    const box = document.getElementById('toast-container');
    if (!box) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 250ms ease';
      setTimeout(() => el.remove(), 260);
    }, 3600);
  }

  /* ============================================================
     SHARED GAME ENGINE (Stroop & Anti-arrow)
     ============================================================ */
  const GameEngine = {
    activeGame: null,
    running: false,
    sessionStartAt: 0,
    trialStartAt: 0,
    currentTrial: null,
    trials: [],
    score: 0,
    combo: 0,
    maxCombo: 0,
    flashTimeout: null,
    timeoutTagTimer: null,

    getGameModule() {
      return GAMES[this.activeGame] || null;
    },

    setControlsDisabled(disabled) {
      document.querySelectorAll('#controls-stroop button, #controls-antiarrow button').forEach(b => {
        b.disabled = disabled;
      });
    },

    updateHUD() {
      document.getElementById('score').textContent = String(this.score);
      const comboEl = document.getElementById('combo');
      const comboWrap = document.getElementById('hud-combo-wrap');
      comboEl.textContent = `x${this.combo}`;
      if (this.combo >= 3) {
        comboWrap.classList.add('combo-hot');
        comboEl.textContent = `x${this.combo} 🔥`;
      } else {
        comboWrap.classList.remove('combo-hot');
      }

      const gm = this.getGameModule();
      if (gm && typeof gm.updateHUD === 'function') {
        gm.updateHUD(this.score);
      }
    },

    flashFrame(type) {
      const frame = document.getElementById('game-frame');
      frame.classList.remove('flash-correct', 'flash-wrong');
      clearTimeout(this.flashTimeout);
      const cls = type === 'correct' ? 'flash-correct' : 'flash-wrong';
      const dur = type === 'correct' ? 150 : 200;
      frame.classList.add(cls);
      this.flashTimeout = setTimeout(() => frame.classList.remove(cls), dur);
    },

    showTimeoutTag() {
      const tag = document.getElementById('timeout-tag');
      tag.classList.remove('hidden');
      clearTimeout(this.timeoutTagTimer);
      this.timeoutTagTimer = setTimeout(() => tag.classList.add('hidden'), 220);
    },

    configureGameUI(gm) {
      const ui = gm.ui;
      document.getElementById('controls-stroop').classList.toggle('hidden', ui.controlsId !== 'controls-stroop');
      document.getElementById('controls-antiarrow').classList.toggle('hidden', ui.controlsId !== 'controls-antiarrow');
      document.getElementById('hud-level-wrap').classList.toggle('hidden', !ui.showLevelHud);
      document.getElementById('trial-meta-line').classList.toggle('hidden', !ui.showLevelHud);
      document.getElementById('trial-bar-track').classList.toggle('hidden', !ui.showLevelHud);
      document.getElementById('control-hint').textContent = ui.hintText;
    },

    start(game) {
      const gm = GAMES[game];
      if (!gm) return;

      this.cleanup();
      this.activeGame = game;
      this.running = false;
      this.trials = [];
      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      gm.reset();

      AppRouter.show('game');
      this.configureGameUI(gm);

      document.getElementById('timer').textContent = '01:00';
      const pf = document.getElementById('progress-fill');
      pf.style.width = '100%';
      pf.classList.remove('warning');
      document.getElementById('game-frame').classList.remove('flash-correct', 'flash-wrong');
      document.getElementById('timeout-tag').classList.add('hidden');
      document.getElementById('trial-meta-line').textContent = '';

      this.updateHUD();
      this.setControlsDisabled(true);

      TimerModule.startCountdown(() => {
        this.running = true;
        this.sessionStartAt = performance.now();
        this.setControlsDisabled(false);
        this.nextTrial();

        TimerModule.startSessionTimer(
          SESSION_DURATION_MS,
          (remaining) => {
            const secs = Math.ceil(remaining / 1000);
            const m = String(Math.floor(secs / 60)).padStart(2, '0');
            const s = String(secs % 60).padStart(2, '0');
            document.getElementById('timer').textContent = `${m}:${s}`;
            const pct = (remaining / SESSION_DURATION_MS) * 100;
            pf.style.width = `${pct}%`;
            pf.classList.toggle('warning', remaining <= 10000);
          },
          () => this.finish()
        );
      });
    },

    nextTrial() {
      if (!this.running) return;
      const gm = this.getGameModule();
      if (!gm) return;

      const stim = document.getElementById('stimulus');
      this.currentTrial = gm.nextTrial(stim, {
        score: this.score,
        onTimeout: () => this.handleTimeout()
      });
      this.trialStartAt = performance.now();
    },

    submitAnswer(answer) {
      if (!this.running || !this.currentTrial) return;
      const gm = this.getGameModule();
      if (!gm) return;

      const now = performance.now();
      const rt = Math.round(now - this.trialStartAt);
      const t = Math.round(now - this.sessionStartAt);
      const { correct, record } = gm.evaluate(
        this.currentTrial,
        answer,
        this.trials.length + 1,
        rt,
        t
      );

      this.trials.push(record);
      this.recordOutcome(correct);
      this.updateHUD();
      this.nextTrial();
    },

    handleTimeout() {
      if (!this.running || !this.currentTrial) return;
      const gm = this.getGameModule();
      if (!gm || typeof gm.buildTimeoutRecord !== 'function') return;

      const t = Math.round(performance.now() - this.sessionStartAt);
      this.trials.push(gm.buildTimeoutRecord(this.currentTrial, this.trials.length + 1, t));
      this.recordOutcome(false, true);
      this.updateHUD();
      this.nextTrial();
    },

    recordOutcome(correct, isTimeout = false) {
      if (correct) {
        this.score += 1;
        this.combo += 1;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        this.flashFrame('correct');
        AudioModule.playCorrect();
      } else {
        this.combo = 0;
        this.flashFrame('wrong');
        if (isTimeout) this.showTimeoutTag();
        AudioModule.playWrong();
      }
    },

    finish() {
      this.running = false;
      TimerModule.stopAll();
      this.setControlsDisabled(true);

      const game = this.activeGame;
      const gm = this.getGameModule();
      const maxLevel = gm ? gm.getMaxLevel() : 1;
      const trials = this.trials;

      if (trials.length < 10) {
        StatsModule.renderInsufficientData(game, trials.length);
        AppRouter.show('results');
        return;
      }

      const prevSessions = StorageModule.getSessions().filter(s => s.game === game);
      const prevBest = prevSessions.length ? Math.max(...prevSessions.map(s => s.score)) : null;
      const prevLast = prevSessions.length ? prevSessions[0] : null;

      const session = ScoreModule.computeSession(game, trials, this.maxCombo, maxLevel);
      const isNewRecord = prevBest !== null ? session.score > prevBest : true;
      const saved = StorageModule.saveSession(session);

      StatsModule.renderResults(session, { isNewRecord, prevLast, saved });
      AppRouter.show('results');
    },

    cleanup() {
      this.running = false;
      this.currentTrial = null;
      TimerModule.stopAll();
      clearTimeout(this.flashTimeout);
      clearTimeout(this.timeoutTagTimer);
      document.getElementById('countdown-layer').classList.add('hidden');
    }
  };

  /* ============================================================
     APP ROUTER & SETTINGS SYNC
     ============================================================ */
  const AppRouter = {
    currentScreen: 'home',

    show(name) {
      if (this.currentScreen === 'game' && name !== 'game') {
        GameEngine.cleanup();
      }
      if (name !== 'tutorial') {
        TutorialController.active = false;
      }
      this.currentScreen = name;
      document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
      const target = document.getElementById(`screen-${name}`);
      if (target) target.classList.add('active');
      global.scrollTo({ top: 0, behavior: 'auto' });

      if (name === 'home') this.refreshHomeRecords();
      if (name === 'history') StatsModule.renderHistory();
    },

    refreshHomeRecords() {
      const sBest = StorageModule.getBestScore('stroop');
      const aBest = StorageModule.getBestScore('antiarrow');
      document.getElementById('home-best-stroop').textContent = sBest !== null ? `Kỷ lục: ${sBest} điểm` : 'Kỷ lục: --';
      document.getElementById('home-best-antiarrow').textContent = aBest !== null ? `Kỷ lục: ${aBest} điểm` : 'Kỷ lục: --';
    },

    syncSettingButtons() {
      const settings = StorageModule.getSettings();
      document.documentElement.setAttribute('data-theme', settings.theme);
      AudioModule.enabled = settings.sound;

      document.querySelectorAll('.js-sound-toggle').forEach(btn => {
        btn.innerHTML = settings.sound
          ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg><span>Âm thanh: Bật</span>`
          : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg><span>Âm thanh: Tắt</span>`;
      });

      document.querySelectorAll('.js-theme-toggle').forEach(btn => {
        btn.innerHTML = settings.theme === 'dark'
          ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg><span>Chế độ sáng</span>`
          : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg><span>Chế độ tối</span>`;
      });
    }
  };

  /* ============================================================
     GLOBAL EVENT BINDINGS
     ============================================================ */
  function initEvents() {
    global.addEventListener('pointerdown', () => AudioModule.unlock(), { once: true });
    global.addEventListener('keydown', () => AudioModule.unlock(), { once: true });

    document.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', () => AppRouter.show(el.dataset.nav));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          AppRouter.show(el.dataset.nav);
        }
      });
    });

    document.querySelectorAll('[data-select-game]').forEach(card => {
      const openGame = () => TutorialController.open(card.dataset.selectGame);
      card.addEventListener('click', openGame);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openGame();
        }
      });
    });

    document.querySelectorAll('.js-sound-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const s = StorageModule.getSettings();
        s.sound = !s.sound;
        StorageModule.saveSettings(s);
        AppRouter.syncSettingButtons();
      });
    });

    document.querySelectorAll('.js-theme-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const s = StorageModule.getSettings();
        s.theme = s.theme === 'dark' ? 'light' : 'dark';
        StorageModule.saveSettings(s);
        AppRouter.syncSettingButtons();
        if (AppRouter.currentScreen === 'results' && StatsModule.lastRenderedSession) {
          StatsModule.destroyResultCharts();
          StatsModule.drawResultCharts(StatsModule.lastRenderedSession);
        } else if (AppRouter.currentScreen === 'history') {
          StatsModule.renderHistory();
        }
      });
    });

    document.getElementById('tut-retry-btn').addEventListener('click', () => TutorialController.resetPractice());
    document.getElementById('tut-skip-btn').addEventListener('click', () => GameEngine.start(TutorialController.game));
    document.getElementById('tut-start-btn').addEventListener('click', () => GameEngine.start(TutorialController.game));

    document.getElementById('btn-exit-game').addEventListener('click', () => {
      GameEngine.cleanup();
      AppRouter.show('home');
    });

    document.querySelectorAll('#controls-stroop button').forEach(btn => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        GameEngine.submitAnswer(btn.dataset.color);
      });
    });

    document.querySelectorAll('#controls-antiarrow button').forEach(btn => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        GameEngine.submitAnswer(btn.dataset.dir);
      });
    });

    global.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();

      if (AppRouter.currentScreen === 'game' && GameEngine.running) {
        const gm = GameEngine.getGameModule();
        const mapped = gm && gm.KEY_MAP[k];
        if (mapped) {
          e.preventDefault();
          GameEngine.submitAnswer(mapped);
        }
      } else if (AppRouter.currentScreen === 'tutorial' && TutorialController.active && TutorialController.step < 3) {
        const gm = GAMES[TutorialController.game];
        const mapped = gm && gm.KEY_MAP[k];
        if (mapped) {
          e.preventDefault();
          TutorialController.answer(mapped);
        }
      }
    });

    document.querySelectorAll('.tab-btn[data-filter]').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn[data-filter]').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        StatsModule.historyFilter = tab.dataset.filter;
        StatsModule.renderHistory();
      });
    });

    document.getElementById('btn-export-csv').addEventListener('click', () => StatsModule.exportCSV());
    document.getElementById('btn-clear-history').addEventListener('click', () => {
      document.getElementById('modal-delete').classList.add('open');
    });
    document.getElementById('btn-confirm-delete').addEventListener('click', () => {
      StorageModule.clearSessions();
      document.getElementById('modal-delete').classList.remove('open');
      StatsModule.renderHistory();
      showToast('Đã xóa toàn bộ lịch sử.', 'success');
    });

    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.closeModal).classList.remove('open');
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach(bd => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.classList.remove('open');
      });
    });
  }

  // Expose globals
  global.showToast = showToast;
  global.GameEngine = GameEngine;
  global.AppRouter = AppRouter;
  global.__FG = {
    replay: (game) => GameEngine.start(game),
    goHome: () => AppRouter.show('home'),
    goHistory: () => AppRouter.show('history')
  };

  // Boot
  AppRouter.syncSettingButtons();
  AppRouter.refreshHomeRecords();
  initEvents();
})(window);
