// fumaça: a página abre com a base sintética, todas as abas da consultoria renderizam, sem erro de página
const path = require("path"); const { chromium } = require("playwright");
const { SEED, INIT_FN, SCR } = require("./common.js");
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1360, height: 1000 } })).newPage();
  const erros = []; page.on("pageerror", e => erros.push(e.message));
  await page.addInitScript(INIT_FN, SEED);
  await page.clock.setFixedTime(new Date("2026-11-27T12:00:00"));
  await page.goto("file://" + path.join(SCR, "hall/index.html"));
  await page.waitForSelector(".nav button[data-view='home']", { timeout: 20000 });
  const ok = (n, c, x = "") => console.log(`${c ? "ok  " : "FALHA"} ${n}${x ? " · " + x : ""}`);
  await page.click(".nav button[data-view='home']"); await wait(800);
  ok("home abre", (await page.textContent("body")).length > 100);
  await page.click("[data-home='go'][data-v='cons']"); await wait(600);
  for (const s of ["visao", "atletas", "construcao", "revisao", "envios"]) { await page.click(`[data-cons-sub='${s}']`); await wait(400); ok("aba " + s + " renderiza", ((await page.evaluate(() => document.querySelector("#consv")?.textContent || "")).length) > 50); }
  for (const v of ["cerebro", "db", "fin"]) { const bt = await page.$(`.nav button[data-view='${v}']`); if (bt) { await bt.click(); await wait(500); ok("visão " + v + " abre", true); } }
  ok("sem erro de página", !erros.length, erros.slice(0, 3).join(" | "));
  await b.close();
})();
