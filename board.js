import { apiBase } from "./js/api.js";

const rowsEl = document.getElementById("boardRows");
const refreshBtn = document.getElementById("refreshBtn");
const rangeBtns = [...document.querySelectorAll(".board-range-btn")];

/** @type {"all" | "today"} */
let range = "all";

function short(addr) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function setRange(next) {
  range = next === "today" ? "today" : "all";
  rangeBtns.forEach((btn) => {
    const on = btn.getAttribute("data-range") === range;
    btn.classList.toggle("is-on", on);
    btn.setAttribute("aria-selected", on ? "true" : "false");
  });
}

(function hideDeskOnly() {
  const host = location.hostname;
  const local = host === "127.0.0.1" || host === "localhost";
  if (local && !new URLSearchParams(location.search).get("api")) return;
  document.querySelectorAll(".desk-only").forEach((el) => el.remove());
})();

function emptyRow(message) {
  const tr = document.createElement("tr");
  const td = document.createElement("td");
  td.colSpan = 4;
  td.className = "muted";
  td.textContent = message;
  tr.appendChild(td);
  return tr;
}

function renderBoard(board) {
  rowsEl.replaceChildren();
  if (!board?.length) {
    rowsEl.appendChild(
      emptyRow(range === "today" ? "No callers today yet" : "No callers yet"),
    );
    return;
  }
  for (const r of board) {
    const tr = document.createElement("tr");
    if (r.rank <= 3) tr.className = `rank-${r.rank}`;

    const rank = document.createElement("td");
    rank.className = "rank-cell";
    rank.textContent = String(r.rank);

    const caller = document.createElement("td");
    const name = document.createElement("div");
    name.className = "caller-name";
    name.textContent = String(r.name ?? "");
    const addr = document.createElement("div");
    addr.className = "mono small muted";
    addr.textContent = short(String(r.address ?? ""));
    caller.append(name, addr);

    const lines = document.createElement("td");
    lines.textContent = String(r.lines ?? "");

    const spent = document.createElement("td");
    spent.textContent = `$${r.spentUsd}`;

    tr.append(rank, caller, lines, spent);
    rowsEl.appendChild(tr);
  }
}

function showError(err) {
  rowsEl.replaceChildren();
  rowsEl.appendChild(emptyRow(String(err?.message || err || "Board offline")));
}

async function loadBoard() {
  const base = apiBase();
  const res = await fetch(
    `${base}/v1/leaderboard?range=${encodeURIComponent(range)}`,
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || res.statusText);
  renderBoard(data.board);
}

rangeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    setRange(btn.getAttribute("data-range"));
    loadBoard().catch(showError);
  });
});

refreshBtn.addEventListener("click", () => {
  loadBoard().catch(showError);
});

loadBoard().catch(showError);
