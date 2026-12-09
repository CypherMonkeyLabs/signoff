import type { CaseResult, SignOff } from "../types.ts";

export const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

const GLYPH = { PASS: "✓", FAIL: "✕", AMBIGUOUS: "?" } as const;
const WORD = { PASS: "Pass", FAIL: "Fail", AMBIGUOUS: "Needs clarification" } as const;

const badge = (r: CaseResult["result"]): string =>
  `<span class="badge ${r.toLowerCase()}"><span aria-hidden="true">${GLYPH[r]}</span> ${WORD[r]}</span>`;

const idOf = (s: string): string => "case-" + s.replace(/[^A-Za-z0-9_-]/g, "-");

const CSS = `
:root{color-scheme:light;--bg:#faf7f0;--panel:#fff;--ink:#1b1b1f;--muted:#4b4b55;--line:#cfc8b8;--accent:#1d4ed8;--accent-ink:#fff;
--pass-bg:#e3f4e7;--pass:#0b5d1e;--fail-bg:#fde7ea;--fail:#8a0018;--amb-bg:#fff2cf;--amb:#6b4500;--focus:#b45309}
html[data-theme="dark"]{color-scheme:dark;--bg:#121318;--panel:#1c1e26;--ink:#f1f1f4;--muted:#b9bac6;--line:#3a3d4a;--accent:#8ab4ff;--accent-ink:#0b1020;
--pass-bg:#12331b;--pass:#8ee6a2;--fail-bg:#3c141c;--fail:#ffabb7;--amb-bg:#3a2e0c;--amb:#ffd66b;--focus:#ffb454}
@media (prefers-color-scheme:dark){html[data-theme="system"]{color-scheme:dark;--bg:#121318;--panel:#1c1e26;--ink:#f1f1f4;--muted:#b9bac6;--line:#3a3d4a;--accent:#8ab4ff;--accent-ink:#0b1020;
--pass-bg:#12331b;--pass:#8ee6a2;--fail-bg:#3c141c;--fail:#ffabb7;--amb-bg:#3a2e0c;--amb:#ffd66b;--focus:#ffb454}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:var(--accent)}
:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.skip{position:absolute;left:-999px;top:0;background:var(--accent);color:var(--accent-ink);padding:.5rem 1rem;z-index:10}
.skip:focus{left:0}
header.top{display:flex;flex-wrap:wrap;gap:1rem;align-items:center;justify-content:space-between;padding:1rem 1.25rem;border-bottom:1px solid var(--line);background:var(--panel)}
header.top h1{font-size:1.15rem;margin:0}
.lab{display:inline-block;margin-left:.5rem;padding:.1rem .5rem;border:1px solid var(--muted);border-radius:999px;font-size:.75rem;color:var(--muted);vertical-align:middle}
button.settings-btn{font:inherit;background:var(--panel);color:var(--ink);border:2px solid var(--ink);border-radius:6px;padding:.4rem .8rem;cursor:pointer}
#settings{position:absolute;right:1.25rem;top:4.2rem;z-index:5;background:var(--panel);border:2px solid var(--ink);border-radius:8px;padding:1rem 1.25rem;min-width:15rem;box-shadow:0 6px 24px rgba(0,0,0,.25)}
#settings[hidden]{display:none}
#settings fieldset{border:0;margin:0;padding:0} #settings legend{font-weight:700;margin-bottom:.4rem}
#settings label{display:block;padding:.25rem 0;cursor:pointer}
main{max-width:70rem;margin:0 auto;padding:1.25rem}
.decision{display:flex;gap:1rem;align-items:center;padding:1rem 1.25rem;border-radius:10px;border:3px solid;margin:0 0 1.25rem}
.decision.approved{background:var(--pass-bg);color:var(--pass);border-color:var(--pass)}
.decision.blocked{background:var(--fail-bg);color:var(--fail);border-color:var(--fail)}
.decision .big{font-size:1.9rem;font-weight:800;letter-spacing:.02em;margin:0}
.decision p{margin:.1rem 0}
.stats{display:flex;flex-wrap:wrap;gap:.75rem;margin:0 0 1.25rem;padding:0;list-style:none}
.stats li{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:.5rem .9rem}
.stats strong{font-size:1.3rem;display:block}
section{margin:0 0 2rem}
h2{font-size:1.2rem;border-bottom:2px solid var(--line);padding-bottom:.3rem}
table{width:100%;border-collapse:collapse;background:var(--panel);border:1px solid var(--line)}
caption{text-align:left;padding:.5rem 0;color:var(--muted)}
th,td{padding:.55rem .7rem;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
thead th{background:var(--bg);position:sticky;top:0}
.badge{display:inline-block;padding:.1rem .55rem;border-radius:999px;font-weight:700;font-size:.85rem;border:1px solid}
.badge.pass{background:var(--pass-bg);color:var(--pass)} .badge.fail{background:var(--fail-bg);color:var(--fail)} .badge.ambiguous{background:var(--amb-bg);color:var(--amb)}
.cases{display:grid;grid-template-columns:repeat(auto-fill,minmax(20rem,1fr));gap:1rem}
article.case{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:1rem;scroll-margin-top:1rem}
article.case h3{margin:.1rem 0 .4rem;font-size:1rem}
article.case img{width:100%;height:auto;border:1px solid var(--line);border-radius:6px;background:#fff}
ol.steps{padding-left:1.2rem;margin:.5rem 0} ol.steps li.bad{font-weight:700;color:var(--fail)}
.note{color:var(--muted);font-size:.9rem}
code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.85em;word-break:break-all}
footer{max-width:70rem;margin:0 auto;padding:1rem 1.25rem 2rem;color:var(--muted);font-size:.9rem}
@media (prefers-reduced-motion:no-preference){.decision{transition:background .2s}}
@media (max-width:40rem){#settings{left:1rem;right:1rem}}
`;

// Runs before paint to avoid a flash; also wires the settings panel.
const THEME_HEAD = `(function(){try{var t=localStorage.getItem("signoff-theme");if(t!=="light"&&t!=="dark"&&t!=="system")t="system";document.documentElement.setAttribute("data-theme",t);}catch(e){document.documentElement.setAttribute("data-theme","system");}})();`;
const THEME_BODY = `(function(){
var btn=document.getElementById("settings-btn"),panel=document.getElementById("settings"),live=document.getElementById("theme-live");
function cur(){return document.documentElement.getAttribute("data-theme")||"system";}
Array.prototype.forEach.call(document.querySelectorAll('input[name="theme"]'),function(r){
 r.checked=(r.value===cur());
 r.addEventListener("change",function(){document.documentElement.setAttribute("data-theme",r.value);try{localStorage.setItem("signoff-theme",r.value);}catch(e){}live.textContent="Theme set to "+r.value+".";});
});
function open(o){panel.hidden=!o;btn.setAttribute("aria-expanded",String(o));if(o){var c=panel.querySelector("input:checked");if(c)c.focus();}else{btn.focus();}}
btn.addEventListener("click",function(){open(panel.hidden);});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!panel.hidden)open(false);});
})();`;

export function reportHtml(results: CaseResult[], so: SignOff, fault: string): string {
  const t = so.totals;
  const approved = so.decision === "APPROVED";
  const blockers = so.blockers.length === 0
    ? ""
    : `<section aria-labelledby="h-block"><h2 id="h-block">Blockers</h2><ul>${so.blockers
        .map((b) => `<li><strong>${esc(b.storyId)}</strong> · <a href="#${idOf(b.caseId)}">${esc(b.caseId)}</a> (${esc(b.kind)}): ${esc(b.message)}</li>`)
        .join("")}</ul></section>`;

  const rows = results.map((r) => `<tr>
 <th scope="row">${esc(r.case.storyId)}</th>
 <td><a href="#${idOf(r.case.id)}">${esc(r.case.id)}</a></td>
 <td>${esc(r.case.criterion)}</td>
 <td>${badge(r.result)}</td>
 <td><a href="${esc(r.evidence)}">${esc(r.evidence)}</a></td></tr>`).join("\n");

  const cards = results.map((r) => {
    const media = r.evidenceKind === "screenshot"
      ? `<a href="${esc(r.evidence)}"><img src="${esc(r.evidence)}" loading="lazy" alt="Screenshot for ${esc(r.case.id)}: ${esc(r.result === "PASS" ? "final state after all steps passed" : "page state when the case failed")}"></a>`
      : `<p class="note">No screenshot: <a href="${esc(r.evidence)}">evidence note</a> explains why.</p>`;
    const steps = r.steps.length === 0 ? "" : `<ol class="steps">${r.steps
      .map((s) => `<li class="${s.ok ? "ok" : "bad"}">${s.ok ? "✓" : "✕"} ${esc(s.step)}${s.error ? `<br><span class="note">${esc(s.error)}</span>` : ""}</li>`)
      .join("")}</ol>`;
    return `<article class="case" id="${idOf(r.case.id)}" aria-labelledby="${idOf(r.case.id)}-t">
 <h3 id="${idOf(r.case.id)}-t">${esc(r.case.id)} ${badge(r.result)}</h3>
 <p>${esc(r.case.criterion)}</p>${steps}
 ${r.notes && r.result !== "PASS" ? `<p class="note">${esc(r.notes)}</p>` : ""}
 ${media}
 <p class="note">SHA-256 <code>${esc(r.evidenceSha256.slice(0, 16))}…</code> · ${r.durationMs} ms</p></article>`;
  }).join("\n");

  return `<!doctype html>
<html lang="en" data-theme="system"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>SignOff report: ${so.decision}</title>
<script>${THEME_HEAD}</script>
<style>${CSS}</style></head>
<body>
<a class="skip" href="#main">Skip to report</a>
<header class="top">
 <h1>SignOff <span class="lab">LAB</span></h1>
 <div>
  <button id="settings-btn" class="settings-btn" type="button" aria-expanded="false" aria-controls="settings">Settings</button>
  <div id="settings" role="group" aria-label="Report settings" hidden>
   <fieldset><legend>Theme</legend>
    <label><input type="radio" name="theme" value="system"> Match my device</label>
    <label><input type="radio" name="theme" value="light"> Light</label>
    <label><input type="radio" name="theme" value="dark"> Dark</label>
   </fieldset>
   <p class="note">Saved on this device only. Press Escape to close.</p>
  </div>
 </div>
</header>
<p id="theme-live" class="note" role="status" aria-live="polite" style="position:absolute;left:-999px"></p>
<main id="main">
 <div class="decision ${approved ? "approved" : "blocked"}" role="status" aria-label="Sign-off decision">
  <div class="big" aria-hidden="true">${approved ? "✓" : "✕"}</div>
  <div><p class="big">${so.decision}</p>
  <p>${approved ? "Every acceptance criterion passed and every row has intact evidence." : `${so.blockers.length} blocker${so.blockers.length === 1 ? "" : "s"} must be resolved before sign-off.`}</p></div>
 </div>
 <ul class="stats" aria-label="Totals">
  <li><strong>${t.cases}</strong>cases</li><li><strong>${t.pass}</strong>passed</li>
  <li><strong>${t.fail}</strong>failed</li><li><strong>${t.ambiguous}</strong>need clarification</li>
 </ul>
 ${blockers}
 <section aria-labelledby="h-matrix"><h2 id="h-matrix">Traceability matrix</h2>
 <div style="overflow-x:auto"><table>
  <caption>Each acceptance criterion maps to one test case and one evidence file.</caption>
  <thead><tr><th scope="col">Story</th><th scope="col">Case</th><th scope="col">Criterion</th><th scope="col">Result</th><th scope="col">Evidence</th></tr></thead>
  <tbody>${rows}</tbody></table></div></section>
 <section aria-labelledby="h-ev"><h2 id="h-ev">Evidence</h2><div class="cases">${cards}</div></section>
</main>
<footer>LAB project. The fixture app and stories are invented. Fixture fault injected: <code>${esc(fault)}</code>.
Open data: <a href="traceability.csv">traceability.csv</a> · <a href="notion-import.csv">notion-import.csv</a> · <a href="results.json">results.json</a> · <a href="signoff.md">signoff.md</a></footer>
<script>${THEME_BODY}</script>
</body></html>`;
}
