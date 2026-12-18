// Fase 3 (readaptada em dez/2026 à base sintética de common.js): Biblioteca, Meu método (prévia e exceções), anamnese → restrições, mesociclo com modelo e porquê
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const { SEED, INIT_FN, SCR, plano } = require("./common.js");
const ALVO = path.join(SCR, "hall/index.html");
const wait = ms => new Promise(r => setTimeout(r, ms));
const planej = { ...plano("atleta-teste-um"), inicio: "2026-11-09" };
const ID = "atleta-teste-um", MENOR = "menor-teste-f3";
const planoId = ID + "-" + planej.inicio, planoMenor = MENOR + "-" + planej.inicio;
delete planej.id;
planej.semanas[3].sessoes = [
  { dia: "ter", foco: "Força de posterior", minutos: 50, borgEsperado: 12, capacidades: { forca: 30, potencia: 10, aerobico: 5, mobilidade: 5 } },
  { dia: "qui", foco: "Sprint", minutos: 45, borgEsperado: 14, capacidades: { forca: 5, potencia: 25, aerobico: 5, mobilidade: 5 } }];
const planMenor = JSON.parse(JSON.stringify(planej)); planMenor.alunoId = MENOR;
const alunos = { "aluno-turma": SEED.alunos["aluno-turma"], [ID]: SEED.alunos[ID] };
alunos[ID] = { ...alunos[ID], categoria: "performance", consultoriaAtiva: "sim", recebeTreinos: "sim", emailAtleta: "atleta@exemplo.com", tipoTreino: "forca", objetivoPrincipal: "performance", objetivos: ["Ganhar força"], nascimento: "1995-05-05", responsavel: "", contato: "", equipamentos: "halteres, elástico, barra", restricoes: "", frequenciaSemanal: 2, diasDisponiveis: ["ter", "qui"], duracaoSessao: 50 };
alunos[MENOR] = { nome: "Atleta Menor Teste", status: "ativo", consultoriaAtiva: "sim", recebeTreinos: "sim", emailAtleta: "menor@exemplo.com", nascimento: "2012-03-03", responsavel: "Responsável", equipamentos: "", categoria: "performance" };
const anamneses = { ...SEED.anamneses, "f3-anam": { alunoId: ID, data: "2026-10-01", respostas: { lesoesHist: "Hérnia de disco lombar em 2023, sem dor hoje", cirurgiaQual: "não", saudeQual: "" }, lesoes: [{ regiao: "Lombar" }] } };
const SEED2 = { ...SEED, alunos, anamneses, planejamentos: { [planoId]: planej, [planoMenor]: planMenor }, config: { envio: { emailTreinador: "treinador@exemplo.com", pausado: false } } };
const BIB_VALUES = [["Exercício", "Padrão de movimento", "Capacidade", "Equipamento", "Nível mínimo", "Adaptação", "Fonte", "Aprovado pelo treinador"],
  ["Agachamento goblet", "Agachamento", "Força", "Halteres", "Iniciante", "Agachamento no banco", "https://exemplo.com/goblet", "sim"],
  ["Levantamento terra romeno", "Dobradiça", "Força", "Halteres", "Intermediário", "Terra romeno com elástico", "", "sim"],
  ["Ponte de glúteo", "Dobradiça", "Força", "Peso corporal", "Iniciante", "Ponte no chão", "", "Sim"],
  ["Remada curvada", "Puxar", "Força", "Barra", "Intermediário", "Remada com elástico", "", "sim"],
  ["Sprint de 20 m", "Locomoção", "Velocidade", "Nenhum", "Iniciante", "Corrida de 10 m", "", "não"]];

const fake = prompt => {
  const dia = /SESSÃO A DETALHAR: Terça/.test(prompt) ? "ter" : "qui";
  return { titulo: "Força", intencao: "Força com técnica.", capacidades: ["forca"], padroes: ["Dobradiça"],
    blocos: [
      { tipo: "aquecimento", nome: "Aquecimento", minutos: 10, intencao: "Preparar.", formato: "Circuito leve", voltas: 1, exercicios: [{ nome: "Marcha com elevação", series: "1", tempo: "30s", carga: "", descanso: "10s", obs: "", adaptacao: "Marcha sem elevação" }] },
      { tipo: "principal", nome: "Bloco principal", minutos: 30, intencao: "Carregar o padrão.", formato: "Estações", voltas: 3, exercicios: [
        { nome: "Levantamento terra romeno", series: "3", tempo: "10 rep", carga: "RIR 2", descanso: "60s", obs: "", adaptacao: "Terra romeno com elástico" },
        { nome: dia === "ter" ? "Ponte de glúteo" : "Sprint de 20 m", series: "3", tempo: "12 rep", carga: "RIR 3", descanso: "45s", obs: "", adaptacao: "Versão no chão" }] }],
    obs: [], regras: ["DOS-002"], lacunas: [] };
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1360, height: 1000 } });
  const page = await ctx.newPage();
  const erros = []; page.on("pageerror", e => erros.push(e.message));
  await page.addInitScript(INIT_FN, SEED2);
  await page.addInitScript(vals => {
    const prev = window.claude.use; window.__mcp = []; window.__semAba = false;
    window.claude.use = async n => {
      if (n === "mcp") return { callTool: async (srv, tool, input) => {
        window.__mcp.push({ srv, tool, input });
        if (srv === "Google Sheets" && tool === "get_values") {
          if (window.__semAba) { const e = new Error("Unable to parse range: 'Biblioteca'!A1:Z2000"); e.code = "tool_error"; throw e; }
          return { payload: { values: vals } };
        }
        return { payload: {} };
      } };
      if (n === "sample") { const base = await prev(n); return { json: async (prompt, opts) => {
        window.__prompts.push(prompt);
        if (/SESSÃO INDIVIDUAL/.test(prompt)) return window.__fake(prompt);
        const out = await base.json(prompt, opts);
        return { ...out, decisoes: [{ decisao: "Modelo ondulatório semanal", porque: "duas sessões por semana na ficha" }, { decisao: "Sem carga axial alta", porque: "restrição lombar confirmada" }] };
      } }; }
      return prev(n);
    };
  }, BIB_VALUES);
  await page.addInitScript(fakeSrc => { window.__fake = new Function("prompt", "return (" + fakeSrc + ")(prompt);"); }, fake.toString());
  await page.clock.setFixedTime(new Date("2026-11-27T12:00:00"));
  await page.goto("file://" + ALVO);
  await page.waitForSelector(".nav button[data-view='home']", { timeout: 20000 });
  await page.click(".nav button[data-view='home']"); await wait(700);
  await page.click("[data-home='go'][data-v='cons']"); await wait(500);
  const ok = (n, c, x = "") => console.log(`${c ? "ok  " : "FALHA"} ${n}${x ? " · " + x : ""}`);
  const txt = () => page.evaluate(() => document.querySelector("#consv")?.textContent || "");
  const doc = p => page.evaluate(async p => { const db = await window.claude.use("db"); const d = await db.doc(p).get(); return d.exists ? d.data() : null; }, p);
  const escritas = re => page.evaluate(src => window.__writes.filter(w => new RegExp(src).test(w[1])).length, re.source);
  const clicar = sel => page.evaluate(s => document.querySelector(s).click(), sel);
  const semana = async id => (await doc("planejamentos/" + id)).semanas.find(w => w.n === 4);
  const tick = async () => { const t = await page.evaluate(() => Date.now()); await page.clock.setFixedTime(new Date(t + 60000)); };

  // monta os blocos dos dois dias
  await page.click("[data-cons-sub='construcao']"); await wait(300);
  await page.click(`[data-cons='linha'][data-aluno='${ID}']`); await wait(200);
  await page.click("[data-cons='ind-montar']"); await wait(1500);

  // ===== Biblioteca =====
  await page.click("[data-cons-sub='revisao']"); await wait(300);
  await clicar(`[data-rv='sel'][data-aluno='${ID}']`); await wait(400);
  await page.click("[data-rv='dia'][data-dia='ter']"); await wait(400);
  ok("lê a aba Biblioteca da planilha", await page.evaluate(() => window.__mcp.some(c => c.tool === "get_values" && /^(__ID_PLANILHA_BIBLIOTECA__|[A-Za-z0-9_-]{40,})$/.test(c.input.spreadsheetId) && /Biblioteca/.test(c.input.range))));
  let t = await txt();
  ok("nome fora da Biblioteca fica marcado", /fora da Biblioteca/.test(t) && await page.locator("[data-rv='bib-propor'][data-nome='Marcha com elevação']").count() === 1);
  ok("aprovado na planilha não ganha marca", await page.locator("[data-rv='bib-propor'][data-nome='Levantamento terra romeno']").count() === 0);
  ok("alerta de individualização, sem bloquear aprovação", /exercício\(s\) fora da Biblioteca aprovada/.test(t) && !/Impedimentos de aprovação\s*\d*\s*[^N]*fora da Biblioteca/.test(t));
  await page.click("[data-rv='bib-abrir'][data-bloco='1']"); await wait(300);
  const nomes = await page.$$eval(".bib-lista li b", els => els.map(e => e.textContent));
  ok("lista só os aprovados (4) e conta os pendentes", nomes.length === 4 && !nomes.includes("Sprint de 20 m") && /1 aguardando aprovação/.test(await txt()), nomes.join(", "));
  await page.selectOption("[data-rv-bibf='equipamento']", "Barra"); await wait(300);
  let nomesF = await page.$$eval(".bib-lista li b", els => els.map(e => e.textContent));
  ok("filtro por equipamento", nomesF.length === 1 && nomesF[0] === "Remada curvada");
  await page.selectOption("[data-rv-bibf='equipamento']", ""); await wait(300);
  await page.selectOption("[data-rv-bibf='padrao']", "Dobradiça"); await wait(300);
  nomesF = await page.$$eval(".bib-lista li b", els => els.map(e => e.textContent));
  ok("filtro por padrão de movimento", nomesF.length === 2 && nomesF.includes("Ponte de glúteo"));
  await page.selectOption("[data-rv-bibf='padrao']", ""); await wait(300);
  await page.fill("[data-rv-bibq]", "goblet"); await wait(100);
  const visiveis = await page.$$eval(".bib-lista li[data-bib-nome]", els => els.filter(e => !e.hidden).map(e => e.textContent));
  ok("busca por nome", visiveis.length === 1 && /Agachamento goblet/.test(visiveis[0]));
  const iGoblet = await page.$$eval(".bib-lista [data-rv='bib-inserir']", els => els.findIndex(e => /goblet/.test(e.closest("li").textContent)));
  const antesIns = await escritas(/^planejamentos\//);
  await page.locator(".bib-lista [data-rv='bib-inserir']").nth(iGoblet).click(); await wait(600);
  let sw = await semana(planoId), ter = sw.sessoes.find(s => s.dia === "ter"), exs = ter.blocos[1].exercicios;
  ok("inserir grava no bloco da sessão aberta", (await escritas(/^planejamentos\//)) > antesIns && exs.some(e => e.nome === "Agachamento goblet" && e.adaptacao === "Agachamento no banco" && !e.carga));
  ok("exercício inserido não ganha campo novo no banco", Object.keys(exs.find(e => e.nome === "Agachamento goblet")).sort().join() === "adaptacao,carga,descanso,distancia,nome,obs,ritmo,series,tempo");
  await page.click("[data-rv='bib-propor'][data-nome='Marcha com elevação']"); await wait(500);
  const ap = await page.evaluate(() => window.__mcp.find(c => c.tool === "append_values"));
  ok("propor novo exercício entra na planilha como pendente", !!ap && ap.input.values[0][0] === "Marcha com elevação" && ap.input.values[0][7] === "não");
  ok("depois de proposto, aparece como pendente", /pendente na Biblioteca/.test(await txt()));
  await page.evaluate(() => { window.__semAba = true; });
  await page.click("[data-rv='bib-abrir'][data-bloco='1']"); await wait(200);
  await page.click("[data-rv='bib-ler']"); await wait(500);
  ok("sem a aba: diz o que falta e as colunas", /não tem a aba "Biblioteca"/.test(await txt()) && /Aprovado pelo treinador/.test(await txt()));
  await page.evaluate(() => { window.__semAba = false; });
  await page.click("[data-rv='bib-ler']"); await wait(500);
  await page.click("[data-rv='bib-fechar']"); await wait(200);

  // ===== Meu método =====
  await page.click("[data-cons-sub='construcao']"); await wait(300);
  await clicar(".metodo details summary"); await wait(100);
  const preencher = async d => { for (const [k, v] of Object.entries(d)) await page.fill(`form.cv-prot [name='${k}']`, v); await page.click("form.cv-prot button[type='submit']"); await wait(400); };
  const cfgAntes = await escritas(/^config\/metodo/);
  await preencher({ nome: "Escala errada", series: "3", tempo: "8 rep", carga: "nível 3 de 5", descanso: "60 s" });
  ok("protocolo com escala 1 a 5 é recusado", /Carga inválida/.test(await txt()) && (await escritas(/^config\/metodo/)) === cfgAntes);
  await clicar(".metodo details summary"); await wait(100);
  await preencher({ nome: "Sem carga", series: "3", tempo: "8 rep", carga: "", descanso: "60 s" });
  ok("protocolo sem carga é recusado", /Informe a carga/.test(await txt()) && (await escritas(/^config\/metodo/)) === cfgAntes);
  await clicar(".metodo details summary"); await wait(100);
  await preencher({ nome: "Força base", series: "4", tempo: "6 rep", carga: "RIR 2", descanso: "90 s", metodo: "séries tradicionais", equipamento: "halteres" });
  await clicar(".metodo details summary"); await wait(100);
  await preencher({ nome: "Teste 1RM", series: "3", tempo: "1 rep", carga: "90% 1RM", descanso: "180 s" });
  await clicar(".metodo details summary"); await wait(100);
  await preencher({ nome: "Terra pesado", series: "5", tempo: "5 rep", carga: "80%", descanso: "120 s", evitarSe: "lombar, hérnia" });
  const met = await doc("config/metodo");
  ok("três protocolos salvos em config/metodo", met && met.protocolos.length === 3 && met.protocolos[0].carga === "RIR 2" && met.protocolos[0].equipamento === "halteres");

  // prévia no bloco e aplicação
  await page.click("[data-cons-sub='revisao']"); await wait(300);
  await page.click("[data-rv='dia'][data-dia='ter']"); await wait(300);
  await page.click("[data-rv='prot-abrir'][data-bloco='1']"); await wait(300);
  const idForca = met.protocolos[0].id, idRM = met.protocolos[1].id, idTerra = met.protocolos[2].id;
  const antesPrev = await escritas(/^planejamentos\//);
  await page.selectOption("[data-rv-prot]", idForca); await wait(400);
  t = await txt();
  ok("prévia antes de aplicar, sem gravar", /Prévia/.test(t) && await page.locator(".prot-prev tbody tr").count() === 3 && (await escritas(/^planejamentos\//)) === antesPrev);
  ok("prévia mostra antes e depois", /RIR 2/.test(await page.locator(".prot-prev").textContent()) && /90 s/.test(await page.locator(".prot-prev").textContent()));
  await tick();
  await page.click("[data-rv='prot-aplicar']"); await wait(700);
  sw = await semana(planoId); ter = sw.sessoes.find(s => s.dia === "ter");
  ok("aplicar muda só o bloco escolhido", ter.blocos[1].exercicios.every(e => e.series === "4" && e.carga === "RIR 2" && e.descanso === "90 s" && /Método: séries tradicionais/.test(e.obs)) && ter.blocos[0].exercicios[0].carga === "");
  ok("outra sessão não muda", sw.sessoes.find(s => s.dia === "qui").blocos[1].exercicios.every(e => e.series === "3"));
  await page.click("[data-rv='prot-abrir'][data-bloco='1']"); await wait(300);
  await page.selectOption("[data-rv-prot]", idTerra); await wait(400);
  t = await txt();
  ok("restrição da anamnese exclui o atleta, com motivo", /Este atleta fica de fora/.test(t) && /lombar/.test(t) && await page.locator("[data-rv='prot-aplicar']").isDisabled());
  await page.click("[data-rv='prot-fechar']"); await wait(200);
  // bloco validado não abre biblioteca nem protocolo
  await page.click("[data-rv='validar'][data-bloco='0']"); await wait(600);
  ok("bloco validado bloqueia Biblioteca e protocolo", await page.locator("[data-rv='bib-abrir'][data-bloco='0']").isDisabled() && await page.locator("[data-rv='prot-abrir'][data-bloco='0']").isDisabled());

  // lote com exceções
  await page.click("[data-cons-sub='construcao']"); await wait(300);
  await page.selectOption("[data-cons-protlote]", idRM); await wait(300);
  await page.click("[data-cons='prot-lote-previa']"); await wait(400);
  t = await page.locator(".prot-prev-lote").textContent();
  ok("prévia do lote: menor fica de fora pela 1RM", /Atleta Menor Teste/.test(t) && /Fica de fora: [^]*menor de 18/.test(t));
  ok("prévia do lote: adulto compatível com contagem", /Atleta Teste Um[^]*\d+ exercício\(s\) mudam/.test(t));
  const menorAntes = await escritas(new RegExp("^planejamentos/" + planoMenor));
  await tick();
  await page.click("[data-cons='prot-lote-ok']"); await wait(900);
  sw = await semana(planoId);
  ok("lote aplica no compatível (blocos principais)", sw.sessoes.every(s => s.blocos[1].exercicios.every(e => e.carga === "90% 1RM")));
  ok("lote não toca o atleta excluído", (await escritas(new RegExp("^planejamentos/" + planoMenor))) === menorAntes);
  ok("resumo do lote cita os excluídos", /ficaram de fora pelas exceções/.test(await txt()));
  await page.selectOption("[data-cons-protlote]", idForca); await wait(300);
  await page.click("[data-cons='prot-lote-previa']"); await wait(400);
  ok("equipamento ausente na ficha exclui", /equipamentos não informados na ficha/.test(await page.locator(".prot-prev-lote").textContent()));
  await page.click("[data-cons='prot-lote-nao']"); await wait(200);

  // ===== Anamnese → restrições =====
  await page.click("[data-cons-sub='atletas']"); await wait(500);
  t = await txt();
  ok("sugestão com motivo, fonte do módulo aprovado e status", /Restrições sugeridas pela anamnese/.test(t) && /Hérnia de disco lombar/.test(t) && /Hayden et al., 2021 \(Cochrane\)/.test(t) && /aguardando validação profissional/.test(t));
  ok("nada entra sem confirmar", !((await doc("alunos/" + ID)).restricoes || "").includes("R-LOMBAR"));
  await clicar(`[data-cons='rest-add'][data-aluno='${ID}'][data-v='R-LOMBAR']`); await wait(500);
  ok("confirmar grava na ficha, com a regra", /\[R-LOMBAR\]/.test((await doc("alunos/" + ID)).restricoes || ""));
  ok("sugestão some depois de adicionada", await page.locator(`[data-cons='rest-add'][data-aluno='${ID}'][data-v='R-LOMBAR']`).count() === 0);
  await page.click("[data-cons-sub='construcao']"); await wait(300);
  await clicar("[data-cons='regra-validar'][data-v='R-LOMBAR']"); await wait(400);
  ok("validar regra registra a validação", !!((await doc("config/metodo")).regrasValidadas || {})["R-LOMBAR"] && /validada em/.test(await txt()));
  ok("protocolos continuam salvos após validar regra", (await doc("config/metodo")).protocolos.length === 3);

  // ===== Mesociclo em um toque =====
  await page.click(`[data-cons='linha'][data-aluno='${ID}']`); await wait(200);
  await page.click(`[data-cons='meso'][data-aluno='${ID}']`); await wait(600);
  const f = await page.evaluate(() => ({ obj: document.querySelector("[data-plf='objetivo']")?.value, rest: document.querySelector("[data-plf='restricoes']")?.value, min: document.querySelector("[data-plf='minutos']")?.value, modelo: !!document.querySelector("[data-plf='modelo']") }));
  ok("formulário nasce da ficha", /Ganhar força/.test(f.obj || "") && /R-LOMBAR/.test(f.rest || "") && f.min === "50" && f.modelo, JSON.stringify(f));
  await page.selectOption("[data-plf='modelo']", "ondulatoria-semanal");
  const planAntes = await escritas(/^planejamentos\//);
  await page.click("[data-db='pl-montar']"); await wait(1200);
  const pr = await page.evaluate(() => window.__prompts.filter(p => /PLANEJAMENTO INDIVIDUAL/.test(p)).pop() || "");
  ok("prompt do mesociclo sem nome do atleta", !!pr && !/Gabriel/.test(pr) && !/atleta@exemplo/.test(pr));
  ok("prompt com ficha e modelo escolhido", /FICHA DA CONSULTORIA/.test(pr) && /Ondulatória semanal/.test(pr) && /halteres/.test(pr) && /"decisoes"/.test(pr));
  const prevTxt = await page.evaluate(() => document.querySelector(".pl-prev")?.textContent || "");
  ok("prévia mostra o modelo e o porquê", /Modelo: Ondulatória semanal/.test(prevTxt) && /Por que cada decisão/.test(prevTxt) && /restrição lombar confirmada/.test(prevTxt));
  ok("rascunho: nada gravado antes de Gravar", (await escritas(/^planejamentos\//)) === planAntes);
  await page.click("[data-db='pl-gravar']"); await wait(600);
  const novo = await page.evaluate(() => window.__writes.filter(w => /^planejamentos\//.test(w[1])).map(w => w[1]).pop());
  const nd = novo && await doc(novo);
  ok("gravar guarda modelo e decisões", !!nd && nd.modelo === "ondulatoria-semanal" && nd.decisoes.length === 2);

  // prompt da sessão leva restrições confirmadas e Biblioteca, sem nome
  await page.click(".nav button[data-view='home']"); await wait(400);
  await page.click("[data-home='go'][data-v='cons']"); await wait(400);
  await page.click("[data-cons-sub='revisao']"); await wait(400);
  await clicar(`[data-rv='sel'][data-aluno='${ID}']`); await wait(300);
  await page.evaluate(() => { const b = [...document.querySelectorAll("[data-rv='regerar-sessao'], [data-rv='sessao-montar']")].find(x => !x.disabled); if (b) b.click(); });
  await wait(1200);
  const ps = await page.evaluate(() => window.__prompts.filter(p => /SESSÃO INDIVIDUAL/.test(p)).pop() || "");
  ok("prompt da sessão: restrições e Biblioteca, sem nome", /restricoesConfirmadas/.test(ps) && /R-LOMBAR/.test(ps) && /BIBLIOTECA APROVADA/.test(ps) && /Agachamento goblet/.test(ps) && !/Gabriel/.test(ps));

  // celular
  await page.setViewportSize({ width: 390, height: 844 }); await wait(300);
  // independente do dia: abre a Biblioteca na primeira sessão que já tem blocos (o mesociclo novo pode ter mudado os dias)
  for (const d of await page.$$eval("[data-rv='dia']", els => els.map(e => e.dataset.dia))) {
    await page.click(`[data-rv='dia'][data-dia='${d}']`); await wait(300);
    if (await page.locator("[data-rv='bib-abrir']:not([disabled])").count()) { await page.locator("[data-rv='bib-abrir']:not([disabled])").last().click(); await wait(400); break; }
  }
  ok("Biblioteca aberta no celular", await page.locator(".bib-painel").count() === 1);
  const larg = await page.evaluate(() => document.documentElement.scrollWidth);
  ok("390 px sem rolagem lateral com a Biblioteca aberta", larg <= 391, String(larg));
  await page.click("[data-cons-sub='construcao']"); await wait(300);
  const larg2 = await page.evaluate(() => document.documentElement.scrollWidth);
  ok("390 px sem rolagem lateral no Meu método", larg2 <= 391, String(larg2));

  ok("sem erros de página", !erros.length, erros.join(" | "));
  console.log("erros de página: " + (erros.length ? erros.join(" | ") : "nenhum"));
  await b.close();
})().catch(e => { console.log("FALHA execução: " + e.message); process.exit(1); });
