/* Shared + page-specific interactivity. Each block checks that its elements exist. */
(function () {
  "use strict";

  // 1. Dark-mode toggle (remembered with localStorage; wrapped in try/catch)
  const root = document.documentElement;
  const themeBtn = document.getElementById("theme-btn");
  function setTheme(t) {
    root.setAttribute("data-theme", t);
    if (themeBtn) { themeBtn.textContent = t === "dark" ? "Light mode" : "Dark mode"; themeBtn.setAttribute("aria-pressed", String(t === "dark")); }
    try { localStorage.setItem("theme", t); } catch (e) {}
    if (window.decadeChart) window.updateDecadeChart();
  }
  let saved = null;
  try { saved = localStorage.getItem("theme"); } catch (e) {}
  setTheme(saved || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  if (themeBtn) themeBtn.addEventListener("click", () => setTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark"));

  // 2. Mobile menu
  const menuBtn = document.getElementById("menu-btn"), nav = document.getElementById("site-nav");
  if (menuBtn && nav) menuBtn.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });

  // 3. Live MySQL records + search/filter (Analysis page)
  const tbody = document.getElementById("data-body");
  if (tbody) {
    const search = document.getElementById("data-search");
    const qSel = document.getElementById("data-quarter");
    const countEl = document.getElementById("data-count");
    const resetBtn = document.getElementById("data-reset");
    const emptyEl = document.getElementById("data-empty");
    const LIMIT = 50;
    const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
    let liveRows = [];

    function renderLiveRows() {
      const term = search.value.trim().toLowerCase();
      const quarter = qSel.value;
      const hits = liveRows.filter(r => {
        const values = [
          r.Year, r.Quarter, r.Month, r.Day, r["Country/Region"],
          r["Aircraft Manufacturer"], r.Aircraft, r.Operator,
          r.Ground, r["Fatalities (air)"], r.Aboard
        ];
        return (quarter === "all" || r.Quarter === quarter) &&
          (!term || values.join(" ").toLowerCase().includes(term));
      });

      tbody.innerHTML = hits.slice(0, LIMIT).map(r => {
        const values = [
          r.Year, r.Quarter, r.Month, r.Day, r["Country/Region"],
          r["Aircraft Manufacturer"], r.Aircraft, r.Operator,
          r.Ground, r["Fatalities (air)"], r.Aboard
        ];
        return "<tr>" + values.map((v, i) =>
          `<td${[0,3,8,9,10].includes(i) ? ' class="num"' : ""}>${esc(v)}</td>`
        ).join("") + "</tr>";
      }).join("");

      countEl.textContent = `${hits.length.toLocaleString()} matching rows of ${liveRows.length.toLocaleString()}` +
        (hits.length > LIMIT ? `, showing the first ${LIMIT}` : "");
      emptyEl.hidden = hits.length > 0;
    }

    async function loadLiveRows() {
      countEl.textContent = "Loading live records from MySQL…";
      try {
        const response = await fetch("/api/crashes");
        if (!response.ok) throw new Error(`API returned HTTP ${response.status}`);
        const result = await response.json();
        if (!result.success || !Array.isArray(result.data)) {
          throw new Error(result.message || "Unexpected API response");
        }
        liveRows = result.data;
        renderLiveRows();
      } catch (error) {
        console.error("Could not load live crash records:", error);
        countEl.textContent = "Could not load live records. Open this site through the Express server at http://localhost:3000.";
        emptyEl.hidden = false;
        emptyEl.textContent = "Database records could not be loaded. Make sure the Node.js server is running.";
      }
    }

    search.addEventListener("input", renderLiveRows);
    qSel.addEventListener("change", renderLiveRows);
    resetBtn.addEventListener("click", () => {
      search.value = "";
      qSel.value = "all";
      renderLiveRows();
    });
    loadLiveRows();
  }

  // 4. Interactive decade chart (Analysis page) — uses the project's decade x quarter counts
  const canvas = document.getElementById("decade-canvas");
  if (canvas && typeof decadeQuarter !== "undefined") {
    const sel = document.getElementById("decade-quarter");
    const note = document.getElementById("decade-note");
    if (typeof Chart === "undefined") {
      note.textContent = "The chart library could not be loaded. Check your internet connection and reload the page.";
    } else {
      const series = q => q === "all"
        ? decadeQuarter.decades.map((_, i) => ["Qtr 1","Qtr 2","Qtr 3","Qtr 4"].reduce((s, k) => s + decadeQuarter[k][i], 0))
        : decadeQuarter[q];
      window.updateDecadeChart = function () {
        const css = getComputedStyle(root), ink = css.getPropertyValue("--muted").trim(), line = css.getPropertyValue("--line").trim();
        const q = sel.value, data = series(q);
        window.decadeChart.data.datasets[0].data = data;
        window.decadeChart.data.datasets[0].label = q === "all" ? "All quarters" : q;
        window.decadeChart.data.datasets[0].backgroundColor = css.getPropertyValue("--accent").trim();
        const o = window.decadeChart.options;
        o.scales.x.ticks.color = ink; o.scales.y.ticks.color = ink;
        o.scales.x.grid.color = line; o.scales.y.grid.color = line;
        o.scales.y.title.color = ink;
        window.decadeChart.update();
        const max = Math.max(...data), peak = decadeQuarter.decades[data.indexOf(max)];
        note.textContent = `Highest count for ${q === "all" ? "all quarters" : q}: ${max} crashes in the ${peak}.`;
      };
      window.decadeChart = new Chart(canvas, {
        type: "bar",
        data: { labels: decadeQuarter.decades, datasets: [{ label: "All quarters", data: [] }] },
        options: { responsive: true, plugins: { legend: { display: false } },
          scales: { x: { ticks: {}, grid: {} }, y: { beginAtZero: true, ticks: {}, grid: {}, title: { display: true, text: "Number of crashes" } } } }
      });
      sel.addEventListener("change", window.updateDecadeChart);
      window.updateDecadeChart();
    }
  }

  // 5. Show / hide SQL output + copy SQL (Database page)
  document.querySelectorAll(".query").forEach(card => {
    const btn = card.querySelector(".toggle-out"), out = card.querySelector(".out"), copy = card.querySelector(".copy-sql");
    if (btn && out) btn.addEventListener("click", () => {
      const show = out.hidden;
      out.hidden = !show; btn.setAttribute("aria-expanded", String(show));
      btn.textContent = show ? "Hide output" : "Show output";
    });
    if (copy) copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(card.querySelector("pre code").innerText); copy.textContent = "Copied"; }
      catch (e) { copy.textContent = "Copy failed"; }
      setTimeout(() => copy.textContent = "Copy SQL", 1500);
    });
  });
  const allBtn = document.getElementById("toggle-all");
  if (allBtn) allBtn.addEventListener("click", () => {
    const hide = allBtn.dataset.state === "open";
    document.querySelectorAll(".query").forEach(card => {
      const out = card.querySelector(".out"), b = card.querySelector(".toggle-out");
      out.hidden = hide; b.setAttribute("aria-expanded", String(!hide)); b.textContent = hide ? "Show output" : "Hide output";
    });
    allBtn.dataset.state = hide ? "closed" : "open";
    allBtn.textContent = hide ? "Show all outputs" : "Hide all outputs";
  });
})();
