"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

type UnidadeItem = {
  id?: string;
  nome_unidade: string;
  cnpj_cnes?: string;
  endereco?: string;
};

type CompetenciaResumo = {
  id: string;
  contrato_id: string;
  unidade_id: string | null;
  unidade_nome?: string | null;
  ano: number;
  mes: number;
  trimestre?: number | null;
  status?: string | null;
};

type ContratoItem = {
  id: string;
  numero_contrato: string;
  portaria_comissao?: string | null;
  os_razao_social: string;
  os_cnpj: string;
  unidade_nome?: string | null;
  gestor_responsavel?: string | null;
  teto_rateio_pct?: number | null;
  unidades?: UnidadeItem[];
  competencias?: CompetenciaResumo[];
};

type ResumoGrupoRubrica = {
  grupo: string;
  qtd: number;
  global: number;
  prevMensal: number;
  execMes: number;
  acumulado: number;
  saldoFinal: number;
};

type TotaisRubricas = Omit<ResumoGrupoRubrica, "grupo" | "qtd">;

const fmtMoeda = (v: unknown) =>
  Number(v || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

const fmtData = (v: unknown) => {
  if (!v) return "-";
  const s = String(v).slice(0, 10);
  const parts = s.split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return s;
};

const vazioUnidade = (): UnidadeItem => ({
  nome_unidade: "",
  cnpj_cnes: "",
  endereco: "",
});

const vazioContratoForm = () => ({
  numero_contrato: "",
  portaria_comissao: "",
  teto_rateio_pct: "3.00",
  os_razao_social: "",
  os_cnpj: "",
  gestor_responsavel: "",
  unidades: [vazioUnidade()],
});

const vazioLancamentoForm = () => ({
  data_pagamento: "",
  tipo_documento: "NF",
  numero_documento: "",
  valor_principal: "",
  valor_multa_juros: "0",
  valor_total_pago: "",
  favorecido_informado: "",
  fluxo_caixa_categoria: "",
  meio_conciliacao: "Extrato Bancário",
  observacao_conciliacao: "",
});

const vazioRubricaForm = () => ({
  grupo: "A_PESSOAL",
  nome_rubrica: "",
  valor_global_previsto: "",
  custo_mensal_previsto: "",
  valor_executado: "",
});

const vazioContaForm = () => ({
  finalidade: "MOVIMENTO",
  tipo_conta: "CORRENTE",
  numero_conta: "",
  saldo_inicial: "0",
  entradas: "0",
  saidas: "0",
  receitas_financeiras: "0",
  saldo_final: "0",
});

export default function SisContPage() {
  const [responsavel, setResponsavel] = useState("Rafael Reis");
  const [erroBanner, setErroBanner] = useState<string | null>(null);
  const [avisoBanner, setAvisoBanner] = useState<string | null>(null);
  const [baixandoDocx, setBaixandoDocx] = useState(false);

  const avisoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const erroTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mostrarAviso = useCallback((mensagem: string | null) => {
    if (avisoTimerRef.current) {
      clearTimeout(avisoTimerRef.current);
      avisoTimerRef.current = null;
    }
    setAvisoBanner(mensagem);
    if (mensagem) {
      avisoTimerRef.current = setTimeout(() => {
        setAvisoBanner(null);
        avisoTimerRef.current = null;
      }, 4000);
    }
  }, []);

  const mostrarErro = useCallback((mensagem: string | null) => {
    if (erroTimerRef.current) {
      clearTimeout(erroTimerRef.current);
      erroTimerRef.current = null;
    }
    setErroBanner(mensagem);
    if (mensagem) {
      erroTimerRef.current = setTimeout(() => {
        setErroBanner(null);
        erroTimerRef.current = null;
      }, 7000);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (avisoTimerRef.current) clearTimeout(avisoTimerRef.current);
      if (erroTimerRef.current) clearTimeout(erroTimerRef.current);
    };
  }, []);

  const [contratos, setContratos] = useState<ContratoItem[]>([]);
  const [filtroContratoId, setFiltroContratoId] = useState<string>("TODOS");
  const [competenciaId, setCompetenciaId] = useState<string>("");

  // Nova competência
  const [contratoNovaComp, setContratoNovaComp] = useState<string>("");
  const [unidadeNovaComp, setUnidadeNovaComp] = useState<string>("CONSOLIDADO");
  const [mesComp, setMesComp] = useState<string>("10");
  const [anoComp, setAnoComp] = useState<string>("2026");

  // Cadastro / Edição de Contrato
  const [editContratoId, setEditContratoId] = useState<string | null>(null);
  const [contratoForm, setContratoForm] = useState(vazioContratoForm());

  // Dados da competência selecionada
  const [dados, setDados] = useState<any>(null);
  const [aba, setAba] = useState<
    "lancamentos" | "contas" | "rubricas" | "divergencias" | "auditoria"
  >("lancamentos");

  // Formulários e edições das abas
  const [lancamentoForm, setLancamentoForm] = useState(vazioLancamentoForm());
  const [editLancId, setEditLancId] = useState<string | null>(null);

  const [contaForm, setContaForm] = useState(vazioContaForm());
  const [editContaId, setEditContaId] = useState<string | null>(null);

  const [repasseForm, setRepasseForm] = useState({
    data_credito: "",
    descricao: "Repasse Contrato de Gestão",
    valor: "",
  });
  const [editRepasseId, setEditRepasseId] = useState<string | null>(null);

  const [rubricaForm, setRubricaForm] = useState(vazioRubricaForm());
  const [editRubricaId, setEditRubricaId] = useState<string | null>(null);

  const [divergenciaForm, setDivergenciaForm] = useState({
    eixo: "REPASSES",
    valor_planilha_d: "0",
    valor_planilha_k: "0",
    justificativa: "",
  });

  const [parecerForm, setParecerForm] = useState({
    parecer_tipo: "RESSALVAS",
    valor_retencao_recomendada: "0",
    observacoes_variacao_anormal: "",
    texto_conclusao: "",
    status: "em_revisao",
  });

  async function carregarContratos(preferCompId?: string) {
    try {
      const res = await fetch("/api/contratos", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao carregar contratos.");
      const lista: ContratoItem[] = Array.isArray(json) ? json : [];
      setContratos(lista);

      if (!contratoNovaComp && lista.length > 0) {
        setContratoNovaComp(lista[0].id);
      }

      const todasComps = lista.flatMap((c) => c.competencias || []);
      const alvo = preferCompId || competenciaId;
      if (alvo && todasComps.some((cp) => cp.id === alvo)) {
        setCompetenciaId(alvo);
      } else if (todasComps.length > 0) {
        setCompetenciaId(todasComps[0].id);
      } else {
        setCompetenciaId("");
        setDados(null);
      }
    } catch (err: any) {
      mostrarErro(err.message || "Falha ao carregar contratos.");
    }
  }

  async function carregarCompetencia(id: string) {
    if (!id) {
      setDados(null);
      return;
    }
    try {
      const res = await fetch(`/api/competencia/${id}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao carregar competência.");
      setDados(json);
      if (json.competencia) {
        setParecerForm({
          parecer_tipo: json.competencia.parecer_tipo || "RESSALVAS",
          valor_retencao_recomendada: String(
            json.competencia.valor_retencao_recomendada ?? 0
          ),
          observacoes_variacao_anormal:
            json.competencia.observacoes_variacao_anormal || "",
          texto_conclusao: json.competencia.texto_conclusao || "",
          status: json.competencia.status || "em_revisao",
        });
      }
    } catch (err: any) {
      mostrarErro(err.message || "Falha ao carregar competência.");
    }
  }

  useEffect(() => {
    carregarContratos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (competenciaId) {
      carregarCompetencia(competenciaId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competenciaId]);

  const contratoParaNovaComp = useMemo(
    () => contratos.find((c) => c.id === contratoNovaComp) || null,
    [contratos, contratoNovaComp]
  );

  useEffect(() => {
    if (!contratoParaNovaComp) return;
    const unidades = contratoParaNovaComp.unidades || [];
    if (unidades.length === 1 && unidades[0]?.id) {
      setUnidadeNovaComp(unidades[0].id);
    } else {
      setUnidadeNovaComp("CONSOLIDADO");
    }
  }, [contratoParaNovaComp]);

  const competenciasFiltradas = useMemo(() => {
    if (filtroContratoId === "TODOS") {
      return contratos.flatMap((c) =>
        (c.competencias || []).map((cp) => ({ ...cp, contrato: c }))
      );
    }
    const ct = contratos.find((c) => c.id === filtroContratoId);
    if (!ct) return [];
    return (ct.competencias || []).map((cp) => ({ ...cp, contrato: ct }));
  }, [contratos, filtroContratoId]);

  async function salvarContrato(e: React.FormEvent) {
    e.preventDefault();
    mostrarErro(null);
    mostrarAviso(null);

    const resp = responsavel.trim();
    if (!resp) {
      mostrarErro("Informe o Responsável pelo lançamento/alteração no topo.");
      return;
    }

    const payload = {
      tipo: "contrato",
      id: editContratoId || undefined,
      numero_contrato: contratoForm.numero_contrato.trim(),
      portaria_comissao: contratoForm.portaria_comissao.trim(),
      teto_rateio_pct: Number(contratoForm.teto_rateio_pct || 3),
      os_razao_social: contratoForm.os_razao_social.trim(),
      os_cnpj: contratoForm.os_cnpj.trim(),
      gestor_responsavel: contratoForm.gestor_responsavel.trim(),
      unidades: contratoForm.unidades.filter((u) => u.nome_unidade.trim() !== ""),
      responsavel: resp,
    };

    const res = await fetch("/api/contratos", {
      method: editContratoId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      mostrarErro(json.error || "Erro ao salvar contrato.");
      return;
    }

    setEditContratoId(null);
    setContratoForm(vazioContratoForm());
    mostrarAviso("Contrato salvo com sucesso.");
    await carregarContratos(json.id || competenciaId);
  }

  async function excluirContrato(id: string) {
    mostrarErro(null);
    mostrarAviso(null);
    const res = await fetch(
      `/api/contratos?id=${encodeURIComponent(id)}&responsavel=${encodeURIComponent(
        responsavel.trim() || "Operador"
      )}`,
      { method: "DELETE" }
    );
    const json = await res.json();
    if (!res.ok) {
      mostrarErro(json.error || "Não foi possível excluir o contrato.");
      return;
    }
    mostrarAviso("Contrato excluído.");
    await carregarContratos();
  }

  async function criarCompetencia() {
    mostrarErro(null);
    mostrarAviso(null);

    const resp = responsavel.trim();
    if (!resp) {
      mostrarErro("Informe o Responsável pelo lançamento/alteração no topo.");
      return;
    }
    if (!contratoNovaComp) {
      mostrarErro("Selecione um contrato para criar a competência.");
      return;
    }

    const res = await fetch("/api/contratos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipo: "competencia",
        contrato_id: contratoNovaComp,
        unidade_id: unidadeNovaComp,
        ano: Number(anoComp),
        mes: Number(mesComp),
        responsavel: resp,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      mostrarErro(json.error || "Erro ao criar competência.");
      return;
    }
    mostrarAviso("Competência criada com clonagem de rubricas e saldos.");
    await carregarContratos(json.id);
  }

  async function excluirCompetenciaAtual() {
    if (!competenciaId) return;
    mostrarErro(null);
    mostrarAviso(null);
    const res = await fetch(
      `/api/competencia/${encodeURIComponent(
        competenciaId
      )}?responsavel=${encodeURIComponent(responsavel.trim() || "Operador")}`,
      { method: "DELETE" }
    );
    const json = await res.json();
    if (!res.ok) {
      mostrarErro(json.error || "Erro ao excluir competência.");
      return;
    }
    mostrarAviso("Competência excluída.");
    setDados(null);
    await carregarContratos();
  }

  async function acaoCompetencia(payload: Record<string, any>, msgSucesso: string) {
    if (!competenciaId) {
      mostrarErro("Selecione uma competência antes de lançar.");
      return;
    }
    const resp = responsavel.trim();
    if (!resp) {
      mostrarErro("Informe o Responsável pelo lançamento/alteração no topo.");
      return;
    }
    mostrarErro(null);
    mostrarAviso(null);

    const res = await fetch(`/api/competencia/${competenciaId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, responsavel: resp }),
    });
    const json = await res.json();
    if (!res.ok) {
      mostrarErro(json.error || "Erro na operação.");
      return;
    }
    mostrarAviso(msgSucesso);
    await carregarCompetencia(competenciaId);
  }

  async function handleBaixarDocx() {
    if (!dados) return;
    setBaixandoDocx(true);
    mostrarErro(null);
    try {
      const mod: any = await import("@/lib/gerarRelatorioDocx");
      const fn =
        mod.gerarRelatorioDocx ||
        mod.gerarRelatorioCompetenciaDocx ||
        mod.exportarRelatorioDocx ||
        mod.default;
      if (typeof fn !== "function") {
        throw new Error(
          "Função de exportação não encontrada em @/lib/gerarRelatorioDocx."
        );
      }
      await fn(dados);
      mostrarAviso("Relatório (.docx) gerado com sucesso.");
    } catch (err: any) {
      mostrarErro(err.message || "Falha ao gerar relatório .docx.");
    } finally {
      setBaixandoDocx(false);
    }
  }

  const repasses: any[] = dados?.repasses || [];
  const contas: any[] = dados?.contas || [];
  const rubricas: any[] = dados?.rubricas || [];
  const lancamentos: any[] = dados?.lancamentos || [];
  const divergencias: any[] = dados?.divergencias || [];
  const logs: any[] = dados?.logs || [];

  const totalRepasses = repasses.reduce((acc, r) => acc + Number(r.valor || 0), 0);
  const totalRubricasExec = rubricas.reduce(
    (acc, r) => acc + Number(r.valor_executado || 0),
    0
  );
  const totalLancadoFluxo = lancamentos.reduce(
    (acc, l) => acc + Number(l.valor_despesa || 0),
    0
  );
  const totalMultasGlosa = lancamentos.reduce((acc, l) => {
    const multa = Number(l.valor_multa_juros || 0);
    const glosa = Number(l.valor_glosa ?? multa);
    return acc + (l.status_revisao === "glosado" ? Math.max(glosa, multa) : multa);
  }, 0);
  const alertasCount = lancamentos.filter(
    (l) => Boolean(l.tipo_alerta) || Number(l.valor_multa_juros || 0) > 0
  ).length;
  const divergenciaRubricaFluxo = totalRubricasExec - totalLancadoFluxo;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6 space-y-5">
      {/* Cabeçalho */}
      <header className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">SIS-CONT</h1>
          <p className="text-xs text-slate-500">
            Auditoria e Prestação de Contas de Contratos de Gestão — Alimentação Própria, Conciliação e Trilha de Auditoria
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Responsável pelo lançamento/alteração *
            </label>
            <input
              value={responsavel}
              onChange={(e) => setResponsavel(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm w-52"
            />
          </div>
          <button
            type="button"
            disabled={!dados || baixandoDocx}
            onClick={handleBaixarDocx}
            className="bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2.5 rounded-lg"
          >
            {baixandoDocx ? "Gerando..." : "Baixar Relatório (.docx)"}
          </button>
        </div>
      </header>

      {/* Banners */}
      {erroBanner && (
        <div className="bg-red-50 border border-red-300 text-red-800 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-4">
          <span>{erroBanner}</span>
          <button
            type="button"
            onClick={() => mostrarErro(null)}
            className="text-xs underline font-medium"
          >
            Fechar
          </button>
        </div>
      )}
      {avisoBanner && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-4">
          <span>{avisoBanner}</span>
          <button
            type="button"
            onClick={() => mostrarAviso(null)}
            className="text-xs underline font-medium"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Grade Superior: Filtro/Competência + Cadastro de Contrato */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Coluna Esquerda */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h2 className="font-bold text-sm text-slate-800">
            Filtrar e Selecionar Competência
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              1. Filtrar por Contrato de Gestão
            </label>
            <select
              value={filtroContratoId}
              onChange={(e) => setFiltroContratoId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="TODOS">Todos os Contratos ({contratos.length})</option>
              {contratos.map((c) => (
                <option key={c.id} value={c.id}>
                  Contrato {c.numero_contrato} — {c.os_razao_social}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              2. Competência em Análise ({competenciasFiltradas.length} disponível(is))
            </label>
            <div className="flex gap-2">
              <select
                value={competenciaId}
                onChange={(e) => setCompetenciaId(e.target.value)}
                className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="">Selecione uma competência...</option>
                {competenciasFiltradas.map((cp) => (
                  <option key={cp.id} value={cp.id}>
                    {String(cp.mes).padStart(2, "0")}/{cp.ano} —{" "}
                    {cp.unidade_nome || "CONSOLIDADO"}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!competenciaId}
                onClick={excluirCompetenciaAtual}
                className="bg-red-600 disabled:opacity-40 text-white text-xs font-semibold px-3 rounded-lg"
              >
                Excluir
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <h3 className="font-bold text-sm text-slate-800">
              Nova Competência Mensal
            </h3>

            <select
              value={contratoNovaComp}
              onChange={(e) => setContratoNovaComp(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            >
              {contratos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.numero_contrato} — {c.os_razao_social}
                </option>
              ))}
            </select>

            <select
              value={unidadeNovaComp}
              onChange={(e) => setUnidadeNovaComp(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="CONSOLIDADO">
                Escopo: Contrato Consolidado (Todas as Unidades)
              </option>
              {(contratoParaNovaComp?.unidades || []).map((u, idx) => (
                <option key={u.id || idx} value={u.id || ""}>
                  Unidade: {u.nome_unidade}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-12 gap-2">
              <select
                value={mesComp}
                onChange={(e) => setMesComp(e.target.value)}
                className="col-span-6 border border-slate-300 rounded-lg px-2 py-2 text-sm"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={String(m)}>
                    Mês {String(m).padStart(2, "0")}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={anoComp}
                onChange={(e) => setAnoComp(e.target.value)}
                className="col-span-3 border border-slate-300 rounded-lg px-2 py-2 text-sm"
              />
              <button
                type="button"
                onClick={criarCompetencia}
                className="col-span-3 bg-blue-600 text-white text-xs font-semibold rounded-lg"
              >
                + Criar
              </button>
            </div>
          </div>
        </div>

        {/* Coluna Direita: Contrato */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-slate-800">
              {editContratoId
                ? "Editar Contrato de Gestão"
                : "Cadastrar Novo Contrato de Gestão"}
            </h2>
            {editContratoId && (
              <button
                type="button"
                onClick={() => {
                  setEditContratoId(null);
                  setContratoForm(vazioContratoForm());
                }}
                className="text-xs underline text-slate-600"
              >
                Cancelar edição
              </button>
            )}
          </div>

          <form onSubmit={salvarContrato} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <input
                required
                placeholder="Nº do Contrato *"
                value={contratoForm.numero_contrato}
                onChange={(e) =>
                  setContratoForm({ ...contratoForm, numero_contrato: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
              <input
                placeholder="Portaria da Comissão"
                value={contratoForm.portaria_comissao}
                onChange={(e) =>
                  setContratoForm({ ...contratoForm, portaria_comissao: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Teto Rateio (%)"
                value={contratoForm.teto_rateio_pct}
                onChange={(e) =>
                  setContratoForm({ ...contratoForm, teto_rateio_pct: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <input
                required
                placeholder="Razão Social da OS *"
                value={contratoForm.os_razao_social}
                onChange={(e) =>
                  setContratoForm({ ...contratoForm, os_razao_social: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="CNPJ da OS *"
                value={contratoForm.os_cnpj}
                onChange={(e) =>
                  setContratoForm({ ...contratoForm, os_cnpj: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <input
              placeholder="Gestor Responsável"
              value={contratoForm.gestor_responsavel}
              onChange={(e) =>
                setContratoForm({ ...contratoForm, gestor_responsavel: e.target.value })
              }
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Unidades Geridas pelo Contrato ({contratoForm.unidades.length}) *
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setContratoForm({
                      ...contratoForm,
                      unidades: [...contratoForm.unidades, vazioUnidade()],
                    })
                  }
                  className="bg-blue-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg"
                >
                  + Adicionar Unidade
                </button>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {contratoForm.unidades.map((u, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      required={idx === 0}
                      placeholder={`Nome da Unidade ${idx + 1} *`}
                      value={u.nome_unidade}
                      onChange={(e) => {
                        const next = [...contratoForm.unidades];
                        next[idx] = { ...next[idx], nome_unidade: e.target.value };
                        setContratoForm({ ...contratoForm, unidades: next });
                      }}
                      className="col-span-5 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                    />
                    <input
                      placeholder="CNPJ / CNES"
                      value={u.cnpj_cnes || ""}
                      onChange={(e) => {
                        const next = [...contratoForm.unidades];
                        next[idx] = { ...next[idx], cnpj_cnes: e.target.value };
                        setContratoForm({ ...contratoForm, unidades: next });
                      }}
                      className="col-span-3 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                    />
                    <input
                      placeholder="Endereço / Bairro"
                      value={u.endereco || ""}
                      onChange={(e) => {
                        const next = [...contratoForm.unidades];
                        next[idx] = { ...next[idx], endereco: e.target.value };
                        setContratoForm({ ...contratoForm, unidades: next });
                      }}
                      className="col-span-3 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      disabled={contratoForm.unidades.length === 1}
                      onClick={() =>
                        setContratoForm({
                          ...contratoForm,
                          unidades: contratoForm.unidades.filter((_, i) => i !== idx),
                        })
                      }
                      className="col-span-1 text-xs text-red-600 disabled:opacity-30 font-medium"
                    >
                      Remover
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-lg"
            >
              {editContratoId ? "Salvar Alterações do Contrato" : "Salvar Contrato"}
            </button>
          </form>

          {/* Contratos cadastrados */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <div className="text-xs font-semibold text-slate-600">
              Contratos Cadastrados (Editar / Excluir)
            </div>
            <div className="flex flex-wrap gap-2">
              {contratos.map((c) => (
                <div
                  key={c.id}
                  className="inline-flex items-center gap-2 bg-slate-100 border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold">
                    {c.numero_contrato} - {c.os_razao_social}
                  </span>
                  <span className="text-slate-500">
                    ({(c.unidades || []).length} unid.)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditContratoId(c.id);
                      setContratoForm({
                        numero_contrato: c.numero_contrato || "",
                        portaria_comissao: c.portaria_comissao || "",
                        teto_rateio_pct: String(c.teto_rateio_pct ?? 3),
                        os_razao_social: c.os_razao_social || "",
                        os_cnpj: c.os_cnpj || "",
                        gestor_responsavel: c.gestor_responsavel || "",
                        unidades:
                          c.unidades && c.unidades.length > 0
                            ? c.unidades.map((u) => ({
                                id: u.id,
                                nome_unidade: u.nome_unidade || "",
                                cnpj_cnes: u.cnpj_cnes || "",
                                endereco: u.endereco || "",
                              }))
                            : [vazioUnidade()],
                      });
                    }}
                    className="text-blue-700 underline font-medium"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => excluirContrato(c.id)}
                    className="text-red-600 underline font-medium"
                  >
                    Excluir
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Contexto da Competência */}
      {dados?.competencia && (
        <section className="bg-white border border-slate-200 rounded-xl px-5 py-3 shadow-sm text-xs flex flex-wrap gap-x-6 gap-y-1">
          <div>
            <span className="font-semibold">Contrato:</span>{" "}
            {dados.contrato?.numero_contrato} ({dados.contrato?.os_razao_social})
          </div>
          <div>
            <span className="font-semibold">Escopo da Competência:</span>{" "}
            {dados.competencia?.unidade_especifica_nome || "CONSOLIDADO"}
          </div>
          <div className="w-full text-slate-600">
            <span className="font-semibold">
              Unidades do Contrato ({(dados.unidadesContrato || []).length}):
            </span>{" "}
            {(dados.unidadesContrato || [])
              .map((u: any) => u.nome_unidade)
              .join(" | ") || dados.contrato?.unidade_nome}
          </div>
        </section>
      )}

      {/* Cards de Resumo */}
      <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Repasses do Mês</div>
          <div className="text-lg font-bold mt-1">{fmtMoeda(totalRepasses)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Executado (Rubricas)</div>
          <div className="text-lg font-bold mt-1">{fmtMoeda(totalRubricasExec)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Lançado (Fluxo de Caixa)</div>
          <div className="text-lg font-bold mt-1">{fmtMoeda(totalLancadoFluxo)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Divergência (Rubrica - Fluxo)</div>
          <div
            className={`text-lg font-bold mt-1 ${
              Math.abs(divergenciaRubricaFluxo) > 0.01
                ? "text-amber-700"
                : "text-emerald-700"
            }`}
          >
            {fmtMoeda(divergenciaRubricaFluxo)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Alertas Ativos / Glosas</div>
          <div className="text-sm font-bold text-red-700 mt-1">
            {alertasCount} alertas • {fmtMoeda(totalMultasGlosa)}
          </div>
        </div>
      </section>

      {/* Navegação de Abas */}
      <nav className="flex flex-wrap gap-2">
        {[
          { id: "lancamentos", label: `Lançamentos e Alertas (${lancamentos.length})` },
          { id: "contas", label: `Contas e Repasses (${contas.length + repasses.length})` },
          { id: "rubricas", label: `Rubricas Previsto x Executado (${rubricas.length})` },
          { id: "divergencias", label: "Quadro de Divergências e Parecer" },
          { id: "auditoria", label: `Trilha de Auditoria (${logs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setAba(t.id as any)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border ${
              aba === t.id
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* ABA 1: LANÇAMENTOS E ALERTAS */}
      {aba === "lancamentos" && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-base">
              {editLancId
                ? "Editando Lançamento de Despesa"
                : "Novo Lançamento de Despesa (Alimentação Própria)"}
            </h3>
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
              Juros/Multa vedados → glosa automática
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const principal = Number(lancamentoForm.valor_principal || 0);
              const multa = Number(lancamentoForm.valor_multa_juros || 0);
              const total =
                lancamentoForm.valor_total_pago !== ""
                  ? Number(lancamentoForm.valor_total_pago)
                  : principal + multa;

              acaoCompetencia(
                {
                  acao: editLancId ? "edit_lancamento" : "add_lancamento",
                  item_id: editLancId,
                  ...lancamentoForm,
                  valor_principal: principal,
                  valor_multa_juros: multa,
                  valor_total_pago: total,
                  valor_despesa: total,
                },
                multa > 0
                  ? `Lançamento salvo com glosa automática de ${fmtMoeda(multa)} (juros/multa).`
                  : "Lançamento salvo."
              ).then(() => {
                setEditLancId(null);
                setLancamentoForm(vazioLancamentoForm());
              });
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Data Pagamento *
              </label>
              <input
                type="date"
                required
                value={lancamentoForm.data_pagamento}
                onChange={(e) =>
                  setLancamentoForm({
                    ...lancamentoForm,
                    data_pagamento: e.target.value,
                  })
                }
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Tipo Documento
              </label>
              <select
                value={lancamentoForm.tipo_documento}
                onChange={(e) =>
                  setLancamentoForm({
                    ...lancamentoForm,
                    tipo_documento: e.target.value,
                  })
                }
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              >
                {["NF", "RECIBO", "FOLHA", "GUIA", "OUTROS"].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Nº Documento
              </label>
              <input
                placeholder="Ex.: 1245"
                value={lancamentoForm.numero_documento}
                onChange={(e) =>
                  setLancamentoForm({
                    ...lancamentoForm,
                    numero_documento: e.target.value,
                  })
                }
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Valor Principal (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                required
                placeholder="0.00"
                value={lancamentoForm.valor_principal}
                onChange={(e) => {
                  const p = e.target.value;
                  const m = Number(lancamentoForm.valor_multa_juros || 0);
                  const soma = (Number(p || 0) + m).toFixed(2);
                  setLancamentoForm({
                    ...lancamentoForm,
                    valor_principal: p,
                    valor_total_pago: soma,
                  });
                }}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-red-700 mb-1">
                Juros / Multa (Glosa Automática)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={lancamentoForm.valor_multa_juros}
                onChange={(e) => {
                  const m = e.target.value;
                  const p = Number(lancamentoForm.valor_principal || 0);
                  const soma = (p + Number(m || 0)).toFixed(2);
                  setLancamentoForm({
                    ...lancamentoForm,
                    valor_multa_juros: m,
                    valor_total_pago: soma,
                  });
                }}
                className="w-full border border-red-300 bg-red-50/40 rounded-lg px-2.5 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Valor Total Pago (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={lancamentoForm.valor_total_pago}
                onChange={(e) =>
                  setLancamentoForm({
                    ...lancamentoForm,
                    valor_total_pago: e.target.value,
                  })
                }
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-semibold"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Favorecido *
              </label>
              <input
                required
                placeholder="Nome / Razão Social do favorecido"
                value={lancamentoForm.favorecido_informado}
                onChange={(e) =>
                  setLancamentoForm({
                    ...lancamentoForm,
                    favorecido_informado: e.target.value,
                  })
                }
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Categoria Fluxo de Caixa
              </label>
              <input
                placeholder="Ex.: Pessoal, Materiais, Apoio"
                value={lancamentoForm.fluxo_caixa_categoria}
                onChange={(e) =>
                  setLancamentoForm({
                    ...lancamentoForm,
                    fluxo_caixa_categoria: e.target.value,
                  })
                }
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Meio de Conciliação
              </label>
              <input
                value={lancamentoForm.meio_conciliacao}
                onChange={(e) =>
                  setLancamentoForm({
                    ...lancamentoForm,
                    meio_conciliacao: e.target.value,
                  })
                }
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Observação / Conciliação
              </label>
              <input
                placeholder="Observações da conferência..."
                value={lancamentoForm.observacao_conciliacao}
                onChange={(e) =>
                  setLancamentoForm({
                    ...lancamentoForm,
                    observacao_conciliacao: e.target.value,
                  })
                }
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
            </div>

            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="w-full bg-blue-600 text-white text-xs font-semibold px-3 py-2.5 rounded-lg"
              >
                {editLancId ? "Salvar Alteração" : "Adicionar Lançamento"}
              </button>
              {editLancId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditLancId(null);
                    setLancamentoForm(vazioLancamentoForm());
                  }}
                  className="text-xs px-3 py-2.5 rounded-lg border border-slate-300"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          {Number(lancamentoForm.valor_multa_juros || 0) > 0 && (
            <div className="text-xs bg-red-50 border border-red-200 text-red-800 rounded-lg px-3 py-2">
              Atenção: <strong>{fmtMoeda(lancamentoForm.valor_multa_juros)}</strong> de
              juros/multa será lançado diretamente como <strong>GLOSADO</strong> (vedado).
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-left">
                  <th className="p-2 border">Data</th>
                  <th className="p-2 border">Doc</th>
                  <th className="p-2 border">Favorecido (Padronizado)</th>
                  <th className="p-2 border">Principal</th>
                  <th className="p-2 border">Multa/Juros (Glosa)</th>
                  <th className="p-2 border">Total Pago</th>
                  <th className="p-2 border">Alerta</th>
                  <th className="p-2 border">Status</th>
                  <th className="p-2 border">Responsável</th>
                  <th className="p-2 border">Ações</th>
                </tr>
              </thead>
              <tbody>
                {lancamentos.map((l: any) => {
                  const multa = Number(l.valor_multa_juros || 0);
                  const principal =
                    l.valor_principal !== undefined && l.valor_principal !== null
                      ? Number(l.valor_principal)
                      : Math.max(0, Number(l.valor_despesa || 0) - multa);
                  return (
                    <tr key={l.id} className={multa > 0 ? "bg-red-50/40" : ""}>
                      <td className="p-2 border">{fmtData(l.data_pagamento)}</td>
                      <td className="p-2 border">
                        {l.tipo_documento} {l.numero_documento}
                      </td>
                      <td className="p-2 border">
                        {l.favorecido_padronizado || l.favorecido_informado}
                      </td>
                      <td className="p-2 border">{fmtMoeda(principal)}</td>
                      <td className="p-2 border font-semibold text-red-700">
                        {fmtMoeda(multa)}
                      </td>
                      <td className="p-2 border font-medium">
                        {fmtMoeda(l.valor_despesa)}
                      </td>
                      <td className="p-2 border">
                        {l.tipo_alerta || (multa > 0 ? "VEDADO_JUROS_MULTA" : "OK")}
                      </td>
                      <td className="p-2 border">
                        <span
                          className={`px-2 py-0.5 rounded font-semibold ${
                            l.status_revisao === "glosado"
                              ? "bg-red-100 text-red-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {l.status_revisao || "conferido"}
                        </span>
                      </td>
                      <td className="p-2 border">{l.responsavel_registro || "-"}</td>
                      <td className="p-2 border space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditLancId(l.id);
                            setLancamentoForm({
                              data_pagamento: l.data_pagamento
                                ? String(l.data_pagamento).slice(0, 10)
                                : "",
                              tipo_documento: l.tipo_documento || "NF",
                              numero_documento: l.numero_documento || "",
                              valor_principal: String(principal),
                              valor_multa_juros: String(multa),
                              valor_total_pago: String(
                                l.valor_despesa ?? principal + multa
                              ),
                              favorecido_informado: l.favorecido_informado || "",
                              fluxo_caixa_categoria: l.fluxo_caixa_categoria || "",
                              meio_conciliacao:
                                l.meio_conciliacao || "Extrato Bancário",
                              observacao_conciliacao: l.observacao_conciliacao || "",
                            });
                          }}
                          className="px-2 py-0.5 rounded bg-slate-700 text-white"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            acaoCompetencia(
                              {
                                acao: "excluir_item",
                                tabela: "lancamentos_despesas",
                                item_id: l.id,
                              },
                              "Lançamento removido."
                            )
                          }
                          className="px-2 py-0.5 rounded bg-red-600 text-white"
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ABA 2: CONTAS E REPASSES */}
      {aba === "contas" && (
        <section className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">
                {editContaId ? "Editando Conta Bancária" : "Resumo Bancário por Conta"}
              </h3>
              {editContaId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditContaId(null);
                    setContaForm(vazioContaForm());
                  }}
                  className="text-xs underline text-slate-600"
                >
                  Cancelar
                </button>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                acaoCompetencia(
                  {
                    acao: editContaId ? "edit_conta" : "add_conta",
                    item_id: editContaId,
                    ...contaForm,
                  },
                  editContaId ? "Conta atualizada." : "Conta adicionada."
                ).then(() => {
                  setEditContaId(null);
                  setContaForm(vazioContaForm());
                });
              }}
              className="grid grid-cols-2 md:grid-cols-8 gap-2"
            >
              <input
                required
                placeholder="Finalidade"
                value={contaForm.finalidade}
                onChange={(e) =>
                  setContaForm({ ...contaForm, finalidade: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm"
              />
              <input
                required
                placeholder="Tipo"
                value={contaForm.tipo_conta}
                onChange={(e) =>
                  setContaForm({ ...contaForm, tipo_conta: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm"
              />
              <input
                placeholder="Nº Conta"
                value={contaForm.numero_conta}
                onChange={(e) =>
                  setContaForm({ ...contaForm, numero_conta: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Saldo Inicial"
                value={contaForm.saldo_inicial}
                onChange={(e) => {
                  const si = e.target.value;
                  const sf =
                    Number(si || 0) +
                    Number(contaForm.entradas || 0) -
                    Number(contaForm.saidas || 0) +
                    Number(contaForm.receitas_financeiras || 0);
                  setContaForm({
                    ...contaForm,
                    saldo_inicial: si,
                    saldo_final: sf.toFixed(2),
                  });
                }}
                className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Entradas"
                value={contaForm.entradas}
                onChange={(e) => {
                  const en = e.target.value;
                  const sf =
                    Number(contaForm.saldo_inicial || 0) +
                    Number(en || 0) -
                    Number(contaForm.saidas || 0) +
                    Number(contaForm.receitas_financeiras || 0);
                  setContaForm({
                    ...contaForm,
                    entradas: en,
                    saldo_final: sf.toFixed(2),
                  });
                }}
                className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Saídas"
                value={contaForm.saidas}
                onChange={(e) => {
                  const sa = e.target.value;
                  const sf =
                    Number(contaForm.saldo_inicial || 0) +
                    Number(contaForm.entradas || 0) -
                    Number(sa || 0) +
                    Number(contaForm.receitas_financeiras || 0);
                  setContaForm({
                    ...contaForm,
                    saidas: sa,
                    saldo_final: sf.toFixed(2),
                  });
                }}
                className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Rendimentos"
                value={contaForm.receitas_financeiras}
                onChange={(e) => {
                  const rf = e.target.value;
                  const sf =
                    Number(contaForm.saldo_inicial || 0) +
                    Number(contaForm.entradas || 0) -
                    Number(contaForm.saidas || 0) +
                    Number(rf || 0);
                  setContaForm({
                    ...contaForm,
                    receitas_financeiras: rf,
                    saldo_final: sf.toFixed(2),
                  });
                }}
                className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="bg-blue-600 text-white text-xs font-semibold rounded-lg px-2 py-1.5"
              >
                {editContaId ? "Salvar" : "+ Add Conta"}
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="p-2 border">Finalidade</th>
                    <th className="p-2 border">Tipo</th>
                    <th className="p-2 border">Conta</th>
                    <th className="p-2 border">Saldo Inicial</th>
                    <th className="p-2 border">Entradas</th>
                    <th className="p-2 border">Saídas</th>
                    <th className="p-2 border">Rendimentos</th>
                    <th className="p-2 border">Saldo Final</th>
                    <th className="p-2 border">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {contas.map((ct: any) => (
                    <tr key={ct.id}>
                      <td className="p-2 border font-medium">{ct.finalidade}</td>
                      <td className="p-2 border">{ct.tipo_conta}</td>
                      <td className="p-2 border">{ct.numero_conta || "-"}</td>
                      <td className="p-2 border">{fmtMoeda(ct.saldo_inicial)}</td>
                      <td className="p-2 border">{fmtMoeda(ct.entradas)}</td>
                      <td className="p-2 border">{fmtMoeda(ct.saidas)}</td>
                      <td className="p-2 border">
                        {fmtMoeda(ct.receitas_financeiras)}
                      </td>
                      <td className="p-2 border font-bold">
                        {fmtMoeda(ct.saldo_final)}
                      </td>
                      <td className="p-2 border space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditContaId(ct.id);
                            setContaForm({
                              finalidade: ct.finalidade || "MOVIMENTO",
                              tipo_conta: ct.tipo_conta || "CORRENTE",
                              numero_conta: ct.numero_conta || "",
                              saldo_inicial: String(ct.saldo_inicial ?? 0),
                              entradas: String(ct.entradas ?? 0),
                              saidas: String(ct.saidas ?? 0),
                              receitas_financeiras: String(
                                ct.receitas_financeiras ?? 0
                              ),
                              saldo_final: String(ct.saldo_final ?? 0),
                            });
                          }}
                          className="px-2 py-0.5 rounded bg-slate-700 text-white"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            acaoCompetencia(
                              {
                                acao: "excluir_item",
                                tabela: "resumo_bancario_contas",
                                item_id: ct.id,
                              },
                              "Conta removida."
                            )
                          }
                          className="px-2 py-0.5 rounded bg-red-600 text-white"
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-base">Repasses Recebidos no Mês</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                acaoCompetencia(
                  {
                    acao: editRepasseId ? "edit_repasse" : "add_repasse",
                    item_id: editRepasseId,
                    ...repasseForm,
                  },
                  editRepasseId ? "Repasse atualizado." : "Repasse adicionado."
                ).then(() => {
                  setEditRepasseId(null);
                  setRepasseForm({
                    data_credito: "",
                    descricao: "Repasse Contrato de Gestão",
                    valor: "",
                  });
                });
              }}
              className="grid grid-cols-1 md:grid-cols-4 gap-2"
            >
              <input
                type="date"
                required
                value={repasseForm.data_credito}
                onChange={(e) =>
                  setRepasseForm({ ...repasseForm, data_credito: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
              <input
                placeholder="Descrição"
                value={repasseForm.descricao}
                onChange={(e) =>
                  setRepasseForm({ ...repasseForm, descricao: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
              <input
                type="number"
                step="0.01"
                required
                placeholder="Valor (R$)"
                value={repasseForm.valor}
                onChange={(e) =>
                  setRepasseForm({ ...repasseForm, valor: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="bg-blue-600 text-white text-xs font-semibold rounded-lg px-3 py-2"
              >
                {editRepasseId ? "Salvar Repasse" : "+ Add Repasse"}
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="p-2 border">Data</th>
                    <th className="p-2 border">Descrição</th>
                    <th className="p-2 border">Valor</th>
                    <th className="p-2 border">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {repasses.map((r: any) => (
                    <tr key={r.id}>
                      <td className="p-2 border">{fmtData(r.data_credito)}</td>
                      <td className="p-2 border">{r.descricao}</td>
                      <td className="p-2 border font-semibold">
                        {fmtMoeda(r.valor)}
                      </td>
                      <td className="p-2 border space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditRepasseId(r.id);
                            setRepasseForm({
                              data_credito: r.data_credito
                                ? String(r.data_credito).slice(0, 10)
                                : "",
                              descricao: r.descricao || "",
                              valor: String(r.valor ?? ""),
                            });
                          }}
                          className="px-2 py-0.5 rounded bg-slate-700 text-white"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            acaoCompetencia(
                              {
                                acao: "excluir_item",
                                tabela: "repasses_entradas",
                                item_id: r.id,
                              },
                              "Repasse removido."
                            )
                          }
                          className="px-2 py-0.5 rounded bg-red-600 text-white"
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* ABA 3: RUBRICAS PREVISTO x EXECUTADO + SALDO POR GRUPO E TOTAL */}
      {aba === "rubricas" && (() => {
        const resumoPorGrupo: ResumoGrupoRubrica[] = Object.values(
          rubricas.reduce<Record<string, ResumoGrupoRubrica>>((acc, rb: any) => {
            const g = rb.grupo || "OUTROS";
            if (!acc[g]) {
              acc[g] = {
                grupo: g,
                qtd: 0,
                global: 0,
                prevMensal: 0,
                execMes: 0,
                acumulado: 0,
                saldoFinal: 0,
              };
            }
            acc[g].qtd += 1;
            acc[g].global += Number(rb.valor_global_previsto || 0);
            acc[g].prevMensal += Number(rb.custo_mensal_previsto || 0);
            acc[g].execMes += Number(rb.valor_executado || 0);
            acc[g].acumulado += Number(rb.acumulado_ate_mes || 0);
            acc[g].saldoFinal += Number(rb.saldo_final || 0);
            return acc;
          }, {})
        ).sort((a, b) => a.grupo.localeCompare(b.grupo));

        const totalGeral: TotaisRubricas = resumoPorGrupo.reduce<TotaisRubricas>(
          (acc, g) => ({
            global: acc.global + g.global,
            prevMensal: acc.prevMensal + g.prevMensal,
            execMes: acc.execMes + g.execMes,
            acumulado: acc.acumulado + g.acumulado,
            saldoFinal: acc.saldoFinal + g.saldoFinal,
          }),
          { global: 0, prevMensal: 0, execMes: 0, acumulado: 0, saldoFinal: 0 }
        );

        const totalEstourado =
          totalGeral.prevMensal > 0 && totalGeral.execMes > totalGeral.prevMensal;

        return (
          <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-5">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h3 className="font-bold text-base">
                {editRubricaId
                  ? "Editando Rubrica"
                  : "Execução por Rubrica (Global, Acumulado e Saldo)"}
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 font-medium">
                  Em vermelho: execução acima do previsto
                </span>
                {editRubricaId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditRubricaId(null);
                      setRubricaForm(vazioRubricaForm());
                    }}
                    className="text-xs underline text-slate-600"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                acaoCompetencia(
                  {
                    acao: editRubricaId ? "edit_rubrica" : "add_rubrica",
                    item_id: editRubricaId,
                    ...rubricaForm,
                  },
                  editRubricaId ? "Rubrica atualizada." : "Rubrica adicionada."
                ).then(() => {
                  setEditRubricaId(null);
                  setRubricaForm(vazioRubricaForm());
                });
              }}
              className="grid grid-cols-1 sm:grid-cols-6 gap-2"
            >
              <select
                value={rubricaForm.grupo}
                onChange={(e) =>
                  setRubricaForm({ ...rubricaForm, grupo: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              >
                {[
                  "A_PESSOAL",
                  "B_MATERIAIS_MEDICAMENTOS",
                  "C_AREA_APOIO",
                  "RATEIO_CONTRATADA",
                  "INVESTIMENTO",
                ].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Nome da Rubrica"
                value={rubricaForm.nome_rubrica}
                onChange={(e) =>
                  setRubricaForm({ ...rubricaForm, nome_rubrica: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Valor Global (R$)"
                value={rubricaForm.valor_global_previsto}
                onChange={(e) =>
                  setRubricaForm({
                    ...rubricaForm,
                    valor_global_previsto: e.target.value,
                  })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Prev. Mensal (R$)"
                value={rubricaForm.custo_mensal_previsto}
                onChange={(e) =>
                  setRubricaForm({
                    ...rubricaForm,
                    custo_mensal_previsto: e.target.value,
                  })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Executado Mês (R$)"
                value={rubricaForm.valor_executado}
                onChange={(e) =>
                  setRubricaForm({
                    ...rubricaForm,
                    valor_executado: e.target.value,
                  })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="bg-blue-600 text-white text-xs font-semibold px-3 py-2 rounded-lg"
              >
                {editRubricaId ? "Salvar" : "+ Add Rubrica"}
              </button>
            </form>

            {resumoPorGrupo.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-700">
                  Resumo Automático por Grupo
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {resumoPorGrupo.map((g) => {
                    const estourado = g.prevMensal > 0 && g.execMes > g.prevMensal;
                    return (
                      <div
                        key={g.grupo}
                        className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                          estourado || g.saldoFinal < 0
                            ? "bg-red-50 border-red-200"
                            : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            {g.grupo} ({g.qtd})
                          </span>
                          {estourado && (
                            <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                              ACIMA DO PREVISTO
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-1 pt-1">
                          <span className="text-slate-600">Valor Global:</span>
                          <span className="text-right font-medium">
                            {fmtMoeda(g.global)}
                          </span>
                          <span className="text-slate-600">Prev. Mensal:</span>
                          <span className="text-right font-medium">
                            {fmtMoeda(g.prevMensal)}
                          </span>
                          <span className="text-slate-600">Exec. Mês:</span>
                          <span
                            className={`text-right font-bold ${
                              estourado ? "text-red-700" : "text-slate-900"
                            }`}
                          >
                            {fmtMoeda(g.execMes)}
                          </span>
                          <span className="text-slate-600">Acumulado:</span>
                          <span className="text-right font-semibold text-blue-800">
                            {fmtMoeda(g.acumulado)}
                          </span>
                          <span className="text-slate-600 font-semibold">
                            Saldo do Grupo:
                          </span>
                          <span
                            className={`text-right font-bold ${
                              g.saldoFinal < 0
                                ? "text-red-700"
                                : "text-emerald-700"
                            }`}
                          >
                            {fmtMoeda(g.saldoFinal)}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  <div
                    className={`rounded-xl border-2 p-3.5 text-xs space-y-1.5 ${
                      totalEstourado || totalGeral.saldoFinal < 0
                        ? "bg-red-50 border-red-400"
                        : "bg-slate-900 text-white border-slate-900"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold uppercase tracking-wide">
                        TOTAL GERAL ({rubricas.length} rubricas)
                      </span>
                      {totalEstourado && (
                        <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                          ESTOURADO
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 pt-1">
                      <span className="opacity-80">Global Total:</span>
                      <span className="text-right font-medium">
                        {fmtMoeda(totalGeral.global)}
                      </span>
                      <span className="opacity-80">Prev. Mensal Total:</span>
                      <span className="text-right font-medium">
                        {fmtMoeda(totalGeral.prevMensal)}
                      </span>
                      <span className="opacity-80">Exec. Mês Total:</span>
                      <span
                        className={`text-right font-bold ${
                          totalEstourado ? "text-red-600" : ""
                        }`}
                      >
                        {fmtMoeda(totalGeral.execMes)}
                      </span>
                      <span className="opacity-80">Acumulado Total:</span>
                      <span className="text-right font-semibold">
                        {fmtMoeda(totalGeral.acumulado)}
                      </span>
                      <span className="font-bold">Saldo Total:</span>
                      <span
                        className={`text-right font-bold ${
                          totalGeral.saldoFinal < 0
                            ? "text-red-600"
                            : totalEstourado
                            ? "text-emerald-700"
                            : "text-emerald-300"
                        }`}
                      >
                        {fmtMoeda(totalGeral.saldoFinal)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="p-2 border">Grupo</th>
                    <th className="p-2 border">Rubrica</th>
                    <th className="p-2 border">Valor Global</th>
                    <th className="p-2 border">Prev. Mensal</th>
                    <th className="p-2 border">Exec. Mês</th>
                    <th className="p-2 border">Acumulado até o Mês</th>
                    <th className="p-2 border">Saldo Final</th>
                    <th className="p-2 border">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {rubricas.map((rb: any) => {
                    const prev = Number(rb.custo_mensal_previsto || 0);
                    const exec = Number(rb.valor_executado || 0);
                    const saldo = Number(rb.saldo_final || 0);
                    const excedeuPrevisto = prev > 0 && exec > prev;
                    return (
                      <tr
                        key={rb.id}
                        className={excedeuPrevisto ? "bg-red-50/70" : ""}
                      >
                        <td className="p-2 border">{rb.grupo}</td>
                        <td className="p-2 border font-medium">
                          {rb.nome_rubrica}
                          {excedeuPrevisto && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                              Acima do previsto
                            </span>
                          )}
                        </td>
                        <td className="p-2 border">
                          {fmtMoeda(rb.valor_global_previsto)}
                        </td>
                        <td className="p-2 border">{fmtMoeda(prev)}</td>
                        <td
                          className={`p-2 border font-semibold ${
                            excedeuPrevisto ? "text-red-700 font-bold" : ""
                          }`}
                        >
                          {fmtMoeda(exec)}
                        </td>
                        <td className="p-2 border font-semibold text-blue-800">
                          {fmtMoeda(rb.acumulado_ate_mes)}
                        </td>
                        <td
                          className={`p-2 border font-bold ${
                            saldo < 0 ? "text-red-700" : "text-emerald-700"
                          }`}
                        >
                          {fmtMoeda(saldo)}
                        </td>
                        <td className="p-2 border space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditRubricaId(rb.id);
                              setRubricaForm({
                                grupo: rb.grupo || "A_PESSOAL",
                                nome_rubrica: rb.nome_rubrica || "",
                                valor_global_previsto: String(
                                  rb.valor_global_previsto ?? ""
                                ),
                                custo_mensal_previsto: String(
                                  rb.custo_mensal_previsto ?? ""
                                ),
                                valor_executado: String(rb.valor_executado ?? ""),
                              });
                            }}
                            className="px-2 py-0.5 rounded bg-slate-700 text-white"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              acaoCompetencia(
                                {
                                  acao: "excluir_item",
                                  tabela: "execucao_rubricas",
                                  item_id: rb.id,
                                },
                                "Rubrica removida."
                              )
                            }
                            className="px-2 py-0.5 rounded bg-red-600 text-white"
                          >
                            Excluir
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                {rubricas.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-900 text-white font-bold">
                      <td className="p-2 border" colSpan={2}>
                        TOTAL GERAL DE TODAS AS RUBRICAS
                      </td>
                      <td className="p-2 border">
                        {fmtMoeda(totalGeral.global)}
                      </td>
                      <td className="p-2 border">
                        {fmtMoeda(totalGeral.prevMensal)}
                      </td>
                      <td
                        className={`p-2 border ${
                          totalEstourado ? "text-red-300" : ""
                        }`}
                      >
                        {fmtMoeda(totalGeral.execMes)}
                      </td>
                      <td className="p-2 border">
                        {fmtMoeda(totalGeral.acumulado)}
                      </td>
                      <td
                        className={`p-2 border ${
                          totalGeral.saldoFinal < 0
                            ? "text-red-300"
                            : "text-emerald-300"
                        }`}
                      >
                        {fmtMoeda(totalGeral.saldoFinal)}
                      </td>
                      <td className="p-2 border">-</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>
        );
      })()}

      {/* ABA 4: DIVERGÊNCIAS E PARECER */}
      {aba === "divergencias" && (
        <section className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-base">Quadro de Divergências</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                acaoCompetencia(
                  { acao: "salvar_divergencia", ...divergenciaForm },
                  "Divergência salva."
                );
              }}
              className="grid grid-cols-1 md:grid-cols-5 gap-2"
            >
              <select
                value={divergenciaForm.eixo}
                onChange={(e) =>
                  setDivergenciaForm({ ...divergenciaForm, eixo: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              >
                {[
                  "REPASSES",
                  "SALDO_INICIAL",
                  "DESPESAS",
                  "SALDO_FINAL",
                  "RATEIO",
                ].map((ex) => (
                  <option key={ex} value={ex}>
                    {ex}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                placeholder="Planilha D"
                value={divergenciaForm.valor_planilha_d}
                onChange={(e) =>
                  setDivergenciaForm({
                    ...divergenciaForm,
                    valor_planilha_d: e.target.value,
                  })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Planilha K"
                value={divergenciaForm.valor_planilha_k}
                onChange={(e) =>
                  setDivergenciaForm({
                    ...divergenciaForm,
                    valor_planilha_k: e.target.value,
                  })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
              <input
                placeholder="Justificativa"
                value={divergenciaForm.justificativa}
                onChange={(e) =>
                  setDivergenciaForm({
                    ...divergenciaForm,
                    justificativa: e.target.value,
                  })
                }
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="bg-blue-600 text-white text-xs font-semibold rounded-lg px-3 py-2"
              >
                Salvar Eixo
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="p-2 border">Eixo</th>
                    <th className="p-2 border">Planilha D</th>
                    <th className="p-2 border">Planilha K</th>
                    <th className="p-2 border">Justificativa</th>
                    <th className="p-2 border">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {divergencias.map((d: any) => (
                    <tr key={d.id}>
                      <td className="p-2 border font-semibold">{d.eixo}</td>
                      <td className="p-2 border">
                        {fmtMoeda(d.valor_planilha_d)}
                      </td>
                      <td className="p-2 border">
                        {fmtMoeda(d.valor_planilha_k)}
                      </td>
                      <td className="p-2 border">{d.justificativa || "-"}</td>
                      <td className="p-2 border">
                        <button
                          type="button"
                          onClick={() =>
                            acaoCompetencia(
                              {
                                acao: "excluir_item",
                                tabela: "conciliacao_divergencias",
                                item_id: d.id,
                              },
                              "Divergência removida."
                            )
                          }
                          className="px-2 py-0.5 rounded bg-red-600 text-white"
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
            <h3 className="font-bold text-base">Parecer Técnico da Competência</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                value={parecerForm.parecer_tipo}
                onChange={(e) =>
                  setParecerForm({ ...parecerForm, parecer_tipo: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="APROVADO">APROVADO</option>
                <option value="RESSALVAS">APROVADO COM RESSALVAS</option>
                <option value="GLOSA_PARCIAL">GLOSA PARCIAL</option>
                <option value="REJEITADO">REJEITADO</option>
              </select>
              <input
                type="number"
                step="0.01"
                placeholder="Retenção Recomendada (R$)"
                value={parecerForm.valor_retencao_recomendada}
                onChange={(e) =>
                  setParecerForm({
                    ...parecerForm,
                    valor_retencao_recomendada: e.target.value,
                  })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
              <select
                value={parecerForm.status}
                onChange={(e) =>
                  setParecerForm({ ...parecerForm, status: e.target.value })
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="em_revisao">Em revisão</option>
                <option value="fechado">Fechado</option>
              </select>
            </div>
            <textarea
              rows={2}
              placeholder="Observações de variação anormal..."
              value={parecerForm.observacoes_variacao_anormal}
              onChange={(e) =>
                setParecerForm({
                  ...parecerForm,
                  observacoes_variacao_anormal: e.target.value,
                })
              }
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              placeholder="Conclusão técnica..."
              value={parecerForm.texto_conclusao}
              onChange={(e) =>
                setParecerForm({ ...parecerForm, texto_conclusao: e.target.value })
              }
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() =>
                acaoCompetencia(
                  { acao: "salvar_parecer", ...parecerForm },
                  "Parecer salvo."
                )
              }
              className="bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-lg"
            >
              Salvar Parecer
            </button>
          </div>
        </section>
      )}

      {/* ABA 5: TRILHA DE AUDITORIA */}
      {aba === "auditoria" && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <h3 className="font-bold text-base">Trilha de Auditoria</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-left">
                  <th className="p-2 border">Data/Hora</th>
                  <th className="p-2 border">Tabela</th>
                  <th className="p-2 border">Ação</th>
                  <th className="p-2 border">Responsável</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((lg: any) => (
                  <tr key={lg.id}>
                    <td className="p-2 border">{lg.criado_em}</td>
                    <td className="p-2 border">{lg.tabela_afetada}</td>
                    <td className="p-2 border font-semibold">{lg.acao}</td>
                    <td className="p-2 border">{lg.responsavel || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
