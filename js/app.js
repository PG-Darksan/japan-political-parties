/* ==========================================================================
   日本政党史アーカイブ (1874–2026) — メインアプリケーションロジック
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.PARTY_HISTORY_DATA;
  if (!DATA) return;

  const CATEGORY_META = {
    founding: { label: "結党・合流", cls: "cat-founding" },
    split: { label: "分裂・解党", cls: "cat-split" },
    government: { label: "政権・連立", cls: "cat-government" },
    election: { label: "選挙・制度", cls: "cat-election" }
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ------------------------------------------------------------------------
     Mobile Navigation & Active Section Highlighting
     ------------------------------------------------------------------------ */
  function initNavigation() {
    const toggle = document.getElementById("nav-toggle");
    const nav = document.getElementById("main-nav");
    const links = nav ? nav.querySelectorAll("a.nav-link") : [];

    if (toggle && nav) {
      toggle.addEventListener("click", () => {
        const isOpen = nav.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", String(isOpen));
      });
      links.forEach((link) => {
        link.addEventListener("click", () => {
          nav.classList.remove("is-open");
          toggle.setAttribute("aria-expanded", "false");
        });
      });
    }

    const sections = Array.from(document.querySelectorAll("main section[id]"));
    if ("IntersectionObserver" in window && sections.length && links.length) {
      const linkByHref = {};
      links.forEach((l) => {
        const href = l.getAttribute("href");
        if (href && href.startsWith("#")) linkByHref[href.slice(1)] = l;
      });

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const id = entry.target.id;
              links.forEach((l) => l.classList.remove("is-active"));
              if (linkByHref[id]) linkByHref[id].classList.add("is-active");
            }
          });
        },
        { rootMargin: "-25% 0px -65% 0px" }
      );
      sections.forEach((sec) => observer.observe(sec));
    }
  }

  /* ------------------------------------------------------------------------
     Section 1: 6 Eras Cards (Click to Filter Timeline & Scroll)
     ------------------------------------------------------------------------ */
  function renderEras(onSelectEra) {
    const grid = document.getElementById("eras-grid");
    if (!grid) return;

    const countByEra = {};
    DATA.timeline.forEach((ev) => {
      countByEra[ev.era] = (countByEra[ev.era] || 0) + 1;
    });

    grid.innerHTML = DATA.eras
      .map(
        (era) => `
      <button type="button" class="era-card" data-jump-era="${escapeHtml(era.id)}" id="era-card-${escapeHtml(era.id)}">
        <div class="era-card-top">
          <span class="era-index">${escapeHtml(era.index)}</span>
          <span class="era-span">${escapeHtml(era.span)}</span>
        </div>
        <h3>${escapeHtml(era.name)}</h3>
        <p>${escapeHtml(era.summary)}</p>
        <div class="era-card-foot">
          <span>年表でこの時代を見る →</span>
          <span class="era-event-count">${countByEra[era.id] || 0}件</span>
        </div>
      </button>
    `
      )
      .join("");

    grid.querySelectorAll("[data-jump-era]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const eraId = btn.getAttribute("data-jump-era");
        onSelectEra(eraId);
        const timelineSec = document.getElementById("timeline");
        if (timelineSec) timelineSec.scrollIntoView({ behavior: "smooth" });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Section 2: Interactive Chronological Timeline
     ------------------------------------------------------------------------ */
  function initTimeline() {
    const listEl = document.getElementById("timeline-list");
    const countEl = document.getElementById("timeline-count");
    const activePartyWrap = document.getElementById("active-party-filter-wrap");
    const eraButtons = document.querySelectorAll("[data-filter-era]");
    const catButtons = document.querySelectorAll("[data-filter-cat]");
    const searchInput = document.getElementById("timeline-search");
    const sortToggleBtn = document.getElementById("timeline-sort-btn");
    const expandAllBtn = document.getElementById("timeline-expand-btn");

    const eraMetaById = {};
    DATA.eras.forEach((e) => {
      eraMetaById[e.id] = e;
    });

    const state = {
      era: "all",
      category: "all",
      party: "",
      query: "",
      sortAsc: true,
      expandedAll: false
    };

    function syncControlStates() {
      eraButtons.forEach((btn) => {
        const isCurrent = btn.getAttribute("data-filter-era") === state.era;
        btn.classList.toggle("is-active", isCurrent);
        btn.setAttribute("aria-pressed", String(isCurrent));
      });
      catButtons.forEach((btn) => {
        const isCurrent = btn.getAttribute("data-filter-cat") === state.category;
        btn.classList.toggle("is-active", isCurrent);
        btn.setAttribute("aria-pressed", String(isCurrent));
      });
      if (sortToggleBtn) {
        sortToggleBtn.textContent = state.sortAsc ? "並び順：古い順 (1874→2026)" : "並び順：新しい順 (2026→1874)";
      }
      if (expandAllBtn) {
        expandAllBtn.textContent = state.expandedAll ? "詳細をすべて閉じる" : "詳細をすべて開く";
      }
      if (activePartyWrap) {
        if (state.party) {
          activePartyWrap.innerHTML = `
            <span class="active-party-filter">
              政党絞り込み：${escapeHtml(state.party)}
              <button type="button" id="clear-party-filter" aria-label="政党絞り込みを解除">×</button>
            </span>
          `;
          const clr = document.getElementById("clear-party-filter");
          if (clr) {
            clr.addEventListener("click", () => {
              state.party = "";
              renderTimeline();
            });
          }
        } else {
          activePartyWrap.innerHTML = "";
        }
      }
    }

    function renderTimeline() {
      syncControlStates();
      if (!listEl) return;

      const q = state.query.trim().toLowerCase();
      let items = DATA.timeline.filter((ev) => {
        if (state.era !== "all" && ev.era !== state.era) return false;
        if (state.category !== "all" && ev.category !== state.category) return false;
        if (state.party && !ev.parties.includes(state.party)) return false;
        if (q) {
          const hay = [
            String(ev.year),
            ev.jpYear,
            ev.title,
            ev.summary,
            ev.details,
            ev.keyFigures,
            ev.parties.join(" ")
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      items = items.slice().sort((a, b) => {
        const ka = a.year * 100 + parseInt(a.month, 10);
        const kb = b.year * 100 + parseInt(b.month, 10);
        return state.sortAsc ? ka - kb : kb - ka;
      });

      if (countEl) {
        countEl.textContent = `表示中：${items.length}件 / 全${DATA.timeline.length}件`;
      }

      if (items.length === 0) {
        listEl.innerHTML = `
          <div class="timeline-empty">
            <p>条件に一致する歴史項目が見つかりませんでした。検索語やフィルターをリセットしてお試しください。</p>
            <button type="button" class="btn btn-secondary btn-sm" id="reset-timeline-btn">フィルターをリセット</button>
          </div>
        `;
        const resetBtn = document.getElementById("reset-timeline-btn");
        if (resetBtn) {
          resetBtn.addEventListener("click", () => {
            state.era = "all";
            state.category = "all";
            state.party = "";
            state.query = "";
            if (searchInput) searchInput.value = "";
            renderTimeline();
          });
        }
        return;
      }

      let lastEra = null;
      const htmlParts = [];

      items.forEach((ev) => {
        if (ev.era !== lastEra) {
          lastEra = ev.era;
          const eraObj = eraMetaById[ev.era];
          if (eraObj) {
            htmlParts.push(`
              <div class="timeline-era-divider" role="heading" aria-level="3">
                <span class="timeline-era-divider-title">${escapeHtml(eraObj.index)} · ${escapeHtml(eraObj.name)}</span>
                <span class="timeline-era-divider-span">${escapeHtml(eraObj.span)}</span>
              </div>
            `);
          }
        }

        const cat = CATEGORY_META[ev.category] || { label: ev.category, cls: "cat-founding" };
        const detailId = `detail-${ev.id}`;
        const partyButtons = ev.parties
          .map(
            (p) =>
              `<button type="button" class="party-tag-btn" data-party-tag="${escapeHtml(p)}" title="${escapeHtml(p)}の関連項目で絞り込む">${escapeHtml(p)}</button>`
          )
          .join("");

        htmlParts.push(`
          <article class="timeline-item${ev.milestone ? " is-milestone" : ""}" id="${escapeHtml(ev.id)}">
            <div class="timeline-item-head">
              <time class="timeline-date" datetime="${ev.year}-${ev.month}">${ev.year}.${ev.month}</time>
              <span class="timeline-jpyear">（${escapeHtml(ev.jpYear)}）</span>
              <span class="cat-badge ${cat.cls}">${escapeHtml(cat.label)}</span>
              ${ev.milestone ? '<span class="milestone-tag">重要転換点</span>' : ""}
            </div>
            <h4 class="timeline-title">${escapeHtml(ev.title)}</h4>
            <p class="timeline-summary">${escapeHtml(ev.summary)}</p>
            <div class="timeline-meta-row">
              <div class="party-tags" aria-label="関連政党">${partyButtons}</div>
              <button
                type="button"
                class="detail-toggle-btn"
                aria-expanded="${state.expandedAll ? "true" : "false"}"
                aria-controls="${escapeHtml(detailId)}"
                data-toggle-detail="${escapeHtml(detailId)}"
              >
                ${state.expandedAll ? "解説を閉じる ▲" : "背景・詳細解説 ▼"}
              </button>
            </div>
            <div class="timeline-detail-panel" id="${escapeHtml(detailId)}"${state.expandedAll ? "" : " hidden"}>
              <p style="margin:0;">${escapeHtml(ev.details)}</p>
              <div class="timeline-detail-grid">
                <div><span class="timeline-detail-label">主な関係人物：</span>${escapeHtml(ev.keyFigures)}</div>
                <div><span class="timeline-detail-label">主な出典：</span>${escapeHtml(ev.source)}</div>
              </div>
            </div>
          </article>
        `);
      });

      listEl.innerHTML = htmlParts.join("");

      listEl.querySelectorAll("[data-toggle-detail]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const targetId = btn.getAttribute("data-toggle-detail");
          const panel = document.getElementById(targetId);
          if (!panel) return;
          const willOpen = panel.hasAttribute("hidden");
          if (willOpen) {
            panel.removeAttribute("hidden");
            btn.setAttribute("aria-expanded", "true");
            btn.textContent = "解説を閉じる ▲";
          } else {
            panel.setAttribute("hidden", "");
            btn.setAttribute("aria-expanded", "false");
            btn.textContent = "背景・詳細解説 ▼";
          }
        });
      });

      listEl.querySelectorAll("[data-party-tag]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = btn.getAttribute("data-party-tag");
          state.party = state.party === p ? "" : p;
          state.era = "all";
          renderTimeline();
        });
      });
    }

    eraButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.era = btn.getAttribute("data-filter-era") || "all";
        renderTimeline();
      });
    });

    catButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.category = btn.getAttribute("data-filter-cat") || "all";
        renderTimeline();
      });
    });

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.query = searchInput.value;
        renderTimeline();
      });
    }

    if (sortToggleBtn) {
      sortToggleBtn.addEventListener("click", () => {
        state.sortAsc = !state.sortAsc;
        renderTimeline();
      });
    }

    if (expandAllBtn) {
      expandAllBtn.addEventListener("click", () => {
        state.expandedAll = !state.expandedAll;
        renderTimeline();
      });
    }

    renderTimeline();

    return {
      selectEra(eraId) {
        state.era = eraId || "all";
        state.party = "";
        renderTimeline();
      }
    };
  }

  /* ------------------------------------------------------------------------
     Section 3b: Electoral & Party System Structural Table
     ------------------------------------------------------------------------ */
  function renderSystemComparisons() {
    const tbody = document.getElementById("system-compare-body");
    if (!tbody || !DATA.systemComparisons) return;

    tbody.innerHTML = DATA.systemComparisons
      .map(
        (row) => `
      <tr>
        <td><strong>${escapeHtml(row.period)}</strong></td>
        <td>${escapeHtml(row.electoralSystem)}</td>
        <td>${escapeHtml(row.partyStructure)}</td>
        <td>${escapeHtml(row.coalitionPattern)}</td>
        <td>${escapeHtml(row.fundingRule)}</td>
      </tr>
    `
      )
      .join("");
  }

  /* ------------------------------------------------------------------------
     Section 4: Current National Parties (2026) & Seat Stacked Bars
     ------------------------------------------------------------------------ */
  function renderCurrentParties() {
    const lowerBar = document.getElementById("lower-seat-bar");
    const lowerLegend = document.getElementById("lower-seat-legend");
    const upperBar = document.getElementById("upper-seat-bar");
    const upperLegend = document.getElementById("upper-seat-legend");
    const tbody = document.getElementById("current-parties-body");

    const parties = DATA.currentParties;
    if (!parties) return;

    function buildBar(barEl, legendEl, field, totalSeats) {
      if (!barEl || !legendEl) return;
      const items = parties.filter((p) => p[field] > 0);
      const sumPartySeats = items.reduce((acc, p) => acc + p[field], 0);
      const others = Math.max(0, totalSeats - sumPartySeats);

      const segs = items.map((p) => {
        const pct = ((p[field] / totalSeats) * 100).toFixed(2);
        return `<div class="seat-segment" style="width:${pct}%;background:${p.color};" title="${escapeHtml(p.name)}：${p[field]}議席（${pct}%）"></div>`;
      });
      if (others > 0) {
        const pct = ((others / totalSeats) * 100).toFixed(2);
        segs.push(
          `<div class="seat-segment" style="width:${pct}%;background:#c7c2b7;" title="諸派・無所属・欠員：${others}議席"></div>`
        );
      }
      barEl.innerHTML = segs.join("");

      const legItems = items.map(
        (p) => `
        <span class="seat-legend-item">
          <span class="seat-legend-dot" style="background:${p.color};"></span>
          ${escapeHtml(p.shortName)} <strong>${p[field]}</strong>
        </span>
      `
      );
      if (others > 0) {
        legItems.push(`
          <span class="seat-legend-item">
            <span class="seat-legend-dot" style="background:#c7c2b7;"></span>
            無所属・諸派・欠員 <strong>${others}</strong>
          </span>
        `);
      }
      legendEl.innerHTML = legItems.join("");
    }

    buildBar(lowerBar, lowerLegend, "lower", DATA.houseTotals.lower);
    buildBar(upperBar, upperLegend, "upper", DATA.houseTotals.upper);

    if (tbody) {
      tbody.innerHTML = parties
        .map((p) => {
          const total = p.lower + p.upper;
          const badgeCls = p.role === "与党" ? "badge-ruling" : "badge-opposition";
          return `
            <tr>
              <td class="col-nowrap">
                <span class="seat-legend-dot" style="display:inline-block;vertical-align:middle;margin-right:6px;background:${p.color};"></span>
                <strong>${escapeHtml(p.name)}</strong>
                <span class="party-status-badge ${badgeCls}">${escapeHtml(p.role)}</span>
              </td>
              <td class="col-founded">${escapeHtml(p.founded)}</td>
              <td class="col-nowrap">${escapeHtml(p.leader)}</td>
              <td class="num-cell">${p.lower}</td>
              <td class="num-cell">${p.upper}</td>
              <td class="num-cell"><strong>${total}</strong></td>
              <td class="col-lineage">${escapeHtml(p.lineage)}</td>
              <td class="col-platform">${escapeHtml(p.platform)}</td>
            </tr>
          `;
        })
        .join("");
    }
  }

  /* ------------------------------------------------------------------------
     Section 5: Searchable Glossary
     ------------------------------------------------------------------------ */
  function initGlossary() {
    const grid = document.getElementById("glossary-grid");
    const input = document.getElementById("glossary-search");
    const countEl = document.getElementById("glossary-count");
    if (!grid || !DATA.glossary) return;

    function render(query) {
      const q = (query || "").trim().toLowerCase();
      const filtered = DATA.glossary.filter((g) => {
        if (!q) return true;
        return (g.term + " " + g.reading + " " + g.desc).toLowerCase().includes(q);
      });

      if (countEl) countEl.textContent = `${filtered.length}件 / 全${DATA.glossary.length}語`;

      grid.innerHTML = filtered
        .map(
          (g) => `
        <article class="glossary-card">
          <div class="glossary-reading">${escapeHtml(g.reading)}</div>
          <h3>${escapeHtml(g.term)}</h3>
          <p>${escapeHtml(g.desc)}</p>
        </article>
      `
        )
        .join("");
    }

    if (input) {
      input.addEventListener("input", () => render(input.value));
    }
    render("");
  }

  /* ------------------------------------------------------------------------
     Section 6: Interactive Factual History Quiz
     ------------------------------------------------------------------------ */
  function initQuiz() {
    const shell = document.getElementById("quiz-shell");
    if (!shell || !DATA.quiz || !DATA.quiz.length) return;

    let currentIdx = 0;
    let score = 0;
    let answered = false;

    function renderQuestion() {
      const total = DATA.quiz.length;

      if (currentIdx >= total) {
        const pct = Math.round((score / total) * 100);
        let msg = "年表と政党系譜図を振り返りながら、各時代の転換点をぜひ再確認してみてください。";
        if (pct >= 80) {
          msg = "明治から令和現代に至る日本政党史の流れを高い精度で把握されています。";
        } else if (pct >= 50) {
          msg = "戦前・戦後・現代の主要な節目をよく押さえています。詳細解説もあわせてご活用ください。";
        }

        shell.innerHTML = `
          <div class="quiz-summary">
            <p class="section-kicker" style="margin-bottom:4px;">QUIZ COMPLETED</p>
            <h3 style="margin:0;font-family:var(--font-serif);font-size:1.3rem;">理解度確認クイズ 結果</h3>
            <div class="quiz-score-big">${score} / ${total} <span style="font-size:1rem;color:var(--ink-muted);">（${pct}%）</span></div>
            <p style="max-width:560px;margin:0 auto 20px;color:var(--ink-secondary);">${escapeHtml(msg)}</p>
            <button type="button" class="btn btn-primary" id="quiz-restart-btn">もう一度挑戦する</button>
          </div>
        `;
        const restartBtn = document.getElementById("quiz-restart-btn");
        if (restartBtn) {
          restartBtn.addEventListener("click", () => {
            currentIdx = 0;
            score = 0;
            answered = false;
            renderQuestion();
          });
        }
        return;
      }

      const item = DATA.quiz[currentIdx];
      answered = false;
      const progressPct = Math.round((currentIdx / total) * 100);

      shell.innerHTML = `
        <div class="quiz-progress-row">
          <span>QUESTION ${currentIdx + 1} / ${total}</span>
          <span id="quiz-score-live">現在の正解数：${score}</span>
        </div>
        <div class="quiz-progress-bar" aria-hidden="true">
          <div class="quiz-progress-fill" style="width:${progressPct}%;"></div>
        </div>
        <h3 class="quiz-question">${escapeHtml(item.q)}</h3>
        <div class="quiz-options" role="group" aria-label="選択肢">
          ${item.options
            .map(
              (opt, idx) =>
                `<button type="button" class="quiz-option" data-opt-idx="${idx}" id="quiz-opt-${idx}">${String.fromCharCode(65 + idx)}. ${escapeHtml(opt)}</button>`
            )
            .join("")}
        </div>
        <div class="quiz-feedback" id="quiz-feedback" hidden>
          <p class="quiz-feedback-title" id="quiz-feedback-title"></p>
          <p style="margin:0;" id="quiz-feedback-body"></p>
        </div>
        <div class="quiz-actions">
          <button type="button" class="btn btn-primary btn-sm" id="quiz-next-btn" hidden>
            ${currentIdx + 1 === total ? "結果を見る →" : "次の問題へ →"}
          </button>
        </div>
      `;

      const optionBtns = shell.querySelectorAll("[data-opt-idx]");
      const scoreLiveEl = document.getElementById("quiz-score-live");
      const feedback = document.getElementById("quiz-feedback");
      const fbTitle = document.getElementById("quiz-feedback-title");
      const fbBody = document.getElementById("quiz-feedback-body");
      const nextBtn = document.getElementById("quiz-next-btn");

      optionBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (answered) return;
          answered = true;
          const chosen = parseInt(btn.getAttribute("data-opt-idx"), 10);
          const isCorrect = chosen === item.answer;
          if (isCorrect) {
            score += 1;
            if (scoreLiveEl) scoreLiveEl.textContent = `現在の正解数：${score}`;
          }

          optionBtns.forEach((b, idx) => {
            b.disabled = true;
            if (idx === item.answer) b.classList.add("is-correct");
            if (idx === chosen && !isCorrect) b.classList.add("is-wrong");
          });

          if (fbTitle) {
            fbTitle.textContent = isCorrect
              ? "正解です"
              : `不正解（正解：${String.fromCharCode(65 + item.answer)}. ${item.options[item.answer]}）`;
          }
          if (fbBody) fbBody.textContent = item.explanation;
          if (feedback) feedback.removeAttribute("hidden");
          if (nextBtn) nextBtn.removeAttribute("hidden");
        });
      });

      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          currentIdx += 1;
          renderQuestion();
        });
      }
    }

    renderQuestion();
  }

  /* ------------------------------------------------------------------------
     Bootstrap All Modules
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    initNavigation();
    const timelineCtrl = initTimeline();
    renderEras((eraId) => timelineCtrl.selectEra(eraId));
    renderSystemComparisons();
    renderCurrentParties();
    initGlossary();
    initQuiz();

    if (typeof window.initPartyGenealogy === "function") {
      window.initPartyGenealogy();
    }
    if (typeof window.initPartyVisitorCounter === "function") {
      window.initPartyVisitorCounter();
    }
  });
})();
