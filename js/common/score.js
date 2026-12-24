/**
 * js/common/score.js
 * Chức năng: Tính toán các chỉ số phản xạ (RT TB, trung vị, CV, hiệu ứng nhiễu, mỏi tập trung),
 *            điểm tập trung cho Stroop & Anti-arrow, xếp loại và nhận xét ván chơi.
 * Cách gọi:
 *   ScoreModule.computeSession(game, trials, maxCombo, maxLevel)
 *   ScoreModule.getRating(score) / ScoreModule.generateCommentary(session)
 *   ScoreModule.mean(arr) / ScoreModule.median(arr) / ScoreModule.stdDev(arr, mean)
 */
(function (global) {
  'use strict';

  function clamp(x) {
    return Math.max(0, Math.min(100, x));
  }

  const ScoreModule = {
    mean(arr) {
      if (!arr.length) return 0;
      return arr.reduce((a, b) => a + b, 0) / arr.length;
    },

    median(arr) {
      if (!arr.length) return 0;
      const sorted = [...arr].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    },

    stdDev(arr, m) {
      if (arr.length <= 1) return 0;
      const avg = m !== undefined ? m : this.mean(arr);
      const variance = arr.reduce((sum, v) => sum + (v - avg) ** 2, 0) / arr.length;
      return Math.sqrt(variance);
    },

    getRating(score) {
      if (score >= 85) return { label: 'Xuất sắc', cls: 'badge-correct' };
      if (score >= 70) return { label: 'Tốt', cls: 'badge-accent' };
      if (score >= 50) return { label: 'Khá', cls: 'badge-gold' };
      return { label: 'Cần cải thiện', cls: 'badge-wrong' };
    },

    computeFatigue(correctTrials) {
      if (correctTrials.length < 2) return 0;
      const first20 = correctTrials.filter(t => t.t <= 20000).map(t => t.rt);
      const last20 = correctTrials.filter(t => t.t > 40000).map(t => t.rt);
      if (first20.length > 0 && last20.length > 0) {
        return Math.round(this.mean(last20) - this.mean(first20));
      }
      const k = Math.max(1, Math.floor(correctTrials.length / 3));
      const f = correctTrials.slice(0, k).map(t => t.rt);
      const l = correctTrials.slice(-k).map(t => t.rt);
      return Math.round(this.mean(l) - this.mean(f));
    },

    computeSession(game, trials, maxCombo, maxLevel = 1) {
      const totalTrials = trials.length;
      const correctTrials = trials.filter(t => t.correct);
      const correctCount = correctTrials.length;
      const wrongCount = totalTrials - correctCount;
      const accuracy = totalTrials > 0 ? (correctCount / totalTrials) * 100 : 0;

      const correctRTs = correctTrials.map(t => t.rt);
      const meanRT = correctRTs.length ? Math.round(this.mean(correctRTs)) : 0;
      const medianRT = correctRTs.length ? Math.round(this.median(correctRTs)) : 0;
      const sd = correctRTs.length > 1 ? this.stdDev(correctRTs, this.mean(correctRTs)) : 0;
      const cv = (correctRTs.length > 1 && meanRT > 0) ? Number((sd / meanRT).toFixed(3)) : 0;
      const fatigue = this.computeFatigue(correctTrials);

      let score = 0;
      let interference = null;
      let reflexErrors = 0;
      let timeouts = 0;
      let subScores = { accuracy: Math.round(accuracy), speed: 0, stability: 0, inhibition: 0 };

      if (game === 'stroop') {
        const incRTs = correctTrials.filter(t => t.type === 'incongruent').map(t => t.rt);
        const conRTs = correctTrials.filter(t => t.type === 'congruent').map(t => t.rt);
        if (incRTs.length > 0 && conRTs.length > 0) {
          interference = Math.round(this.mean(incRTs) - this.mean(conRTs));
        }
        const accuracyScore = accuracy;
        const speedScore = correctCount > 0 ? clamp(((1500 - meanRT) / (1500 - 500)) * 100) : 0;
        const stabilityScore = correctCount > 1 ? clamp(((0.5 - cv) / (0.5 - 0.1)) * 100) : (correctCount === 1 ? 100 : 0);

        if (interference !== null) {
          const interferenceScore = clamp(100 - interference / 3);
          score = Math.round(accuracyScore * 0.40 + speedScore * 0.25 + stabilityScore * 0.20 + interferenceScore * 0.15);
          subScores = {
            accuracy: Math.round(accuracyScore),
            speed: Math.round(speedScore),
            stability: Math.round(stabilityScore),
            inhibition: Math.round(interferenceScore)
          };
        } else {
          score = Math.round((accuracyScore * 0.40 + speedScore * 0.25 + stabilityScore * 0.20) / 0.85);
          subScores = {
            accuracy: Math.round(accuracyScore),
            speed: Math.round(speedScore),
            stability: Math.round(stabilityScore),
            inhibition: 0
          };
        }
      } else {
        reflexErrors = trials.filter(t => !t.correct && !t.timeout && t.answer === t.arrow).length;
        timeouts = trials.filter(t => t.timeout).length;
        const speedScore = correctCount > 0 ? clamp(((1200 - meanRT) / (1200 - 400)) * 100) : 0;
        const stabilityScore = correctCount > 1 ? clamp(((0.5 - cv) / (0.5 - 0.1)) * 100) : (correctCount === 1 ? 100 : 0);
        const levelScore = clamp(((maxLevel - 1) / (7 - 1)) * 100);
        score = Math.round(accuracy * 0.40 + speedScore * 0.25 + stabilityScore * 0.15 + levelScore * 0.20);
        subScores = {
          accuracy: Math.round(accuracy),
          speed: Math.round(speedScore),
          stability: Math.round(stabilityScore),
          inhibition: Math.round(levelScore)
        };
      }

      const rating = this.getRating(score);
      return {
        id: Date.now(),
        game,
        date: new Date().toISOString(),
        score,
        accuracy: Number(accuracy.toFixed(1)),
        meanRT,
        medianRT,
        interference,
        cv,
        fatigue,
        maxCombo,
        maxLevel: game === 'antiarrow' ? maxLevel : 1,
        reflexErrors,
        timeouts,
        totalTrials,
        correctCount,
        wrongCount,
        rating: rating.label,
        subScores,
        trials
      };
    },

    generateCommentary(session) {
      const notes = [];
      if (session.accuracy >= 92) {
        notes.push('Độ chính xác rất cao, bạn giữ sự tỉnh táo rất tốt.');
      } else if (session.accuracy >= 75) {
        notes.push('Độ chính xác ở mức khá ổn; thử chậm lại một nhịp ở các lượt khó để nâng điểm.');
      } else {
        notes.push('Tỉ lệ sai còn cao, hãy ưu tiên bấm đúng trước rồi mới tăng tốc độ.');
      }

      if (session.game === 'stroop' && session.interference !== null) {
        if (session.interference <= 60) {
          notes.push('Khả năng kiềm chế nhiễu Stroop ấn tượng (chênh lệch dưới 60ms).');
        } else if (session.interference >= 140) {
          notes.push('Lượt nhiễu làm bạn chậm đáng kể so với lượt khớp; tập trung hoàn toàn vào màu sắc thay vì đọc chữ.');
        }
      }

      if (session.game === 'antiarrow') {
        if (session.reflexErrors > 2) {
          notes.push(`Bạn có ${session.reflexErrors} lần bấm nhầm theo chiều mũi tên. Hãy giữ phản xạ ngược chủ động.`);
        }
        if (session.timeouts > 2) {
          notes.push(`Có ${session.timeouts} lượt bỏ lỡ do hết giờ khi tốc độ tăng cao.`);
        }
      }

      if (session.cv > 0.30) {
        notes.push('Nhịp phản xạ còn chưa đều (CV cao); hãy duy trì nhịp thở ổn định trong suốt 60 giây.');
      }
      if (session.fatigue > 80) {
        notes.push('Tốc độ giảm rõ ở 20 giây cuối (dấu hiệu mỏi tập trung), bạn có thể nghỉ ngắn giữa các ván.');
      }
      return notes.join(' ');
    }
  };

  global.ScoreModule = ScoreModule;
})(window);
