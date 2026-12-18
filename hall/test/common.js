// Base de teste reconstruída (dez/2026): dados 100% sintéticos, nenhum atleta real.
// INIT_FN instala window.claude.use com db falso (coleções em memória, escritas em window.__writes).
const path = require("path");
const SCR = path.resolve(__dirname, "..", "..");

const sessao = (dia, titulo, extra) => ({ dia, titulo, foco: titulo, minutos: 50, borgEsperado: 13, capacidades: { forca: 30, mobilidade: 10 },
  blocos: [
    { tipo: "aquecimento", nome: "Aquecimento", minutos: 10, exercicios: [{ nome: "Marcha com elevação", series: "1", tempo: "30 s", carga: "", descanso: "10 s", adaptacao: "Marcha simples" }] },
    { tipo: "principal", nome: "Bloco principal", minutos: 30, exercicios: [
      { nome: "Agachamento goblet", series: "3", tempo: "8-10 rep", carga: "20 kg · RIR 2", descanso: "90 s", adaptacao: "Agachamento no banco" },
      { nome: "Remada curvada", series: "3", tempo: "10-12 rep", carga: "30 kg · RIR 2", descanso: "90 s", adaptacao: "Remada com elástico" },
      { nome: "Prancha", series: "3", tempo: "30 s", carga: "peso corporal", descanso: "30 s", adaptacao: "Prancha nos joelhos" }, ...(extra || [])] },
    { tipo: "desaquecimento", nome: "Desaquecimento", minutos: 5, exercicios: [{ nome: "Respiração", series: "1", tempo: "5 min", carga: "", descanso: "" }] }] });
const plano = alunoId => ({ alunoId, inicio: "2026-11-02", modelo: "linear", semanas: [1, 2, 3, 4, 5, 6].map(n => ({ n, foco: "Força", sessoes: [sessao("ter", "Força A"), sessao("qui", "Força B")] })) });

const aluno = (nome, extra) => ({ nome, status: "ativo", categoria: "funcional", consultoriaAtiva: "sim", recebeTreinos: "sim", emailAtleta: "atleta@exemplo.com",
  nascimento: "1990-01-01", contato: "(11) 90000-0001", objetivoPrincipal: "saude", frequenciaSemanal: 2, diasDisponiveis: ["ter", "qui"], duracaoSessao: 50, equipamentos: "halteres, barra", ...extra });
const ret = (alunoId, data, dia, semana, resp, exs, extra) => ({ alunoId, turmaId: "consultoria", origem: "consultoria", data, dia, semana, presenca: true, borg: 14, minutos: 50, carga: 700,
  dor: { sim: false, onde: "" }, exercicios: exs || [], respondidoEm: resp, fonte: "retorno do atleta, registrado pelo treinador", ...extra });
const exRet = (nome, tempoPlan, cargaPlan, cargaUsada, reps, rir) => ({ nome, bloco: 1, ex: 0, series: "3", tempoPlan, cargaPlan, cargaUsada, reps, rir });

const SEED = {
  categorias: { "c-raiz": { nome: "Raiz", pilar: "ESS", cor: "#C3D650", ordem: 1 } },
  memorias: { "ESS-001": { codigo: "ESS-001", categoria: "c-raiz", ramo: "Base", titulo: "Regra de teste", fato: "Fato sintético", status: "ativo" } },
  turmas: { "turma-t": { nome: "Turma Teste", categoria: "funcional", dias: ["seg", "qua"], horario: "07:00", duracao: 60 } },
  alunos: {
    "atleta-teste-um": aluno("Atleta Teste Um"),
    "bruno-risco-silva": aluno("Bruno Risco Silva", { contato: "(11) 98888-7777", cpf: "123.456.789-00" }),
    "carla-sem-dado": aluno("Carla Sem Dado"),
    "dani-esfria": aluno("Dani Esfria"),
    "edu-abandona": aluno("Edu Abandona"),
    "menor-risco": aluno("Mateus Menor Risco", { nascimento: "2012-05-05", responsavel: "Responsável Teste", contatoResponsavel: "(11) 97777-6666", contato: "" }),
    "aluno-turma": { nome: "Aluno Turma", status: "ativo", turmaId: "turma-t", categoria: "funcional" }
  },
  anamneses: {}, avaliacoes: {},
  planejamentos: Object.fromEntries(["atleta-teste-um", "bruno-risco-silva", "carla-sem-dado", "dani-esfria", "edu-abandona", "menor-risco"].map(id => [id + "-2026-11-02", plano(id)])),
  cargas: {
    // semana de 16/11 do atleta um: remada falhou (abaixo da faixa, RIR abaixo do alvo); agachamento no meio da faixa
    "atleta-teste-um-2026-11-17-consultoria": ret("atleta-teste-um", "2026-11-17", "ter", "2026-11-16", "2026-11-22", [
      exRet("Agachamento goblet", "8-10 rep", "20 kg · RIR 2", "20 kg", [9, 9, 8], 2), exRet("Remada curvada", "10-12 rep", "30 kg · RIR 2", "30 kg", [9, 8, 8], 1)]),
    "bruno-risco-silva-2026-11-12-consultoria": ret("bruno-risco-silva", "2026-11-12", "qui", "2026-11-09", "2026-11-13"),
    "dani-esfria-2026-11-19-consultoria": ret("dani-esfria", "2026-11-19", "qui", "2026-11-16", "2026-11-20"),
    "edu-abandona-2026-10-29-consultoria": ret("edu-abandona", "2026-10-29", "qui", "2026-10-26", "2026-11-01"),
    "menor-risco-2026-11-10-consultoria": ret("menor-risco", "2026-11-10", "ter", "2026-11-09", "2026-11-14"),
    // turma: duas faltas seguidas do aluno de turma (home "em risco") e uma presença
    "aluno-turma-2026-11-23-turma-t": { alunoId: "aluno-turma", turmaId: "turma-t", data: "2026-11-23", presenca: false, borg: null, minutos: 60, carga: 0 },
    "aluno-turma-2026-11-25-turma-t": { alunoId: "aluno-turma", turmaId: "turma-t", data: "2026-11-25", presenca: false, borg: null, minutos: 60, carga: 0 }
  },
  encontros: {}, planejamentoTurma: {}, agendas: {}, planos: {}, envios: {}, rotinaEnvios: {}, tarefas: {}, lancamentos: {}, eventos: {}, notas: {}, falas: {},
  config: { envio: { emailTreinador: "treinador@exemplo.com", pausado: false }, metodo: { protocolos: [], regrasValidadas: {} } }
};

function INIT_FN(seed) {
  const cols = JSON.parse(JSON.stringify(seed));
  const listeners = {};
  window.__writes = [];
  window.__prompts = [];
  const colOf = c => (cols[c] = cols[c] || {});
  const snapOf = c => ({ docs: Object.entries(colOf(c)).map(([id, d]) => ({ id, data: () => JSON.parse(JSON.stringify(d)), exists: true })), metadata: { fromCache: false }, size: Object.keys(colOf(c)).length });
  const notify = c => setTimeout(() => (listeners[c] || []).forEach(cb => { try { cb(snapOf(c)); } catch (e) { console.error(e); } }), 0);
  const docRef = p => {
    const [c, ...rest] = String(p).split("/"), id = rest.join("/");
    return {
      id, path: p,
      get: async () => { const d = colOf(c)[id]; return { id, exists: d !== undefined, data: () => d === undefined ? undefined : JSON.parse(JSON.stringify(d)) }; },
      set: async (data, opts) => { window.__writes.push(["set", p, JSON.parse(JSON.stringify(data))]); colOf(c)[id] = opts && opts.merge ? { ...(colOf(c)[id] || {}), ...JSON.parse(JSON.stringify(data)) } : JSON.parse(JSON.stringify(data)); notify(c); },
      update: async data => { if (colOf(c)[id] === undefined) { const e = new Error("not found"); e.code = "not_found"; throw e; } window.__writes.push(["update", p, JSON.parse(JSON.stringify(data))]); colOf(c)[id] = { ...colOf(c)[id], ...JSON.parse(JSON.stringify(data)) }; notify(c); },
      delete: async () => { window.__writes.push(["delete", p]); delete colOf(c)[id]; notify(c); }
    };
  };
  const query = c => ({
    onSnapshot: (cb, err) => { (listeners[c] = listeners[c] || []).push(cb); setTimeout(() => cb(snapOf(c)), 0); return () => { listeners[c] = (listeners[c] || []).filter(x => x !== cb); }; },
    get: async () => snapOf(c), where: () => query(c), orderBy: () => query(c), limit: () => query(c),
    doc: id => docRef(c + "/" + (id || ("auto-" + Math.random().toString(36).slice(2)))),
    add: async data => { const id = "auto-" + Math.random().toString(36).slice(2); await docRef(c + "/" + id).set(data); return { id }; }
  });
  const db = { collection: query, doc: docRef };
  window.claude = {
    use: async n => {
      if (n === "db") return db;
      if (n === "user") return { can: async () => true, me: async () => ({ id: "u1" }) };
      if (n === "sample") return { json: async prompt => { window.__prompts.push(prompt);
        // plano sintético para o mesociclo individual: 12 semanas, terça e quinta
        if (/PLANEJAMENTO INDIVIDUAL/.test(prompt)) return { nome: "Macro teste", objetivo: "Força geral", mesociclos: [1, 2, 3].map(n => ({ n, nome: "Meso " + n, foco: "Força" })),
          semanas: Array.from({ length: 12 }, (_, i) => ({ n: i + 1, objetivo: "Força", porque: "dose de teste", rirAlvo: 2, sessoes: ["ter", "qui"].map(dia => ({ dia, foco: "Força", minutos: 50, borgEsperado: 13, capacidades: { forca: 35, potencia: 5, aerobico: 5, mobilidade: 5 } })) })) };
        return {}; }, text: async prompt => { window.__prompts.push(prompt); return ""; } };
      if (n === "mcp") return { callTool: async () => ({ payload: { values: [] } }) };
      if (n === "downloads") return { save: async () => ({ ok: true }) };
      return null;
    }
  };
  try { localStorage.setItem("bm-home-ui", JSON.stringify({ areas: { tarefas: true, alunos: false, anot: false, metas: false, rev: true, agentes: false }, reg: false })); } catch (_) {}
}

module.exports = { SEED, INIT_FN, SCR, plano };
