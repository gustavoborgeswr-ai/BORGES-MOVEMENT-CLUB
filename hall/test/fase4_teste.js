// Fase 4: retorno da semana (coleção cargas), progressão só como sugestão (aceitar/rejeitar), engajamento e WhatsApp em risco
const path = require("path");
const { chromium } = require("playwright");
const { SEED, INIT_FN, SCR } = require("./common.js");
const ALVO = path.join(SCR, "hall/index.html");
const wait = ms => new Promise(r => setTimeout(r, ms));
const UM = "atleta-teste-um", BRUNO = "bruno-risco-silva", CARLA = "carla-sem-dado", DANI = "dani-esfria", EDU = "edu-abandona", MENOR = "menor-risco";
const SEED2 = JSON.parse(JSON.stringify(SEED));
// consultoria com sessões não feitas não pode entrar nas "faltas seguidas" da home (que são de turma)
SEED2.cargas["edu-abandona-2026-10-27-consultoria"] = { ...SEED2.cargas["edu-abandona-2026-10-29-consultoria"], data: "2026-10-27", dia: "ter", presenca: false, borg: null, carga: 0 };
SEED2.cargas["edu-abandona-2026-10-29-consultoria"].presenca = false;
SEED2.config.metodo.protocolos = [{ id: "p1", nome: "Força base", series: "4", tempo: "6 rep", carga: "RIR 2", criadoEm: "2026-11-01" }];
SEED2.config.metodo.regrasValidadas = { "R-LOMBAR": { valida: true } };

(async () => {
  const b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 1360, height: 1000 } })).newPage();
  const erros = []; page.on("pageerror", e => erros.push(e.message));
  await page.addInitScript(INIT_FN, SEED2);
  await page.clock.setFixedTime(new Date("2026-11-27T12:00:00"));
  await page.goto("file://" + ALVO);
  await page.waitForSelector(".nav button[data-view='home']", { timeout: 20000 });
  const ok = (n, c, x = "") => console.log(`${c ? "ok  " : "FALHA"} ${n}${x ? " · " + x : ""}`);
  const txt = () => page.evaluate(() => document.querySelector("#consv")?.textContent || "");
  const doc = p => page.evaluate(async p => { const db = await window.claude.use("db"); const d = await db.doc(p).get(); return d.exists ? d.data() : null; }, p);
  const setDoc = (p, d) => page.evaluate(async ([p, d]) => { const db = await window.claude.use("db"); await db.doc(p).set(d); }, [p, d]);
  const delDoc = p => page.evaluate(async p => { const db = await window.claude.use("db"); await db.doc(p).delete(); }, p);
  const escritas = re => page.evaluate(src => window.__writes.filter(w => new RegExp(src).test(w[1])).length, re.source);
  const clicar = sel => page.evaluate(s => { const el = document.querySelector(s); if (!el) throw new Error("sem " + s); el.click(); }, sel);
  const tagDe = id => page.evaluate(id => { const sum = [...document.querySelectorAll("details.cv-at summary")].find(s => s.closest("details").querySelector(`[data-aluno='${id}']`)); return sum ? (sum.querySelector(".cv-tag.eng")?.textContent || "") : null; }, id);
  const abrirFicha = async id => { await page.evaluate(id => { const d = [...document.querySelectorAll("details.cv-at")].find(x => x.querySelector(`[data-aluno='${id}']`)); if (d) d.open = true; }, id); await clicar(`[data-cons='perfil-aba'][data-v='retorno'][data-aluno='${id}']`); await wait(300); };
  // o link do WhatsApp não navega no teste; o clique segue para a página
  await page.evaluate(() => document.addEventListener("click", e => { if (e.target.closest && e.target.closest("a[href^='https://wa.me']")) e.preventDefault(); }, true));

  // ===== home: retorno da consultoria não vira falta de turma =====
  await page.click(".nav button[data-view='home']"); await wait(800);
  const home = await page.textContent("body");
  ok("home: faltas seguidas contam só turma", /1 aluno com faltas seguidas/.test(home) && /Aluno Turma/.test(home) && !/Edu Abandona/.test(home.match(/faltas seguidas[^]{0,80}/)?.[0] || ""));
  await page.click("[data-home='go'][data-v='cons']"); await wait(500);

  // ===== engajamento =====
  ok("visão geral aponta atletas em risco", (await page.locator(".vg-row[data-vg-tipo='engajamento']").allTextContents()).filter(x => /Em risco/.test(x)).length === 2);
  await page.click("[data-cons-sub='atletas']"); await wait(500);
  const tags = {}; for (const id of [UM, BRUNO, CARLA, DANI, EDU, MENOR]) tags[id] = await tagDe(id);
  ok("5 dias desde o retorno: Esfriando", /^Esfriando · 5 d/.test(tags[UM]), tags[UM]);
  ok("14 dias: Em risco", /^Em risco · 14 d/.test(tags[BRUNO]), tags[BRUNO]);
  ok("sem retorno: \"sem dado\", não Abandonou", tags[CARLA] === "sem dado", tags[CARLA]);
  ok("26 dias: Abandonou", /^Abandonou · 26 d/.test(tags[EDU]), tags[EDU]);
  const lim = async (resp, re) => { await setDoc(`cargas/${CARLA}-2026-11-24-consultoria`, { alunoId: CARLA, turmaId: "consultoria", origem: "consultoria", data: "2026-11-24", semana: "2026-11-23", presenca: false, respondidoEm: resp }); await wait(250); const t = await tagDe(CARLA); return re.test(t) ? "" : resp + "→" + t; };
  const lims = [await lim("2026-11-23", /^Ativo · 4 d/), await lim("2026-11-22", /^Esfriando · 5 d/), await lim("2026-11-18", /^Esfriando · 9 d/), await lim("2026-11-17", /^Em risco · 10 d/), await lim("2026-11-07", /^Em risco · 20 d/), await lim("2026-11-06", /^Abandonou · 21 d/)].filter(Boolean);
  ok("limites 4/5, 9/10, 20/21 dias", !lims.length, lims.join(", "));
  await delDoc(`cargas/${CARLA}-2026-11-24-consultoria`); await wait(250);
  ok("apagar o retorno volta a \"sem dado\"", (await tagDe(CARLA)) === "sem dado");

  // ===== WhatsApp para quem está em risco =====
  await abrirFicha(BRUNO);
  const linkB = await page.getAttribute(`a[data-cons='eng-whats'][data-aluno='${BRUNO}']`, "href");
  const msgB = linkB ? decodeURIComponent(linkB.split("text=")[1]) : "";
  ok("em risco: link do WhatsApp para o atleta", !!linkB && linkB.startsWith("https://wa.me/5511988887777?text="), linkB || "sem link");
  ok("mensagem só com o primeiro nome (sem sobrenome, CPF ou e-mail)", /Bruno/.test(msgB) && !/Silva|Risco|123\.456|@/.test(msgB), msgB);
  const wAntes = await page.evaluate(() => window.__writes.length);
  await clicar(`a[data-cons='eng-whats'][data-aluno='${BRUNO}']`); await wait(200);
  ok("abrir o WhatsApp não grava nada nem envia sozinho", (await page.evaluate(() => window.__writes.length)) === wAntes && /só vai quando você enviar/.test(await txt()));
  ok("sem envio em massa: um link por atleta em risco, nenhum botão de lote", (await page.locator("a[data-cons='eng-whats']").count()) === 1 && (await page.locator("[data-cons*='eng'][data-cons*='lote'], [data-cons*='eng'][data-cons*='todos']").count()) === 0);
  await abrirFicha(MENOR);
  const linkM = await page.getAttribute(`a[data-cons='eng-whats'][data-aluno='${MENOR}']`, "href"), msgM = linkM ? decodeURIComponent(linkM.split("text=")[1]) : "";
  ok("menor em risco: mensagem vai ao responsável, com o primeiro nome", !!linkM && linkM.startsWith("https://wa.me/5511977776666") && /treinos de Mateus/.test(msgM) && !/Menor Risco/.test(msgM), msgM);
  await abrirFicha(DANI);
  ok("esfriando: sem mensagem pronta", (await page.locator(`[data-eng-aluno='${DANI}']`).count()) === 0);

  // ===== registrar retorno da semana =====
  await abrirFicha(UM);
  let t = await txt();
  ok("ficha tem \"Registrar retorno da semana\" com as sessões planejadas", /Registrar retorno da semana/.test(t) && (await page.locator("form.cv-ret fieldset.ret-sess").count()) === 2 && /Agachamento goblet/.test(t));
  const sel = (n, v) => page.fill(`form.cv-ret [name='${n}']`, v);
  await page.check("form.cv-ret [name='feita-ter']");
  await sel("borg-ter", "14"); await sel("min-ter", "50"); await page.selectOption("form.cv-ret [name='dor-ter']", "nao");
  await sel("carga-ter-1-0", "nível 3 de 5"); await sel("reps-ter-1-0", "10, 10, 10"); await sel("rir-ter-1-0", "2");
  await sel("carga-ter-1-1", "30"); await sel("reps-ter-1-1", "9, 9, 8"); await sel("rir-ter-1-1", "1");
  // rascunho sobrevive a uma nova renderização vinda do banco
  await setDoc("tarefas/t-x", { titulo: "dispara render", status: "pendente" }); await wait(300);
  ok("o que foi digitado não se perde quando a tela redesenha", (await page.inputValue("form.cv-ret [name='reps-ter-1-0']")) === "10, 10, 10" && (await page.isChecked("form.cv-ret [name='feita-ter']")));
  const cAntes = await escritas(/^cargas\//);
  await page.click("form.cv-ret button[type='submit']"); await wait(400);
  t = await txt();
  ok("carga em escala 1 a 5 é recusada", /escala de 1 a 5 não vale/.test(t) && (await escritas(/^cargas\//)) === cAntes);
  ok("carga sem unidade é recusada", /Remada curvada: carga sem unidade/.test(t));
  await sel("carga-ter-1-0", "20 kg"); await sel("carga-ter-1-1", "30 kg"); await sel("borg-ter", "25");
  await page.selectOption("form.cv-ret [name='dor-qui']", "sim");
  await page.click("form.cv-ret button[type='submit']"); await wait(400);
  t = await txt();
  ok("Borg fora de 6–20 e dor sem local são recusados", /Borg vai de 6 a 20/.test(t) && /diga onde dói/.test(t) && (await escritas(/^cargas\//)) === cAntes);
  await sel("borg-ter", "14"); await page.selectOption("form.cv-ret [name='dor-qui']", "");
  await page.click("form.cv-ret button[type='submit']"); await wait(700);
  const r1 = await doc(`cargas/${UM}-2026-11-24-consultoria`), r2 = await doc(`cargas/${UM}-2026-11-26-consultoria`);
  ok("grava na coleção cargas existente (sem coleção nova)", !!r1 && !!r2 && !(await page.evaluate(() => window.__writes.some(w => !/^(cargas|tarefas)\//.test(w[1])))));
  ok("mesmo formato de cargas: alunoId, data, presença, Borg, minutos, carga = min × Borg", r1.alunoId === UM && r1.data === "2026-11-24" && r1.presenca === true && r1.borg === 14 && r1.minutos === 50 && r1.carga === 700 && r1.turmaId === "consultoria" && r1.origem === "consultoria");
  const ag = (r1.exercicios || []).find(x => x.nome === "Agachamento goblet");
  ok("exercício com carga e unidade, reps por série e RIR percebido", !!ag && ag.cargaUsada === "20 kg" && ag.reps.join() === "10,10,10" && ag.rir === 2 && ag.tempoPlan === "8-10 rep" && ag.cargaPlan === "20 kg · RIR 2");
  ok("dor registrada como sim/não e onde", r1.dor && r1.dor.sim === false && r1.dor.onde === "");
  ok("sessão não feita fica registrada como não feita", r2.presenca === false && r2.borg === null && r2.carga === 0 && !(r2.exercicios || []).length);
  ok("após o retorno, engajamento vira Ativo", /^Ativo · 0 d/.test(await tagDe(UM)) && /Retorno salvo: 1 de 2/.test(await txt()));
  await abrirFicha(UM);
  ok("reabrir mostra o retorno registrado e preenchido", (await page.locator("form.cv-ret .cv-tag.on").count()) === 2 && (await page.inputValue("form.cv-ret [name='carga-ter-1-0']")) === "20 kg");

  // ===== progressão: sem incremento, a sugestão aparece mas não aplica =====
  await page.click("[data-cons-sub='revisao']"); await wait(400);
  await clicar(`[data-rv='sel'][data-aluno='${UM}']`); await wait(500);
  t = await txt();
  const pAntes = await escritas(/^planejamentos\//);
  ok("sucesso (topo da faixa e RIR no alvo) sugere aumento", /Aumentar · Agachamento goblet/.test(t));
  ok("falha em duas semanas seguidas sugere redução", /Reduzir · Remada curvada/.test(t));
  ok("sem incremento no Meu método, aceitar fica bloqueado", /defina o incremento em Meu método/.test(t) && await page.locator(".prog [data-rv='prog-aceitar']:not([disabled])").count() === 0);
  ok("Prancha (tempo, sem faixa de reps) não gera sugestão", !/· Prancha/.test(t));

  // incremento no Meu método
  await page.click("[data-cons-sub='construcao']"); await wait(400);
  await page.fill("form.cv-inc [name='incremento']", "2,5"); await page.click("form.cv-inc button[type='submit']"); await wait(300);
  ok("incremento sem unidade é recusado", /Incremento precisa de número e unidade/.test(await txt()));
  await page.fill("form.cv-inc [name='incremento']", "2,5 kg"); await page.click("form.cv-inc button[type='submit']"); await wait(400);
  const met = await doc("config/metodo");
  ok("incremento salvo em config/metodo sem perder protocolos e regras", met.incremento === "2,5 kg" && (met.protocolos || []).length === 1 && met.regrasValidadas && met.regrasValidadas["R-LOMBAR"]);

  await page.click("[data-cons-sub='revisao']"); await wait(400);
  await clicar(`[data-rv='sel'][data-aluno='${UM}']`); await wait(500);
  t = await txt();
  ok("sugestão mostra a carga nova pelo incremento", /20 kg · RIR 2 → 22,5 kg · RIR 2/.test(t) && /30 kg · RIR 2 → 27,5 kg · RIR 2/.test(t));
  await wait(800);
  ok("nada é aplicado sozinho (plano intacto até o clique)", (await escritas(/^planejamentos\//)) === pAntes);
  const chaveA = await page.getAttribute(".prog [data-rv='prog-aceitar'][data-chave^='aumentar|agachamento goblet']", "data-chave");
  await clicar(`.prog [data-rv='prog-aceitar'][data-chave='${chaveA}']`); await wait(700);
  let pl = await doc(`planejamentos/${UM}-2026-11-02`), w5 = pl.semanas.find(w => w.n === 5), w4 = pl.semanas.find(w => w.n === 4);
  const cargasAg = w5.sessoes.flatMap(s => s.blocos.flatMap(bl => bl.exercicios.filter(e => e.nome === "Agachamento goblet").map(e => e.carga)));
  ok("aceitar aplica o incremento no próximo microciclo", cargasAg.length === 2 && cargasAg.every(c => c === "22,5 kg · RIR 2"), cargasAg.join(" | "));
  ok("aceitar não mexe em outras semanas", w4.sessoes.every(s => s.blocos[1].exercicios[0].carga === "20 kg · RIR 2"));
  ok("decisão aceita fica registrada no microciclo", w5.progressao && w5.progressao[chaveA] && w5.progressao[chaveA].decisao === "aceita");
  const chaveR = await page.getAttribute(".prog [data-rv='prog-rejeitar'][data-chave^='reduzir|remada curvada']", "data-chave");
  await clicar(`.prog [data-rv='prog-rejeitar'][data-chave='${chaveR}']`); await wait(700);
  pl = await doc(`planejamentos/${UM}-2026-11-02`); w5 = pl.semanas.find(w => w.n === 5);
  ok("rejeitar mantém a carga e registra a decisão", w5.sessoes.every(s => s.blocos[1].exercicios[1].carga === "30 kg · RIR 2") && w5.progressao[chaveR].decisao === "rejeitada");
  t = await txt();
  ok("decididas saem dos botões e mostram a decisão", /Decisão: aceita/.test(t) && /Decisão: rejeitada/.test(t) && (await page.locator(".prog [data-rv='prog-aceitar']").count()) === 0);

  // dor bloqueia aumento; menor ganha nota de progressão conservadora; Borg não decide
  const exOk = [{ nome: "Agachamento goblet", bloco: 1, ex: 0, series: "3", tempoPlan: "8-10 rep", cargaPlan: "20 kg · RIR 2", cargaUsada: "20 kg", reps: [10, 10, 10], rir: 3 }];
  await setDoc(`cargas/${CARLA}-2026-11-24-consultoria`, { alunoId: CARLA, turmaId: "consultoria", origem: "consultoria", data: "2026-11-24", dia: "ter", semana: "2026-11-23", presenca: true, borg: 20, minutos: 50, carga: 1000, dor: { sim: true, onde: "joelho direito" }, exercicios: exOk, respondidoEm: "2026-11-26" });
  await setDoc(`cargas/${MENOR}-2026-11-24-consultoria`, { alunoId: MENOR, turmaId: "consultoria", origem: "consultoria", data: "2026-11-24", dia: "ter", semana: "2026-11-23", presenca: true, borg: 7, minutos: 50, carga: 350, dor: { sim: false, onde: "" }, exercicios: exOk, respondidoEm: "2026-11-26" });
  await wait(300);
  await clicar(`[data-rv='sel'][data-aluno='${CARLA}']`); await wait(500);
  t = await txt();
  ok("dor relatada bloqueia o aceite do aumento", /dor relatada \(joelho direito\)/.test(t) && (await page.locator(".prog [data-rv='prog-aceitar'][data-chave^='aumentar']:not([disabled])").count()) === 0);
  await clicar(`[data-rv='sel'][data-aluno='${MENOR}']`); await wait(500);
  t = await txt();
  ok("menor de 18: aumento com nota de supervisão", /Aumentar · Agachamento goblet/.test(t) && /menor de 18: progressão conservadora, sempre com supervisão/.test(t));

  // descarga: maioria dos exercícios falhando duas semanas seguidas
  const exFalha = [{ nome: "Agachamento goblet", bloco: 1, ex: 0, series: "3", tempoPlan: "8-10 rep", cargaPlan: "20 kg · RIR 2", cargaUsada: "20 kg", reps: [7, 6, 6], rir: 0 },
    { nome: "Remada curvada", bloco: 1, ex: 1, series: "3", tempoPlan: "10-12 rep", cargaPlan: "30 kg · RIR 2", cargaUsada: "30 kg", reps: [8, 8, 7], rir: 0 }];
  for (const [d, s] of [["2026-11-17", "2026-11-16"], ["2026-11-24", "2026-11-23"]]) await setDoc(`cargas/${DANI}-${d}-consultoria`, { alunoId: DANI, turmaId: "consultoria", origem: "consultoria", data: d, dia: "ter", semana: s, presenca: true, borg: 17, minutos: 50, carga: 850, dor: { sim: false, onde: "" }, exercicios: exFalha, respondidoEm: "2026-11-25" });
  await wait(300);
  await clicar(`[data-rv='sel'][data-aluno='${DANI}']`); await wait(500);
  t = await txt();
  ok("falhas em duas semanas na maioria dos exercícios sugerem descarga", /Semana de descarga/.test(t) && /2 de 2 exercícios avaliados/.test(t));
  const pD = await escritas(/^planejamentos\/dani/);
  await clicar(".prog [data-rv='prog-aceitar'][data-chave^='descarga|']"); await wait(700);
  const plD = await doc(`planejamentos/${DANI}-2026-11-02`), wD = plD.semanas.find(w => w.n === 5);
  ok("aceitar a descarga tira 1 série dos blocos principais do próximo microciclo", (await escritas(/^planejamentos\/dani/)) === pD + 1 && wD.sessoes.every(s => s.blocos[1].exercicios.every(e => e.series === "2") && s.blocos[0].exercicios[0].series === "1"));

  // visual: celular sem rolagem horizontal na ficha do retorno
  await page.setViewportSize({ width: 390, height: 860 }); await wait(200);
  await page.click("[data-cons-sub='atletas']"); await wait(400); await abrirFicha(UM);
  const larg = await page.evaluate(() => document.documentElement.scrollWidth);
  ok("celular: ficha do retorno sem rolagem horizontal", larg <= 392, String(larg));

  ok("sem erro de página", !erros.length, erros.slice(0, 3).join(" | "));
  await b.close();
})().catch(e => { console.log("ERRO " + e.message); process.exit(1); });
