/**
 * js/stats.js
 * Chức năng: Hiển thị màn kết quả ván chơi (5 chỉ số, nhận xét, 5 biểu đồ Chart.js, công thức),
 *            màn lịch sử & thống kê (lọc bài tập, biểu đồ xu hướng, modal chi tiết) và xuất CSV.
 * Cách gọi:
 *   StatsModule.renderInsufficientData(game, count)
 *   StatsModule.renderResults(session, meta)
 *   StatsModule.drawResultCharts(session) / StatsModule.destroyResultCharts()
 *   StatsModule.renderHistory() / StatsModule.openDetailModal(session) / StatsModule.exportCSV()
 * Phụ thuộc: StorageModule, ScoreModule, Chart (CDN), showToast (từ app.js lúc chạy)
 */
(function (global) {
  'use strict';

  function formatDate(iso) {
    try {
      const d = new Date(iso);
      const p = (n) => String(n).padStart(2, '0');
      return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
    } catch {
      return iso;
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function notify(msg, type) {
    if (typeof global.showToast === 'function') {
      global.showToast(msg, type);
    }
  }

  const StatsModule = {
    charts: {},
    lastRenderedSession: null,
    lastRenderedMeta: null,
    historyFilter: 'all',

    destroyChart(key) {
      if (this.charts[key]) {
        this.charts[key].destroy();
        delete this.charts[key];
      }
    },

    destroyResultCharts() {
      ['rtLine', 'doughnut', 'radar', 'compBar', 'fatigueBar'].forEach(k => this.destroyChart(k));
    },

    getChartColors() {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      return {
        text: isDark ? '#CBD5E1' : '#334155',
        muted: isDark ? '#94A3B8' : '#64748B',
        grid: isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.08)',
        accent: isDark ? '#818CF8' : '#4F46E5',
        accentSoft: isDark ? 'rgba(129,140,248,0.22)' : 'rgba(79,70,229,0.16)',
        correct: '#22C55E',
        wrong: '#EF4444',
        warning: isDark ? '#FBBF24' : '#F59E0B'
      };
    },

    renderInsufficientData(game, count) {
      this.lastRenderedSession = null;
      this.destroyResultCharts();
      const el = document.getElementById('results-content');
      el.innerHTML = `
        <div class="card results-hero" style="max-width:560px;margin:20px auto;">
          <span class="badge badge-gold" style="margin-bottom:12px;">Cần thêm dữ liệu</span>
          <h1 style="font-size:1.75rem;margin-bottom:10px;">Chưa đủ dữ liệu</h1>
          <p class="text-muted" style="margin-bottom:18px;">Bạn mới trả lời <strong>${count}</strong> lượt. Hệ thống cần tối thiểu <strong>10 lượt</strong> trong một ván để tính điểm tập trung chính xác.</p>
          <div class="results-actions">
            <button class="btn btn-primary" onclick="window.__FG.replay('${game}')">Chơi lại ngay</button>
            <button class="btn btn-secondary" onclick="window.__FG.goHome()">Về Trang chủ</button>
          </div>
        </div>`;
    },

    renderResults(session, meta = {}) {
      this.lastRenderedSession = session;
      this.lastRenderedMeta = meta;
      this.destroyResultCharts();

      const rating = ScoreModule.getRating(session.score);
      const isStroop = session.game === 'stroop';

      let comparisonHtml = '';
      if (meta.prevLast) {
        const diff = session.score - meta.prevLast.score;
        if (diff > 0) comparisonHtml = `<div class="comparison-line text-correct">▲ Tăng ${diff} điểm so với ván trước</div>`;
        else if (diff < 0) comparisonHtml = `<div class="comparison-line text-wrong">▼ Giảm ${Math.abs(diff)} điểm so với ván trước</div>`;
        else comparisonHtml = `<div class="comparison-line text-muted">• Bằng điểm ván trước</div>`;
      }

      const warnRandom = session.accuracy < 50
        ? `<div class="alert-banner alert-warning"><span>⚠</span><span>Có thể bạn đang bấm ngẫu nhiên (độ chính xác dưới 50%). Hãy ưu tiên chọn đúng thay vì bấm vội.</span></div>`
        : '';

      const warnSave = meta.saved === false
        ? `<div class="alert-banner alert-error"><span>⚠</span><span>Trình duyệt không thể lưu ván chơi này vào localStorage. Kết quả chỉ hiển thị tạm thời.</span></div>`
        : '';

      const metric4 = isStroop
        ? { label: 'Hiệu ứng nhiễu', value: session.interference !== null ? `${session.interference >= 0 ? '+' : ''}${session.interference} ms` : '—' }
        : { label: 'Cấp cao nhất', value: `Cấp ${session.maxLevel}` };

      const conCount = isStroop ? session.trials.filter(t => t.type === 'congruent').length : 0;
      const incCount = isStroop ? session.trials.filter(t => t.type === 'incongruent').length : 0;
      const reflexPct = session.wrongCount > 0 ? Math.round((session.reflexErrors / session.wrongCount) * 100) : 0;

      const secondaryHtml = isStroop
        ? `<span>Tổng lượt: <strong>${session.totalTrials}</strong> (${session.correctCount} đúng / ${session.wrongCount} sai)</span>
           <span>RT trung vị: <strong>${session.medianRT} ms</strong></span>
           <span>Mệt mỏi (cuối − đầu): <strong>${session.fatigue >= 0 ? '+' : ''}${session.fatigue} ms</strong></span>
           <span>Khớp / Nhiễu: <strong>${conCount} / ${incCount}</strong></span>`
        : `<span>Tổng lượt: <strong>${session.totalTrials}</strong> (${session.correctCount} đúng / ${session.wrongCount} sai)</span>
           <span>Lỗi phản xạ cùng chiều: <strong>${session.reflexErrors}</strong> (${reflexPct}% lỗi)</span>
           <span>Bỏ lỡ (hết giờ): <strong>${session.timeouts}</strong></span>
           <span>RT trung vị: <strong>${session.medianRT} ms</strong></span>
           <span>Mệt mỏi: <strong>${session.fatigue >= 0 ? '+' : ''}${session.fatigue} ms</strong></span>`;

      const insight = ScoreModule.generateCommentary(session);

      const formulaHtml = isStroop
        ? `Điểm Stroop = <code>Chính xác × 40%</code> + <code>Tốc độ × 25%</code> + <code>Ổn định (CV) × 20%</code> + <code>Kiềm chế nhiễu × 15%</code>.<br/>
           Mốc tham khảo: Tốc độ (500ms = 100đ, 1500ms = 0đ), Ổn định CV (0.1 = 100đ, 0.5 = 0đ), Kiềm chế nhiễu (0ms = 100đ, 300ms = 0đ). Nếu thiếu lượt khớp hoặc nhiễu, trọng số 15% được chia lại theo tỉ lệ.<br/>
           <strong>Lưu ý:</strong> Điểm tập trung là chỉ số tham khảo dựa trên thước đo tâm lý học nhận thức, không phải chẩn đoán y tế.`
        : `Điểm Anti-arrow = <code>Chính xác × 40%</code> + <code>Tốc độ × 25%</code> + <code>Ổn định (CV) × 15%</code> + <code>Cấp độ × 20%</code>.<br/>
           Mốc tham khảo: Tốc độ (400ms = 100đ, 1200ms = 0đ), Ổn định CV (0.1 = 100đ, 0.5 = 0đ), Cấp độ (Cấp 1 = 0đ, Cấp 7 = 100đ).<br/>
           <strong>Lưu ý:</strong> Điểm tập trung là chỉ số tham khảo dựa trên thước đo tâm lý học nhận thức, không phải chẩn đoán y tế.`;

      const el = document.getElementById('results-content');
      el.innerHTML = `
        <div class="card results-hero">
          <div class="score-row">
            <div class="big-score tabular-nums" id="animated-score">0</div>
            <div class="score-meta-stack">
              ${meta.isNewRecord ? '<span class="badge badge-gold">🏆 KỶ LỤC MỚI</span>' : ''}
              <span class="badge rating-pill ${rating.cls}">${rating.label}</span>
            </div>
          </div>
          ${comparisonHtml}
        </div>

        ${warnRandom}
        ${warnSave}

        <div class="metrics-grid-5">
          <div class="card metric-card" style="animation-delay:0ms">
            <div class="metric-label">Độ chính xác</div>
            <div class="metric-value text-correct tabular-nums">${session.accuracy.toFixed(1)}%</div>
          </div>
          <div class="card metric-card" style="animation-delay:80ms">
            <div class="metric-label">RT trung bình</div>
            <div class="metric-value tabular-nums">${session.meanRT} ms</div>
          </div>
          <div class="card metric-card" style="animation-delay:160ms">
            <div class="metric-label">Độ ổn định (CV)</div>
            <div class="metric-value tabular-nums">${(session.cv * 100).toFixed(1)}%</div>
          </div>
          <div class="card metric-card" style="animation-delay:240ms">
            <div class="metric-label">${metric4.label}</div>
            <div class="metric-value tabular-nums">${metric4.value}</div>
          </div>
          <div class="card metric-card" style="animation-delay:320ms">
            <div class="metric-label">Chuỗi đúng dài nhất</div>
            <div class="metric-value text-warning tabular-nums">${session.maxCombo} lượt</div>
          </div>
        </div>

        <div class="secondary-strip">${secondaryHtml}</div>

        <div class="insight-box">
          <h3>Nhận xét nhanh</h3>
          <p>${escapeHtml(insight)}</p>
        </div>

        <div class="charts-grid-3">
          <div class="card chart-card">
            <div class="chart-title">
              <span>Thời gian phản xạ qua từng lượt</span>
              <span style="font-size:0.75rem;font-weight:500;">
                <span class="text-correct">● Đúng</span> &nbsp; <span class="text-wrong">● Sai</span>
              </span>
            </div>
            <div class="chart-canvas-wrap"><canvas id="chart-rt-line"></canvas></div>
          </div>

          <div class="card chart-card">
            <div class="chart-title">Tỉ lệ đúng / sai</div>
            <div class="chart-canvas-wrap">
              <canvas id="chart-doughnut"></canvas>
              <div class="doughnut-center">
                <strong class="tabular-nums">${Math.round(session.accuracy)}%</strong>
              </div>
            </div>
            <div class="chart-sub-footer">${session.correctCount} đúng · ${session.wrongCount} sai</div>
          </div>

          <div class="card chart-card">
            <div class="chart-title">Hồ sơ năng lực tập trung</div>
            <div class="chart-canvas-wrap"><canvas id="chart-radar"></canvas></div>
          </div>
        </div>

        <div class="charts-grid-2">
          <div class="card chart-card">
            <div class="chart-title">${isStroop ? 'So sánh RT: Khớp vs Nhiễu' : 'Phân loại lỗi'}</div>
            <div class="chart-canvas-wrap" style="height:190px;"><canvas id="chart-comp-bar"></canvas></div>
          </div>
          <div class="card chart-card">
            <div class="chart-title">RT qua 3 giai đoạn (0–20s / 20–40s / 40–60s)</div>
            <div class="chart-canvas-wrap" style="height:190px;"><canvas id="chart-fatigue-bar"></canvas></div>
          </div>
        </div>

        <div class="card accordion">
          <button class="accordion-trigger" id="formula-toggle" aria-expanded="false">
            <span>Xem công thức &amp; mốc tham khảo</span>
            <span>▾</span>
          </button>
          <div class="accordion-body hidden" id="formula-body">${formulaHtml}</div>
        </div>

        <div class="results-actions">
          <button class="btn btn-primary" onclick="window.__FG.replay('${session.game}')">Chơi lại ngay</button>
          <button class="btn btn-secondary" onclick="window.__FG.goHistory()">Xem lịch sử các ván</button>
          <button class="btn btn-secondary" onclick="window.__FG.goHome()">Về Trang chủ</button>
        </div>
      `;

      document.getElementById('formula-toggle').addEventListener('click', (e) => {
        const body = document.getElementById('formula-body');
        const expanded = !body.classList.contains('hidden');
        body.classList.toggle('hidden', expanded);
        e.currentTarget.setAttribute('aria-expanded', String(!expanded));
      });

      const scoreEl = document.getElementById('animated-score');
      const target = session.score;
      const start = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - start) / 900);
        const eased = 1 - Math.pow(1 - p, 3);
        scoreEl.textContent = String(Math.round(target * eased));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);

      this.drawResultCharts(session);
    },

    drawResultCharts(session) {
      if (typeof Chart === 'undefined') return;
      const c = this.getChartColors();
      const isStroop = session.game === 'stroop';

      // 1. Line Chart: RT per trial
      const rtCtx = document.getElementById('chart-rt-line');
      if (rtCtx) {
        this.charts.rtLine = new Chart(rtCtx, {
          type: 'line',
          data: {
            labels: session.trials.map(t => t.n),
            datasets: [{
              label: 'RT (ms)',
              data: session.trials.map(t => t.rt),
              borderColor: c.accent,
              borderWidth: 2,
              tension: 0.25,
              pointRadius: 3.5,
              pointBackgroundColor: session.trials.map(t => t.correct ? c.correct : c.wrong),
              pointBorderWidth: 0,
              fill: false
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { ticks: { color: c.muted, maxTicksLimit: 10 }, grid: { display: false } },
              y: { ticks: { color: c.muted }, grid: { color: c.grid }, beginAtZero: true }
            }
          }
        });
      }

      // 2. Doughnut: Correct vs Wrong
      const dCtx = document.getElementById('chart-doughnut');
      if (dCtx) {
        this.charts.doughnut = new Chart(dCtx, {
          type: 'doughnut',
          data: {
            labels: ['Đúng', 'Sai'],
            datasets: [{
              data: [session.correctCount, session.wrongCount],
              backgroundColor: [c.correct, c.wrong],
              borderWidth: 0
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '74%',
            plugins: { legend: { display: false } }
          }
        });
      }

      // 3. Radar: 4 Sub-scores
      const radCtx = document.getElementById('chart-radar');
      if (radCtx) {
        this.charts.radar = new Chart(radCtx, {
          type: 'radar',
          data: {
            labels: ['Chính xác', 'Tốc độ', 'Ổn định', isStroop ? 'Kiềm chế' : 'Cấp độ'],
            datasets: [{
              data: [session.subScores.accuracy, session.subScores.speed, session.subScores.stability, session.subScores.inhibition],
              borderColor: c.accent,
              backgroundColor: c.accentSoft,
              borderWidth: 2,
              pointBackgroundColor: c.accent
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              r: {
                min: 0,
                max: 100,
                ticks: { display: false, stepSize: 25 },
                grid: { color: c.grid },
                angleLines: { color: c.grid },
                pointLabels: { color: c.text, font: { size: 11, weight: '600' } }
              }
            }
          }
        });
      }

      // 4. Comparison Bar
      const compCtx = document.getElementById('chart-comp-bar');
      if (compCtx) {
        if (isStroop) {
          const conRT = Math.round(ScoreModule.mean(session.trials.filter(t => t.correct && t.type === 'congruent').map(t => t.rt)));
          const incRT = Math.round(ScoreModule.mean(session.trials.filter(t => t.correct && t.type === 'incongruent').map(t => t.rt)));
          this.charts.compBar = new Chart(compCtx, {
            type: 'bar',
            data: {
              labels: ['Lượt khớp', 'Lượt nhiễu'],
              datasets: [{
                label: 'RT trung bình (ms)',
                data: [conRT, incRT],
                backgroundColor: [c.correct, c.warning],
                borderRadius: 8,
                maxBarThickness: 56
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: c.text }, grid: { display: false } },
                y: { ticks: { color: c.muted }, grid: { color: c.grid }, beginAtZero: true }
              }
            }
          });
        } else {
          const otherErr = Math.max(0, session.wrongCount - session.reflexErrors - session.timeouts);
          this.charts.compBar = new Chart(compCtx, {
            type: 'bar',
            data: {
              labels: ['Lỗi phản xạ', 'Bỏ lỡ (hết giờ)', 'Lỗi khác'],
              datasets: [{
                label: 'Số lượt',
                data: [session.reflexErrors, session.timeouts, otherErr],
                backgroundColor: [c.wrong, c.warning, c.muted],
                borderRadius: 8,
                maxBarThickness: 48
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: c.text }, grid: { display: false } },
                y: { ticks: { color: c.muted, precision: 0 }, grid: { color: c.grid }, beginAtZero: true }
              }
            }
          });
        }
      }

      // 5. Fatigue 3-segment Bar
      const fatCtx = document.getElementById('chart-fatigue-bar');
      if (fatCtx) {
        const correct = session.trials.filter(t => t.correct);
        const seg1 = Math.round(ScoreModule.mean(correct.filter(t => t.t <= 20000).map(t => t.rt)));
        const seg2 = Math.round(ScoreModule.mean(correct.filter(t => t.t > 20000 && t.t <= 40000).map(t => t.rt)));
        const seg3 = Math.round(ScoreModule.mean(correct.filter(t => t.t > 40000).map(t => t.rt)));
        this.charts.fatigueBar = new Chart(fatCtx, {
          type: 'bar',
          data: {
            labels: ['0–20s (Đầu)', '20–40s (Giữa)', '40–60s (Cuối)'],
            datasets: [{
              label: 'RT (ms)',
              data: [seg1, seg2, seg3],
              backgroundColor: [c.accent, c.accent, c.warning],
              borderRadius: 8,
              maxBarThickness: 56
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { ticks: { color: c.text }, grid: { display: false } },
              y: { ticks: { color: c.muted }, grid: { color: c.grid }, beginAtZero: true }
            }
          }
        });
      }
    },

    renderHistory() {
      const all = StorageModule.getSessions();
      const filtered = this.historyFilter === 'all' ? all : all.filter(s => s.game === this.historyFilter);

      const best = filtered.length ? Math.max(...filtered.map(s => s.score)) : 0;
      const recent5 = filtered.slice(0, 5);
      const avg5 = recent5.length ? (ScoreModule.mean(recent5.map(s => s.score))).toFixed(1) : '0.0';

      document.getElementById('hist-best').textContent = `${best} điểm`;
      document.getElementById('hist-avg5').textContent = `${avg5} điểm`;
      document.getElementById('hist-total').textContent = `${filtered.length} ván`;

      const bestStroop = StorageModule.getBestScore('stroop');
      const bestAnti = StorageModule.getBestScore('antiarrow');

      const wrap = document.getElementById('hist-table-wrap');
      if (!filtered.length) {
        wrap.innerHTML = `<div class="empty-state">
          <div style="font-size:2rem;">📊</div>
          <strong>Chưa có dữ liệu lịch sử</strong>
          <p class="text-muted" style="font-size:0.9rem;">Hãy hoàn thành một ván chơi 60 giây để bắt đầu theo dõi tiến độ của bạn.</p>
          <button class="btn btn-primary" onclick="window.__FG.goHome()">Chọn bài tập ngay</button>
        </div>`;
      } else {
        const rows = filtered.map(s => {
          const isStroop = s.game === 'stroop';
          const isBest = isStroop ? (bestStroop !== null && s.score === bestStroop) : (bestAnti !== null && s.score === bestAnti);
          const rating = ScoreModule.getRating(s.score);
          return `<tr data-session-id="${s.id}">
            <td class="tabular-nums">${escapeHtml(formatDate(s.date))}</td>
            <td><span class="badge ${isStroop ? 'badge-accent' : 'badge-gold'}">${isStroop ? 'Stroop Test' : 'Anti-arrow'}</span></td>
            <td class="tabular-nums"><strong>${s.score}</strong> ${isBest ? '🏆' : ''}</td>
            <td class="tabular-nums">${Number(s.accuracy).toFixed(1)}%</td>
            <td class="tabular-nums">${s.meanRT} ms</td>
            <td><span class="badge ${rating.cls}">${rating.label}</span></td>
          </tr>`;
        }).join('');

        wrap.innerHTML = `<div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Tên bài tập</th>
                <th>Điểm tập trung</th>
                <th>Độ chính xác</th>
                <th>RT trung bình</th>
                <th>Xếp loại</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;

        wrap.querySelectorAll('tbody tr').forEach(tr => {
          tr.addEventListener('click', () => {
            const id = Number(tr.dataset.sessionId);
            const found = all.find(x => x.id === id);
            if (found) this.openDetailModal(found);
          });
        });
      }

      this.drawHistoryTrend(filtered);
    },

    drawHistoryTrend(list) {
      this.destroyChart('historyTrend');
      if (typeof Chart === 'undefined') return;
      const ctx = document.getElementById('chart-history-trend');
      if (!ctx) return;

      const ordered = [...list].reverse();
      const c = this.getChartColors();
      this.charts.historyTrend = new Chart(ctx, {
        type: 'line',
        data: {
          labels: ordered.map((s, i) => `#${i + 1}`),
          datasets: [{
            label: 'Điểm tập trung',
            data: ordered.map(s => s.score),
            borderColor: c.accent,
            borderWidth: 2.5,
            tension: 0.25,
            pointRadius: 4.5,
            pointBackgroundColor: ordered.map(s => s.game === 'stroop' ? c.accent : c.warning),
            fill: true,
            backgroundColor: c.accentSoft
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: c.muted }, grid: { display: false } },
            y: { min: 0, max: 100, ticks: { color: c.muted }, grid: { color: c.grid } }
          }
        }
      });
    },

    openDetailModal(session) {
      const body = document.getElementById('modal-detail-body');
      const isStroop = session.game === 'stroop';
      const rating = ScoreModule.getRating(session.score);
      document.getElementById('modal-detail-title').textContent = `Chi tiết: ${isStroop ? 'Stroop Test' : 'Anti-arrow'} (${formatDate(session.date)})`;

      body.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap;">
          <strong class="text-accent tabular-nums" style="font-size:2.4rem;">${session.score}</strong>
          <span class="badge ${rating.cls}">${rating.label}</span>
          <span class="text-muted" style="font-size:0.88rem;">${session.correctCount} đúng / ${session.wrongCount} sai · RT TB ${session.meanRT} ms · CV ${(session.cv * 100).toFixed(1)}%</span>
        </div>
        <div class="insight-box" style="margin-bottom:16px;">
          <h3>Nhận xét</h3>
          <p>${escapeHtml(ScoreModule.generateCommentary(session))}</p>
        </div>
        <div class="charts-grid-2" style="margin-bottom:0;">
          <div class="card chart-card">
            <div class="chart-title">RT từng lượt</div>
            <div class="chart-canvas-wrap" style="height:170px;"><canvas id="chart-modal-rt"></canvas></div>
          </div>
          <div class="card chart-card">
            <div class="chart-title">Tỉ lệ đúng / sai</div>
            <div class="chart-canvas-wrap" style="height:170px;"><canvas id="chart-modal-dn"></canvas></div>
          </div>
        </div>`;

      document.getElementById('modal-detail').classList.add('open');
      this.destroyChart('modalRt');
      this.destroyChart('modalDn');

      if (typeof Chart !== 'undefined') {
        const c = this.getChartColors();
        this.charts.modalRt = new Chart(document.getElementById('chart-modal-rt'), {
          type: 'line',
          data: {
            labels: (session.trials || []).map(t => t.n),
            datasets: [{
              data: (session.trials || []).map(t => t.rt),
              borderColor: c.accent,
              borderWidth: 2,
              pointRadius: 2.5,
              pointBackgroundColor: (session.trials || []).map(t => t.correct ? c.correct : c.wrong)
            }]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { x: { display: false }, y: { ticks: { color: c.muted }, grid: { color: c.grid }, beginAtZero: true } }
          }
        });
        this.charts.modalDn = new Chart(document.getElementById('chart-modal-dn'), {
          type: 'doughnut',
          data: {
            labels: ['Đúng', 'Sai'],
            datasets: [{ data: [session.correctCount, session.wrongCount], backgroundColor: [c.correct, c.wrong], borderWidth: 0 }]
          },
          options: { responsive: true, maintainAspectRatio: false, cutout: '68%' }
        });
      }
    },

    exportCSV() {
      const all = StorageModule.getSessions();
      const list = this.historyFilter === 'all' ? all : all.filter(s => s.game === this.historyFilter);
      if (!list.length) {
        notify('Chưa có dữ liệu để xuất CSV.', 'warning');
        return;
      }
      const headers = ['Ngày giờ', 'Bài tập', 'Điểm tập trung', 'Xếp loại', 'Độ chính xác (%)', 'RT TB (ms)', 'CV (%)', 'Chuỗi đúng', 'Tổng lượt'];
      const rows = list.map(s => [
        formatDate(s.date),
        s.game === 'stroop' ? 'Stroop Test' : 'Anti-arrow',
        s.score,
        s.rating,
        s.accuracy,
        s.meanRT,
        (s.cv * 100).toFixed(1),
        s.maxCombo,
        s.totalTrials
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));

      const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `focus-games-lich-su-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Đã tải xuống file CSV lịch sử.', 'success');
    }
  };

  global.StatsModule = StatsModule;
})(window);
