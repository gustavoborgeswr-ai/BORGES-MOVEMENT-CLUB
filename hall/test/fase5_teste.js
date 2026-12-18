// Fase 5: Visão geral como central de controle (indicadores filtram a lista; pendência com ação direta; resolvida some)
const path = require("path");
const { chromium } = require("playwright");
const { SEED, INIT_FN, SCR } = require("./common.js");
const ALVO = path.join(SCR, "hall/index.html");
const wait = ms => new Promise(r => setTimeout(r, ms));
const UM = "atleta-teste-um", BRUNO = "bruno-risco-silva", DANI = "dani-esfria", EDU = "edu-abandona", MENOR = "menor-risco";
const SEED2 = JSON.parse(JSON.stringify(SEED));
// Dani respondeu há 2 dias: ativo
SEED2.cargas["dani-esfria-2026-11-24-consultoria"] = { ...SEED2.cargas["dani-esfria-2026-11-19-consultoria"], data: "2026-11-24", dia: "ter", semana: "2026-11-23", respondidoEm: "2026-11-25" };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1360, height: 800 } });
  const page = await ctx.newPage();
  const erros = []; page.on("pageerror", e => erros.push(e.message));
  await page.addInitScript(INIT_FN, SEED2);
  await page.clock.setFixedTime(new Date("2026-11-27T12:00:00"));
  await page.goto("file://" + ALVO);
  await page.waitForSelector(".nav button[data-view='home']", { timeout: 20000 });
  const ok = (n, c, x = "") => console.log(`${c ? "ok  " : "FALHA"} ${n}${x ? " · " + x : ""}`);
  const txt = () => page.evaluate(() => document.querySelector("#consv")?.textContent || "");
  const doc = p => page.evaluate(async p => { const db = await window.claude.use("db"); const d = await db.doc(p).get(); return d.exists ? d.data() : null; }, p);
  const setDoc = (p, d) => page.evaluate(async ([p, d]) => { const db = await window.claude.use("db"); await db.doc(p).set(d); }, [p, d]);
  const clicar = sel => page.evaluate(s => { const el = document.querySelector(s); if (!el) throw new Error("sem " + s); el.click(); }, sel);
  const nEscritas = () => page.evaluate(() => window.__writes.length);
  const kpi = f => page.evaluate(f => { const el = document.querySelector(`.vg-kpi[data-v='${f}'] b`); return el ? +el.textContent : null; }, f);
  const linhas = () => page.evaluate(() => [...document.querySelectorAll(".vg-row[data-vg-tipo]")].map(r => ({ tipo: r.dataset.vgTipo, aluno: r.dataset.vgAluno, t: r.textContent, prio: r.querySelector(".vg-pr")?.textContent || "" })));
  const visao = async () => { await clicar("[data-cons-sub='visao']"); await wait(400); };
  await page.evaluate(() => document.addEventListener("click", e => { if (e.target.closest && e.target.closest("a[href^='https://wa.me']")) e.preventDefault(); }, true));

  await page.click(".nav button[data-view='home']"); await wait(700);
  await page.click("[data-home='go'][data-v='cons']"); await wait(500);
  await visao();

  // ===== 17. responde sem rolar =====
  const caixa = await page.evaluate(() => { const k = document.querySelector(".vg-kpis").getBoundingClientRect(), r = document.querySelector(".vg-row[data-vg-tipo]")?.getBoundingClientRect(); return { kb: k.bottom, rt: r ? r.top : 9999, n: document.querySelectorAll(".vg-kpi").length }; });
  ok("cinco indicadores no topo", caixa.n === 5);
  ok("desktop: indicadores e primeira pendência visíveis sem rolar", caixa.kb < 800 && caixa.rt < 800, JSON.stringify(caixa));
  let t = await txt();
  ok("indicadores com os cinco rótulos do pedido", ["Atletas ativos", "Precisam de atenção", "Aguardando aprovação", "PNG a entregar", "PNG desatualizado"].every(x => t.includes(x)));
  ok("ativos: conta só quem tem retorno até 4 dias", (await kpi("ativos")) === 1 && /de 6 · 1 sem dado/.test(t));
  let L = await linhas();
  ok("aguardando aprovação: semanas prontas e sem aprovação", (await kpi("aprovacao")) === 6 && L.filter(x => x.tipo === "aprovacao").length === 6);
  ok("PNG: nada a entregar nem desatualizado antes de aprovar", (await kpi("pngfalta")) === 0 && (await kpi("pngvelho")) === 0);

  // ===== 18. lista com atleta, motivo, data, prioridade e ação =====
  ok("cabeçalho: atleta, motivo, data, prioridade e ação", /Atleta\s*Motivo\s*Data\s*Prioridade\s*Ação/.test(await page.evaluate(() => document.querySelector(".vg-th")?.textContent || "")));
  const rB = L.find(x => x.aluno === BRUNO && x.tipo === "engajamento");
  ok("em risco: motivo, data do último retorno, prioridade alta e ação", !!rB && /Em risco: 14 dias sem retorno/.test(rB.t) && /retorno 13\/11/.test(rB.t) && rB.prio === "Alta" && /Mandar WhatsApp/.test(rB.t), rB && rB.t);
  const rE = L.find(x => x.aluno === EDU && x.tipo === "engajamento");
  ok("abandonou: prioridade média, ação registrar retorno", !!rE && /Abandonou: 26 dias/.test(rE.t) && rE.prio === "Média" && /Registrar retorno/.test(rE.t));
  const ordem = L.map(x => ({ Alta: 0, Média: 1, Baixa: 2 })[x.prio] ?? 3);
  ok("ordenada por prioridade", ordem.every((v, i) => !i || ordem[i - 1] <= v), ordem.join(""));
  ok("sem CPF nem telefone na lista", !/123\.456|98888|97777|@exemplo/.test(await page.evaluate(() => document.querySelector(".vg-atencao").textContent)));
  ok("precisam de atenção: atletas com pendência alta ou média", (await kpi("atencao")) === 6);

  // ===== indicador abre a lista filtrada; navegar não grava nada =====
  const w0 = await nEscritas();
  await clicar(".vg-kpi[data-v='aprovacao']"); await wait(300);
  L = await linhas();
  ok("clicar no indicador filtra a lista", L.length === 6 && L.every(x => x.tipo === "aprovacao") && await page.locator(".vg-kpi[data-v='aprovacao'][aria-pressed='true']").count() === 1);
  await clicar(".vg-kpi[data-v='ativos']"); await wait(300);
  L = await linhas();
  ok("ativos: lista só quem está ativo", L.length === 1 && L[0].aluno === DANI && /há 2 dia/.test(L[0].t));
  await clicar(".vg-atencao [data-cons='vg-filtro'][data-v='atencao']"); await wait(300);
  ok("ver todas volta à lista completa", (await linhas()).length > 6);
  ok("filtros e indicadores não gravam no banco", (await nEscritas()) === w0);

  // ===== ação leva direto à tela que resolve =====
  await clicar(`.vg-row[data-vg-tipo='engajamento'][data-vg-aluno='${BRUNO}'] [data-cons-go]`); await wait(500);
  const foco = await page.evaluate(id => { const d = [...document.querySelectorAll("details.cv-at")].find(x => x.querySelector(`[data-aluno='${id}']`)); return { aberto: !!(d && d.open), ret: !!(d && d.querySelector(".ret")), whats: !!(d && d.querySelector(".eng-acao")) }; }, BRUNO);
  ok("Mandar WhatsApp abre a ficha do atleta no retorno, com a mensagem pronta", foco.aberto && foco.ret && foco.whats, JSON.stringify(foco));
  ok("navegar até a ação não grava nada", (await nEscritas()) === w0);

  await visao();
  await clicar(`.vg-row[data-vg-tipo='aprovacao'][data-vg-aluno='${DANI}'] [data-cons-go]`); await wait(500);
  ok("Revisar e aprovar abre a Central com o atleta escolhido", await page.locator(`[data-rv='sel'][data-aluno='${DANI}'][aria-pressed='true']`).count() === 1);
  await clicar("[data-rv='aprovar']:not([disabled])"); await wait(600);
  ok("aprovação gravada", (await doc("alunos/" + DANI)).revisadoSemana === "2026-11-30");

  // ===== resolvida some; a próxima etapa aparece =====
  await visao();
  L = await linhas();
  ok("semana aprovada sai de aguardando aprovação", !L.some(x => x.aluno === DANI && x.tipo === "aprovacao") && (await kpi("aprovacao")) === 5);
  const rP = L.find(x => x.aluno === DANI && x.tipo === "pngfalta");
  ok("e entra em PNG a entregar, com ação Gerar PNG", !!rP && /aprovada 27\/11/.test(rP.t) && /Gerar PNG/.test(rP.t) && (await kpi("pngfalta")) === 1, rP && rP.t);
  await clicar(".vg-kpi[data-v='pngfalta']"); await wait(300);
  L = await linhas();
  ok("filtro PNG a entregar", L.length === 1 && L[0].aluno === DANI);
  await clicar(`.vg-row[data-vg-aluno='${DANI}'] [data-cons-go]`); await wait(500);
  ok("Gerar PNG abre Automações no atleta", await page.evaluate(id => { const li = [...document.querySelectorAll(".png-lista li")].find(x => x.querySelector(`[data-aluno='${id}']`)); return !!(li && li.classList.contains("vg-foco") && li.querySelector("[data-cons='png-semana']:not([disabled])")); }, DANI));

  // entrega registrada com a assinatura da aprovação: pendência some
  const hash = (await doc("alunos/" + DANI)).revisadoHash;
  await setDoc("envios/teste-dani-png", { alunoId: DANI, semana: "2026-11-30", modo: "png", em: "2026-11-27T11:00:00", assinatura: hash });
  await wait(300); await visao();
  ok("PNG entregue: some de PNG a entregar", (await kpi("pngfalta")) === 0 && !(await linhas()).some(x => x.aluno === DANI));

  // editar o treino depois da entrega: PNG desatualizado, sem duplicar com aguardando aprovação
  await clicar("[data-cons-sub='revisao']"); await wait(400);
  await clicar(`[data-rv='sel'][data-aluno='${DANI}']`); await wait(300);
  await clicar("[data-rv='dia'][data-dia='ter']"); await wait(300);
  await page.fill("[data-rv-campo='carga'][data-bloco='1'][data-ex='1']", "32 kg · RIR 2");
  await page.locator("[data-rv-campo='carga'][data-bloco='1'][data-ex='1']").blur(); await wait(800);
  await visao();
  L = await linhas();
  const rV = L.find(x => x.aluno === DANI && x.tipo === "pngvelho");
  ok("treino mudou depois da entrega: PNG desatualizado, prioridade alta, Reaprovar", !!rV && rV.prio === "Alta" && /entregue 27\/11/.test(rV.t) && /Reaprovar/.test(rV.t) && (await kpi("pngvelho")) === 1, JSON.stringify(L.filter(x => x.aluno === DANI)) + " kpi=" + (await kpi("pngvelho")) + " " + JSON.stringify(await doc("alunos/" + DANI).then(d => [d.revisadoSemana, d.revisadoHash])));
  ok("sem linha duplicada de aprovação para o mesmo atleta", !L.some(x => x.aluno === DANI && x.tipo === "aprovacao"));

  // menor sem responsável aparece como alta; cadastrar resolve
  const men = await doc("alunos/" + MENOR); const semResp = { ...men }; delete semResp.responsavel;
  await setDoc("alunos/" + MENOR, semResp); await wait(300); await visao();
  const rM = (await linhas()).find(x => x.aluno === MENOR && x.tipo === "cadastro");
  ok("menor sem responsável: alta, com Abrir ficha", !!rM && rM.prio === "Alta" && /entrega bloqueada/.test(rM.t) && /Abrir ficha/.test(rM.t), JSON.stringify((await linhas()).filter(x => x.aluno === MENOR)));
  await setDoc("alunos/" + MENOR, men); await wait(300); await visao();
  ok("responsável cadastrado: a pendência some", !(await linhas()).some(x => x.aluno === MENOR && x.tipo === "cadastro"));

  // ===== celular =====
  await page.setViewportSize({ width: 390, height: 844 }); await wait(400); await visao();
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, kb: document.querySelector(".vg-kpis").getBoundingClientRect().bottom }));
  ok("390 px: indicadores visíveis sem rolar e sem rolagem horizontal", m.kb < 844 && m.sw <= m.cw + 1, JSON.stringify(m));
  ok("sem erro de página", !erros.length, erros.slice(0, 3).join(" | "));
  await b.close();
})().catch(e => { console.log("ERRO " + e.message); process.exit(1); });
