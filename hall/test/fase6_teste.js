// Fase 6: entrega por PNG de ponta a ponta, com data fixa e base semeada (nada vai a banco real; downloads e planilha são falsos)
const path = require("path");
const { chromium } = require("playwright");
const { SEED, INIT_FN, SCR } = require("./common.js");
const ALVO = path.join(SCR, "hall/index.html");
const wait = ms => new Promise(r => setTimeout(r, ms));
const UM = "atleta-teste-um", CARLA = "carla-sem-dado", LONGO = "lia-longo-semana", MENOR = "menor-sem-resp";
const SEED2 = JSON.parse(JSON.stringify(SEED));
// semana de 30/11 (semana 5 do plano): o atleta um ganha um exercício novo
const ex = (nome, carga) => ({ nome, series: "3", tempo: "10 rep", carga, descanso: "60 s", adaptacao: "Versão com apoio" });
SEED2.planejamentos[UM + "-2026-11-02"].semanas[4].sessoes[0].blocos[1].exercicios.push(ex("Afundo alternado", "10 kg · RIR 2"));
// Carla sem telefone
SEED2.alunos[CARLA].contato = "";
// semana longa: 6 sessões com 16 exercícios cada passa de 5400 px e precisa ser dividida por dia
const DIAS6 = ["seg", "ter", "qua", "qui", "sex", "sab"];
const sessaoLonga = dia => ({ dia, titulo: "Circuito " + dia, foco: "Força", minutos: 50, borgEsperado: 13, capacidades: { forca: 40 }, blocos: [
  { tipo: "aquecimento", nome: "Aquecimento", minutos: 8, exercicios: [ex("Marcha com elevação", "peso corporal")] },
  { tipo: "principal", nome: "Bloco principal", minutos: 37, exercicios: Array.from({ length: 16 }, (_, i) => ex("Exercício longo " + (i + 1), (10 + i) + " kg · RIR 2")) },
  { tipo: "desaquecimento", nome: "Desaquecimento", minutos: 5, exercicios: [ex("Respiração", "tempo 5 min")] }] });
SEED2.alunos[LONGO] = { ...SEED2.alunos[UM], nome: "Lia Longo Semana", frequenciaSemanal: 6, diasDisponiveis: DIAS6, contato: "(11) 95555-4444" };
SEED2.planejamentos[LONGO + "-2026-11-02"] = { alunoId: LONGO, inicio: "2026-11-02", modelo: "linear", semanas: [1, 2, 3, 4, 5, 6].map(n => ({ n, foco: "Força", sessoes: DIAS6.map(sessaoLonga) })) };
// menor sem responsável
SEED2.alunos[MENOR] = { ...SEED2.alunos["menor-risco"], nome: "Rafa Menor Sem", responsavel: "", contatoResponsavel: "" };
SEED2.planejamentos[MENOR + "-2026-11-02"] = { ...SEED2.planejamentos["menor-risco-2026-11-02"], alunoId: MENOR };
// Biblioteca aprovada, com links de demonstração na coluna Fonte
const BIB = [["Exercício", "Padrão de movimento", "Capacidade", "Equipamento", "Nível mínimo", "Adaptação", "Fonte", "Aprovado pelo treinador"],
  ...["Marcha com elevação", "Respiração", "Prancha"].map(n => [n, "", "", "", "", "", "", "sim"]),
  ["Agachamento goblet", "agachar", "força", "halter", "", "", "https://exemplo.com/goblet", "sim"],
  ["Remada curvada", "puxar", "força", "barra", "", "", "https://exemplo.com/remada", "sim"],
  ["Afundo alternado", "afundo", "força", "halteres", "", "", "https://exemplo.com/afundo", "sim"],
  ...Array.from({ length: 16 }, (_, i) => ["Exercício longo " + (i + 1), "", "", "", "", "", "", "sim"])];

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  const erros = [], externos = [];
  page.on("pageerror", e => erros.push(e.message));
  page.on("request", r => { if (!/^(file|data|blob):/.test(r.url()) && r.method() !== "GET") externos.push(r.method() + " " + r.url()); });
  await page.addInitScript(INIT_FN, SEED2);
  await page.addInitScript(bib => {
    window.__downloads = []; window.__recusar = null;
    const orig = window.claude.use;
    window.claude.use = async n => {
      if (n === "downloads") return { save: async ({ filename, data }) => {
        if (window.__recusar && window.__recusar.test(filename)) { const e = new Error("declined"); e.code = "declined"; throw e; }
        const buf = new Uint8Array(await data.arrayBuffer()), dv = new DataView(buf.buffer);
        window.__downloads.push({ filename, type: data.type, size: buf.length, sig: Array.from(buf.slice(0, 8)).join(","), w: dv.getUint32(16), h: dv.getUint32(20) });
        return { ok: true }; } };
      if (n === "mcp") return { callTool: async (srv, tool) => tool === "get_values" ? { payload: { values: bib } } : { payload: {} } };
      return orig(n);
    };
  }, BIB);
  await page.clock.setFixedTime(new Date("2026-11-27T12:00:00"));
  await page.goto("file://" + ALVO);
  await page.waitForSelector(".nav button[data-view='home']", { timeout: 20000 });
  const ok = (n, c, x = "") => console.log(`${c ? "ok  " : "FALHA"} ${n}${x ? " · " + x : ""}`);
  const txt = () => page.evaluate(() => document.querySelector("#consv")?.textContent || "");
  const doc = p => page.evaluate(async p => { const db = await window.claude.use("db"); const d = await db.doc(p).get(); return d.exists ? d.data() : null; }, p);
  const envios = () => page.evaluate(async () => { const db = await window.claude.use("db"); return (await db.collection("envios").get()).docs.map(d => d.data()); });
  const clicar = sel => page.evaluate(s => { const el = document.querySelector(s); if (!el) throw new Error("sem " + s); el.click(); }, sel);
  const downloads = () => page.evaluate(() => window.__downloads.slice());
  const aba = async s => { await clicar(`[data-cons-sub='${s}']`); await wait(500); };
  const btnPng = id => page.evaluate(id => { const x = document.querySelector(`[data-cons='png-semana'][data-aluno='${id}']`); return x ? { dis: x.disabled, title: x.title || "", t: x.textContent } : null; }, id);
  const aprovar = async id => { await aba("revisao"); await clicar(`[data-rv='sel'][data-aluno='${id}']`); await wait(300); await clicar("[data-rv='aprovar']:not([disabled])"); await wait(600); };
  const esperar = async (cond, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await cond()) return true; await wait(250); } return false; };
  await page.evaluate(() => document.addEventListener("click", e => { if (e.target.closest && e.target.closest("a[href^='https://wa.me']")) e.preventDefault(); }, true));

  await page.click(".nav button[data-view='home']"); await wait(700);
  await page.click("[data-home='go'][data-v='cons']"); await wait(500);

  // ===== sem aprovação, nada sai =====
  await aba("envios");
  let p = await btnPng(UM);
  ok("PNG bloqueado sem aprovação, com o motivo", p && p.dis && /Aprove o microciclo antes/.test(p.title), JSON.stringify(p));
  ok("lote sem aprovados fica desligado", await page.locator("[data-cons='png-lote'][disabled]").count() === 1);
  ok("sem aprovação não há link de WhatsApp", await page.locator(`a[data-cons='whats'][data-aluno='${UM}']`).count() === 0);

  // ===== aprovar e gerar =====
  for (const id of [UM, CARLA, LONGO, MENOR]) await aprovar(id);
  ok("quatro semanas aprovadas", (await Promise.all([UM, CARLA, LONGO, MENOR].map(id => doc("alunos/" + id)))).every(a => a.revisadoSemana === "2026-11-30"));
  await aba("envios");
  p = await btnPng(MENOR);
  ok("menor sem responsável: PNG bloqueado mesmo aprovado", p && p.dis && /menor sem responsável/.test(p.title), JSON.stringify(p));
  ok("menor sem responsável fica fora do lote", /Gerar PNG de todos os aprovados \(3\)/.test(await txt()));

  await clicar(`[data-cons='png-semana'][data-aluno='${UM}']`);
  await esperar(async () => (await downloads()).length >= 1 && /entrega registrada/.test(await txt()));
  let d = await downloads();
  ok("PNG gerado: um arquivo, nome com primeiro nome e semana", d.length === 1 && d[0].filename === "treino-atleta-semana-30-11.png", JSON.stringify(d.map(x => x.filename)));
  ok("blob PNG válido (assinatura e tipo)", d[0] && d[0].type === "image/png" && d[0].sig === "137,80,78,71,13,10,26,10" && d[0].size > 5000, d[0] && d[0].sig);
  ok("dimensões: 1080 px de largura, altura até 5400 px", d[0] && d[0].w === 1080 && d[0].h > 300 && d[0].h <= 5400, d[0] && d[0].w + "x" + d[0].h);
  let E = (await envios()).filter(e => e.alunoId === UM && e.modo === "png");
  const um = await doc("alunos/" + UM);
  ok("entrega registrada em envios com a assinatura da aprovação", E.length === 1 && E[0].semana === "2026-11-30" && E[0].assinatura === um.revisadoHash && E[0].arquivos[0] === "treino-atleta-semana-30-11.png", JSON.stringify(E));
  ok("painel mostra PNG entregue", /PNG entregue em 27\/11/.test(await txt()));

  // ===== WhatsApp =====
  const href = await page.getAttribute(`a[data-cons='whats'][data-aluno='${UM}']`, "href");
  const msg = href ? decodeURIComponent(href.split("?text=")[1]) : "";
  ok("link do WhatsApp com o celular do atleta", !!href && href.startsWith("https://wa.me/5511900000001?text="), href || "sem link");
  ok("mensagem do modelo, com o primeiro nome", msg.startsWith("Oi, Atleta! Seu treino da semana 30/11 a 06/12 está na imagem. Qualquer dor, me avise antes de treinar."), msg.split("\n")[0]);
  ok("mensagem sem sobrenome, e-mail, CPF ou telefone", !/Teste Um|@exemplo|123\.456|90000|\d{4}-\d{4}/.test(msg), msg);
  ok("links de demonstração só dos exercícios novos da semana", /Afundo alternado: https:\/\/exemplo\.com\/afundo/.test(msg) && !/goblet|remada/.test(msg), msg.replace(/\n/g, " | "));
  ok("sem celular: sem link de WhatsApp, só copiar mensagem", await page.locator(`a[data-cons='whats'][data-aluno='${CARLA}']`).count() === 0 && await page.locator(`[data-cons='copiar-msg'][data-aluno='${CARLA}']`).count() === 1 && /Sem telefone cadastrado/.test(await txt()));

  // ===== semana longa: um PNG por dia =====
  await clicar(`[data-cons='png-semana'][data-aluno='${LONGO}']`);
  await esperar(async () => (await downloads()).length >= 7);
  d = (await downloads()).filter(x => /^treino-lia-/.test(x.filename));
  ok("acima de 5400 px: dividido em um PNG por dia", d.length === 6 && d.every((x, i) => x.filename === `treino-lia-semana-30-11-${i + 1}de6.png`), JSON.stringify(d.map(x => x.filename)));
  ok("cada parte com 1080 px e até 5400 px de altura", d.length === 6 && d.every(x => x.w === 1080 && x.h <= 5400 && x.sig === "137,80,78,71,13,10,26,10"), JSON.stringify(d.map(x => x.w + "x" + x.h)));
  E = (await envios()).filter(e => e.alunoId === LONGO && e.modo === "png");
  ok("uma entrega registrada com os seis arquivos", E.length === 1 && E[0].arquivos.length === 6);

  // ===== editar depois da entrega deixa o PNG desatualizado =====
  await aba("revisao");
  await clicar(`[data-rv='sel'][data-aluno='${UM}']`); await wait(300);
  await clicar("[data-rv='dia'][data-dia='ter']"); await wait(300);
  await page.fill("[data-rv-campo='carga'][data-bloco='1'][data-ex='1']", "32 kg · RIR 2");
  await page.locator("[data-rv-campo='carga'][data-bloco='1'][data-ex='1']").blur(); await wait(800);
  await aba("envios");
  p = await btnPng(UM);
  const liUm = await page.evaluate(id => [...document.querySelectorAll(".png-lista li")].find(li => li.querySelector(`[data-aluno="${id}"]`))?.textContent || "", UM);
  ok("depois de editar: PNG entregue fica desatualizado", /PNG entregue está desatualizado/.test(liUm), liUm.slice(0, 200));
  ok("e não gera de novo sem reaprovar", p && p.dis && /Aprovação desatualizada/.test(p.title), JSON.stringify(p));

  // ===== lote com resumo (um download recusado não vira entrega) =====
  await aprovar(UM);
  await aba("envios");
  const antes = (await envios()).filter(e => e.modo === "png").length, nDl = (await downloads()).length;
  await page.evaluate(() => { window.__recusar = /^treino-carla-/; });
  await clicar("[data-cons='png-lote']");
  await esperar(async () => /PNG\(s\) salvo\(s\)/.test(await txt()), 40000);
  const t = await txt();
  ok("lote termina com resumo de salvos e não salvos", /2 PNG\(s\) salvo\(s\): Atleta, Lia\./.test(t) && /Não salvos: Carla \(cancelado\)\./.test(t), (t.match(/\d+ PNG\(s\) salvo\(s\)[^]{0,120}/) || [""])[0]);
  E = (await envios()).filter(e => e.modo === "png");
  ok("lote registra só os salvos", E.length === antes + 2 && !E.some(e => e.alunoId === CARLA), String(E.length - antes));
  ok("lote baixou 1 + 6 arquivos", (await downloads()).length === nDl + 7, String((await downloads()).length - nDl));

  // ===== celular =====
  await page.setViewportSize({ width: 390, height: 844 }); await wait(400); await aba("envios");
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok("390 px: Automações sem rolagem horizontal", m.sw <= m.cw + 1, JSON.stringify(m));
  ok("nenhuma escrita fora do navegador (sem POST/PUT externo)", !externos.length, externos.slice(0, 3).join(" | "));
  ok("sem erro de página", !erros.length, erros.slice(0, 3).join(" | "));
  await b.close();
})().catch(e => { console.log("ERRO " + e.message); process.exit(1); });
