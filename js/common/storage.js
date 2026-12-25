/**
 * js/common/storage.js
 * Chức năng: Quản lý lưu trữ cài đặt (theme, âm thanh) và lịch sử tối đa 50 ván chơi trong localStorage.
 * Cách gọi:
 *   StorageModule.getSettings() / StorageModule.saveSettings(settings)
 *   StorageModule.getSessions() / StorageModule.saveSession(session) / StorageModule.clearSessions()
 *   StorageModule.getBestScore(game)
 */
(function (global) {
  'use strict';

  const MAX_SESSIONS = 50;

  function notifyStorageIssue(msg, type) {
    if (typeof global.showToast === 'function') {
      global.showToast(msg, type);
    }
  }

  const StorageModule = {
    SESSIONS_KEY: 'fg_sessions',
    SETTINGS_KEY: 'fg_settings',
    MAX_SESSIONS: MAX_SESSIONS,

    getSettings() {
      const defaults = { theme: 'light', sound: true, playerName: '' };
      try {
        const raw = localStorage.getItem(this.SETTINGS_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        return {
          theme: parsed.theme === 'dark' ? 'dark' : 'light',
          sound: typeof parsed.sound === 'boolean' ? parsed.sound : true,
          playerName: typeof parsed.playerName === 'string' ? parsed.playerName : ''
        };
      } catch {
        return defaults;
      }
    },

    saveSettings(settings) {
      try {
        localStorage.setItem(this.SETTINGS_KEY, JSON.stringify(settings));
        return true;
      } catch {
        notifyStorageIssue('Không thể lưu cài đặt vào bộ nhớ trình duyệt.', 'warning');
        return false;
      }
    },

    getSessions() {
      try {
        const raw = localStorage.getItem(this.SESSIONS_KEY);
        if (!raw) return [];
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr : [];
      } catch {
        return [];
      }
    },

    saveSession(session) {
      try {
        const sessions = this.getSessions();
        sessions.unshift(session);
        const trimmed = sessions.slice(0, MAX_SESSIONS);
        localStorage.setItem(this.SESSIONS_KEY, JSON.stringify(trimmed));
        return true;
      } catch {
        notifyStorageIssue('Bộ nhớ đầy hoặc bị chặn — ván này không được lưu.', 'error');
        return false;
      }
    },

    clearSessions() {
      try {
        localStorage.removeItem(this.SESSIONS_KEY);
        return true;
      } catch {
        notifyStorageIssue('Không thể xóa lịch sử trên trình duyệt này.', 'error');
        return false;
      }
    },

    getBestScore(game) {
      const list = this.getSessions().filter(s => !game || s.game === game);
      if (list.length === 0) return null;
      return Math.max(...list.map(s => Number(s.score) || 0));
    }
  };

  global.StorageModule = StorageModule;
})(window);
