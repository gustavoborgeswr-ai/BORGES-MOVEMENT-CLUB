// Regras inegociáveis na Central de revisão: escala 1 a 5 bloqueia aprovação, menor sem responsável bloqueia envio,
// nada sai sem microciclo aprovado, aprovação cai quando o treino muda, prompt de sessão sem nome/CPF/contato
const path = require("path");
const { chromium } = require("playwright");
const { SEED, INIT_FN, SCR, plano } = require("./common.js");
const wait = ms => new Promise(r => setTimeout(r, ms));
const UM = "atleta-teste-um", MEN = "menor-sem-resp";
const SEED2 = JSON.parse(JSON.stringify(SEED));
const pUm = plano(UM); pUm.semanas.find(w => w.n === 5).sessoes[0].blocos[1].exercicios[0].carga = "nível 3 de 5";
SEED2.planejamentos = { [UM + "-2026-11-02"]: pUm, [MEN + "-2026-11-02"]: plano(MEN) };
SEED2.alunos = { [UM]: { ...SEED.alunos[UM], cpf: "987.654.321-00" }, [MEN]: { ...SEED.alunos[UM], nome: "Lia Menor Sobrenome", nascimento: "2011-02-02", responsavel: "", contatoResponsavel: "" } };

(async () => {
  const b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 1360, height: 1000 } })).newPage();
  const erros = []; page.on("pageerror", e => erros.push(e.message));
  await page.addInitScript(INIT_FN, SEED2);
  await page.clock.setFixedTime(new Date("2026-11-27T12:00:00"));
  await page.goto("file://" + path.join(SCR, "hall/index.html"));
  await page.waitForSelector(".nav button[data-view='home']", { timeout: 20000 });
  const ok = (n, c, x = "") => console.log(`${c ? "ok  " : "FALHA"} ${n}${x ? " · " + x : ""}`);
  const txt = () => page.evaluate(() => document.querySelector("#consv")?.textContent || "");
  const doc = p => page.evaluate(async p => { const db = await window.claude.use("db"); const d = await db.doc(p).get(); return d.exists ? d.data() : null; }, p);
  const clicar = sel => page.evaluate(s => document.querySelector(s).click(), sel);
  await page.click(".nav button[data-view='home']"); await wait(700);
  await page.click("[data-home='go'][data-v='cons']"); await wait(400);
  await page.click("[data-cons-sub='revisao']"); await wait(400);

  await clicar(`[data-rv='sel'][data-aluno='${UM}']`); await wait(400);
  let t = await txt();
  ok("escala 1 a 5 vira impedimento de aprovação", /carga sem unidade: use kg, %, RIR ou tempo \(escala de 1 a 5 não vale\)/.test(t));
  ok("com impedimento, Aprovar microciclo fica desligado", await page.locator("[data-rv='aprovar'][disabled]").count() === 1);
  ok("sem aprovação, Liberar envio fica desligado", await page.locator("[data-rv='liberar'][disabled]").count() === 1 && /Aprove o microciclo antes/.test(t));
  ok("sem aprovação, PNG da semana bloqueado", /Carga sem unidade em Ter · Agachamento goblet \(escala 1 a 5\)/.test(t));

  // corrigir a carga libera a aprovação; aprovar; mudar a carga derruba a aprovação
  await page.click("[data-rv='dia'][data-dia='ter']"); await wait(300);
  await page.fill("[data-rv-campo='carga'][data-bloco='1'][data-ex='0']", "20 kg · RIR 2");
  await page.locator("[data-rv-campo='carga'][data-bloco='1'][data-ex='0']").blur(); await wait(700);
  t = await txt();
  ok("carga com unidade tira o impedimento", !/escala de 1 a 5 não vale/.test(t));
  const podeAprovar = await page.locator("[data-rv='aprovar']:not([disabled])").count() === 1;
  ok("aprovação liberada com o microciclo completo", podeAprovar);
  if (podeAprovar) {
    await page.click("[data-rv='aprovar']"); await wait(600);
    ok("aprovar grava revisadoSemana e assinatura", (await doc("alunos/" + UM)).revisadoSemana === "2026-11-30");
    await page.fill("[data-rv-campo='carga'][data-bloco='1'][data-ex='1']", "32 kg · RIR 2");
    await page.locator("[data-rv-campo='carga'][data-bloco='1'][data-ex='1']").blur(); await wait(700);
    ok("mudar a carga depois de aprovado derruba a aprovação", /aprovação foi desfeita|Aprovação desatualizada/.test(await txt()));
  }

  await clicar(`[data-rv='sel'][data-aluno='${MEN}']`); await wait(400);
  t = await txt();
  ok("menor sem responsável: envio bloqueado", /Atleta menor sem responsável cadastrado/.test(t));
  ok("menor: alerta de conferir carga com o responsável", /Atleta menor de idade/.test(t));

  // prompt da sessão individual: sem nome completo, CPF, telefone ou e-mail
  await page.evaluate(() => { const b = [...document.querySelectorAll("[data-rv='regerar-sessao'], [data-rv='sessao-montar']")].find(x => !x.disabled); if (b) b.click(); });
  await clicar(`[data-rv='sel'][data-aluno='${UM}']`); await wait(300);
  await page.evaluate(() => { const b = [...document.querySelectorAll("[data-rv='regerar-sessao'], [data-rv='sessao-montar']")].find(x => !x.disabled); if (b) b.click(); });
  await wait(1200);
  const ps = await page.evaluate(() => window.__prompts.filter(p => /SESSÃO INDIVIDUAL/.test(p)));
  ok("prompt de sessão gerado", ps.length > 0, String(ps.length));
  ok("prompt sem nome, sobrenome, CPF, telefone ou e-mail", ps.length > 0 && ps.every(p => !/Atleta Teste Um|Lia Menor|Sobrenome|987\.654|90000-0001|@exemplo/.test(p)));
  ok("sem erro de página", !erros.length, erros.slice(0, 3).join(" | "));
  await b.close();
})().catch(e => { console.log("ERRO " + e.message); process.exit(1); });
