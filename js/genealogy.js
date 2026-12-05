/* ==========================================================================
   日本政党史アーカイブ — インタラクティブ政党系譜図（SVG）レンダラー
   ========================================================================== */

(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  const LINEAGE_COLORS = {
    conservative: { fill: "#eef3f8", stroke: "#244b73", bar: "#244b73", label: "保守・旧自由/政友系" },
    liberal: { fill: "#eef5f5", stroke: "#2d6a6b", bar: "#2d6a6b", label: "立憲・改進/民主系" },
    centrist: { fill: "#f7f3e8", stroke: "#8d6b2f", bar: "#8d6b2f", label: "中道・公明/民社系" },
    socialist: { fill: "#f9efef", stroke: "#9c3d3b", bar: "#9c3d3b", label: "社会・無産・共産系" },
    reform: { fill: "#eff5ee", stroke: "#486342", bar: "#486342", label: "改革・新党・維新系" },
    emerging: { fill: "#f4eff6", stroke: "#6e5274", bar: "#6e5274", label: "新興・SNS時代政党" },
    state: { fill: "#eceef1", stroke: "#4e5663", bar: "#4e5663", label: "戦時統合組織" }
  };

  function el(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => node.setAttribute(k, String(attrs[k])));
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function initGenealogy() {
    const data = window.PARTY_HISTORY_DATA && window.PARTY_HISTORY_DATA.genealogy;
    if (!data) return;

    const canvasWrap = document.getElementById("genealogy-canvas");
    const subtitleEl = document.getElementById("genealogy-subtitle");
    const tabs = document.querySelectorAll("[data-genealogy-tab]");

    const inspName = document.getElementById("inspector-name");
    const inspYears = document.getElementById("inspector-years");
    const inspLineage = document.getElementById("inspector-lineage");
    const inspDesc = document.getElementById("inspector-desc");
    const inspLeaders = document.getElementById("inspector-leaders");
    const inspPred = document.getElementById("inspector-predecessor");
    const inspSucc = document.getElementById("inspector-successor");

    let activeKey = "prewar";
    let selectedNodeId = null;

    function updateInspector(node) {
      if (!node) return;
      const meta = LINEAGE_COLORS[node.lineage] || LINEAGE_COLORS.conservative;
      if (inspLineage) inspLineage.textContent = meta.label;
      if (inspName) inspName.textContent = node.name;
      if (inspYears) inspYears.textContent = node.years;
      if (inspDesc) inspDesc.textContent = node.desc;
      if (inspLeaders) inspLeaders.textContent = node.leaders;
      if (inspPred) inspPred.textContent = node.predecessor;
      if (inspSucc) inspSucc.textContent = node.successor;
    }

    function getConnectedSet(map, startId) {
      const relatedNodes = new Set([startId]);
      const relatedEdges = new Set();

      // Traverse upstream
      let changed = true;
      while (changed) {
        changed = false;
        map.edges.forEach((edge, idx) => {
          if (relatedNodes.has(edge.to) && !relatedNodes.has(edge.from)) {
            relatedNodes.add(edge.from);
            relatedEdges.add(idx);
            changed = true;
          } else if (relatedNodes.has(edge.to) && relatedNodes.has(edge.from)) {
            relatedEdges.add(idx);
          }
        });
      }

      // Traverse downstream
      const downNodes = new Set([startId]);
      changed = true;
      while (changed) {
        changed = false;
        map.edges.forEach((edge, idx) => {
          if (downNodes.has(edge.from)) {
            relatedEdges.add(idx);
            relatedNodes.add(edge.to);
            if (!downNodes.has(edge.to)) {
              downNodes.add(edge.to);
              changed = true;
            }
          }
        });
      }

      return { relatedNodes, relatedEdges };
    }

    function renderMap(key) {
      activeKey = key;
      const map = data[key];
      if (!map || !canvasWrap) return;

      if (subtitleEl) subtitleEl.textContent = map.subtitle;

      tabs.forEach((btn) => {
        const isCurrent = btn.getAttribute("data-genealogy-tab") === key;
        btn.classList.toggle("is-active", isCurrent);
        btn.setAttribute("aria-selected", String(isCurrent));
      });

      const nodeById = {};
      map.nodes.forEach((n) => {
        nodeById[n.id] = n;
      });

      selectedNodeId = map.nodes[0] ? map.nodes[0].id : null;

      const svg = el("svg", {
        class: "genealogy-svg",
        viewBox: `0 0 ${map.width} ${map.height}`,
        role: "img",
        "aria-label": map.title
      });

      // Subtle vertical era guides
      const guidesGroup = el("g", { class: "gen-guides" });
      map.eraMarks.forEach((mark) => {
        guidesGroup.appendChild(
          el("line", {
            x1: mark.x,
            y1: 24,
            x2: mark.x,
            y2: map.height - 12,
            stroke: "rgba(26, 29, 36, 0.08)",
            "stroke-dasharray": "3 5"
          })
        );
        guidesGroup.appendChild(
          el(
            "text",
            {
              x: mark.x,
              y: 16,
              "text-anchor": "middle",
              fill: "#666e7d",
              "font-family": "IBM Plex Mono, monospace",
              "font-size": "11",
              "font-weight": "600"
            },
            mark.label
          )
        );
      });
      svg.appendChild(guidesGroup);

      // Arrowhead marker
      const defs = el("defs");
      const marker = el("marker", {
        id: `arrow-${key}`,
        viewBox: "0 0 10 10",
        refX: "8",
        refY: "5",
        markerWidth: "6",
        markerHeight: "6",
        orient: "auto-start-reverse"
      });
      marker.appendChild(el("path", { d: "M 0 1.5 L 8.5 5 L 0 8.5 z", fill: "rgba(26, 29, 36, 0.42)" }));
      defs.appendChild(marker);

      const markerHi = el("marker", {
        id: `arrow-hi-${key}`,
        viewBox: "0 0 10 10",
        refX: "8",
        refY: "5",
        markerWidth: "6",
        markerHeight: "6",
        orient: "auto-start-reverse"
      });
      markerHi.appendChild(el("path", { d: "M 0 1.5 L 8.5 5 L 0 8.5 z", fill: "#a6342a" }));
      defs.appendChild(markerHi);
      svg.appendChild(defs);

      // Edges
      const edgesGroup = el("g", { class: "gen-edges" });
      const edgeEls = [];
      map.edges.forEach((edge, idx) => {
        const from = nodeById[edge.from];
        const to = nodeById[edge.to];
        if (!from || !to) return;

        const x1 = from.x + from.w;
        const y1 = from.y + from.h / 2;
        const x2 = to.x;
        const y2 = to.y + to.h / 2;
        const dx = Math.max(32, Math.abs(x2 - x1) * 0.48);

        let d;
        if (x2 >= x1 - 4) {
          d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
        } else {
          // Vertical / same-column connection (either downward or upward)
          const sx = from.x + from.w / 2;
          const ex = to.x + to.w / 2;
          const goingUp = to.y < from.y;
          const sy = goingUp ? from.y : from.y + from.h;
          const ey = goingUp ? to.y + to.h : to.y;
          d = `M ${sx} ${sy} C ${sx} ${(sy + ey) / 2}, ${ex} ${(sy + ey) / 2}, ${ex} ${ey}`;
        }

        const path = el("path", {
          d,
          class: `gen-edge${edge.type === "split" ? " is-split" : ""}`,
          "marker-end": `url(#arrow-${key})`,
          "data-edge-idx": idx
        });
        edgesGroup.appendChild(path);
        edgeEls.push(path);
      });
      svg.appendChild(edgesGroup);

      // Nodes
      const nodesGroup = el("g", { class: "gen-nodes" });
      const nodeElMap = {};

      function applySelection(focusId) {
        selectedNodeId = focusId;
        const { relatedNodes, relatedEdges } = getConnectedSet(map, focusId);
        map.nodes.forEach((n) => {
          const g = nodeElMap[n.id];
          if (!g) return;
          g.classList.toggle("is-selected", n.id === focusId);
          g.classList.toggle("is-dimmed", !relatedNodes.has(n.id));
        });
        edgeEls.forEach((path, idx) => {
          const isHi = relatedEdges.has(idx);
          path.classList.toggle("is-highlighted", isHi);
          path.classList.toggle("is-dimmed", !isHi);
          path.setAttribute("marker-end", isHi ? `url(#arrow-hi-${key})` : `url(#arrow-${key})`);
        });
        updateInspector(nodeById[focusId]);
      }

      function splitTitle(str) {
        if (str.length <= 10) return [str];
        if (str.includes("→")) {
          const idx = str.indexOf("→");
          return [str.slice(0, idx + 1), str.slice(idx + 1)];
        }
        if (str.includes(" / ")) {
          const parts = str.split(" / ");
          return [parts[0], parts.slice(1).join(" / ")];
        }
        if (str.includes("・") && str.length >= 11) {
          const idx = str.indexOf("・");
          return [str.slice(0, idx + 1), str.slice(idx + 1)];
        }
        return [str];
      }

      map.nodes.forEach((node) => {
        const style = LINEAGE_COLORS[node.lineage] || LINEAGE_COLORS.conservative;
        const g = el("g", {
          class: "gen-node",
          tabindex: "0",
          role: "button",
          "aria-label": `${node.name}（${node.years}）の詳細を表示`,
          "data-node-id": node.id
        });

        g.appendChild(
          el("rect", {
            x: node.x,
            y: node.y,
            width: node.w,
            height: node.h,
            rx: 5,
            fill: style.fill,
            stroke: style.stroke,
            "stroke-width": 1.4
          })
        );

        // Left lineage bar
        g.appendChild(
          el("rect", {
            x: node.x,
            y: node.y,
            width: 5,
            height: node.h,
            rx: 2,
            fill: style.bar
          })
        );

        const lines = splitTitle(node.name);
        const centerX = node.x + node.w / 2 + 2;
        if (lines.length === 2) {
          g.appendChild(
            el(
              "text",
              {
                x: centerX,
                y: node.y + 17,
                "text-anchor": "middle",
                fill: "#1a1d24",
                "font-family": "Noto Sans JP, sans-serif",
                "font-size": "10.5",
                "font-weight": "700"
              },
              lines[0]
            )
          );
          g.appendChild(
            el(
              "text",
              {
                x: centerX,
                y: node.y + 31,
                "text-anchor": "middle",
                fill: "#1a1d24",
                "font-family": "Noto Sans JP, sans-serif",
                "font-size": "10.5",
                "font-weight": "700"
              },
              lines[1]
            )
          );
          g.appendChild(
            el(
              "text",
              {
                x: centerX,
                y: node.y + node.h - 6,
                "text-anchor": "middle",
                fill: "#535b6b",
                "font-family": "IBM Plex Mono, monospace",
                "font-size": "9.5"
              },
              node.years
            )
          );
        } else {
          const fontSize = node.name.length > 10 ? "10.5" : "11.5";
          g.appendChild(
            el(
              "text",
              {
                x: centerX,
                y: node.y + node.h / 2 - 3,
                "text-anchor": "middle",
                fill: "#1a1d24",
                "font-family": "Noto Sans JP, sans-serif",
                "font-size": fontSize,
                "font-weight": "700"
              },
              node.name
            )
          );
          g.appendChild(
            el(
              "text",
              {
                x: centerX,
                y: node.y + node.h / 2 + 13,
                "text-anchor": "middle",
                fill: "#535b6b",
                "font-family": "IBM Plex Mono, monospace",
                "font-size": "10"
              },
              node.years
            )
          );
        }

        g.addEventListener("click", () => applySelection(node.id));
        g.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            applySelection(node.id);
          }
        });

        nodesGroup.appendChild(g);
        nodeElMap[node.id] = g;
      });

      svg.appendChild(nodesGroup);
      canvasWrap.innerHTML = "";
      canvasWrap.appendChild(svg);

      if (selectedNodeId) {
        applySelection(selectedNodeId);
      }
    }

    tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-genealogy-tab");
        if (key && key !== activeKey) {
          renderMap(key);
        }
      });
    });

    renderMap("prewar");
  }

  window.initPartyGenealogy = initGenealogy;
})();
