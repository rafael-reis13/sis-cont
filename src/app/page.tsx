"use client";

import React, { useEffect, useState } from "react";
import { exportarRelatorioDocx } from "@/lib/gerarRelatorioDocx";

function fmtMoeda(v: any) {
  return Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function fmtData(d: any) {
  if (!d) return "-";
  const dt = new Date(String(d).slice(0, 10) + "T12:00:00");
  return isNaN(dt.getTime()) ? String(d) : dt.toLocaleDateString("pt-BR");
}

export default function SisContPage() {
  const [responsavel, setResponsavel] = useState("");
  const [contratos, setContratos] = useState<any[]>([]);
  const [filtroContratoId, setFiltroContratoId] = useState<string>("TODOS");
  const [competenciaId, setCompetenciaId] = useState<string>("");
  const [dados, setDados] = useState<any>(null);
  const [aba, setAba] = useState<"lancamentos" | "contas_repasses" | "rubricas" | "conciliacao" | "auditoria">("lancamentos");
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");

  // Novo contrato com múltiplas unidades
  const [novoContrato, setNovoContrato] = useState({
    numero_contrato: "",
    portaria_comissao: "",
    os_razao_social: "",
    os_cnpj: "",
    os_endereco: "",
    os_site: "",
    gestor_responsavel: "",
    teto_rateio_pct: "3.00",
    unidades: [{ nome_unidade: "", cnpj_cnes: "", endereco: "" }],
  });

  // Edição de contrato e competência
  const [editandoContrato, setEditandoContrato] = useState<any>(null);
  const [editandoComp, setEditandoComp] = useState<any>(null);

  const [contratoSelecionadoNovaComp, setContratoSelecionadoNovaComp] = useState("");
  const [unidadeNovaComp, setUnidadeNovaComp] = useState("CONSOLIDADO");
  const [anoComp, setAnoComp] = useState("2026");
  const [mesComp, setMesComp] = useState("4");

  // Formulários de alimentação própria
  const [repasseForm, setRepasseForm] = useState({ data_credito: "", descricao: "Repasse Contrato de Gestão", valor: "" });
  const [editRepasseId, setEditRepasseId] = useState<string | null>(null);

  const [contaForm, setContaForm] = useState({
    finalidade: "CUSTEIO",
    tipo_conta: "Conta Corrente",
    numero_conta: "",
    saldo_inicial: "",
    entradas: "",
    saidas: "",
    receitas_financeiras: "",
    saldo_final: "",
  });
  const [editContaId, setEditContaId] = useState<string | null>(null);

  const [rubricaForm, setRubricaForm] = useState({
    grupo: "A_PESSOAL",
    nome_rubrica: "",
    valor_global_previsto: "",
    custo_mensal_previsto: "",
    valor_executado: "",
  });
  const [editRubricaId, setEditRubricaId] = useState<string | null>(null);

  const [lancForm, setLancForm] = useState({
    data_pagamento: "",
    tipo_documento: "NF",
    numero_documento: "",
    favorecido_informado: "",
    fluxo_caixa_categoria: "",
    valor_despesa: "",
    meio_conciliacao: "Extrato Bancário",
    observacao_conciliacao: "",
  });
  const [editLancId, setEditLancId] = useState<string | null>(null);

  const [divForm, setDivForm] = useState({
    eixo: "PROVISAO",
    valor_planilha_d: "",
    valor_planilha_k: "",
    justificativa: "",
  });
  const [parecerForm, setParecerForm] = useState({
    parecer_tipo: "ressalvas",
    valor_retencao_recomendada: "",
    observacoes_variacao_anormal: "",
    texto_conclusao: "",
    status: "fechado",
  });

  function exigirResponsavel() {
    if (!responsavel.trim()) {
      setErro("Informe seu nome/responsável no topo da tela antes de salvar, editar ou excluir dados.");
      return false;
    }
    setErro("");
    return true;
  }

  async function carregarContratos(manterCompId?: string) {
    const res = await fetch("/api/contratos");
    const lista = await res.json();
    if (Array.isArray(lista)) {
      setContratos(lista);
      if (lista.length > 0 && !contratoSelecionadoNovaComp) {
        setContratoSelecionadoNovaComp(lista[0].id);
      }
      const alvoId = manterCompId || competenciaId;
      if (!alvoId) {
        const primeiraComp = lista.flatMap((c: any) => c.competencias || [])[0];
        if (primeiraComp) setCompetenciaId(primeiraComp.id);
      }
    }
  }

  async function carregarCompetencia(id: string) {
    if (!id) {
      setDados(null);
      return;
    }
    const res = await fetch(`/api/competencia/${id}`);
    const json = await res.json();
    if (res.ok) {
      setDados(json);
      if (json.competencia) {
        setParecerForm({
          parecer_tipo: json.competencia.parecer_tipo || "ressalvas",
          valor_retencao_recomendada: String(json.competencia.valor_retencao_recomendada || ""),
          observacoes_variacao_anormal: json.competencia.observacoes_variacao_anormal || "",
          texto_conclusao: json.competencia.texto_conclusao || "",
          status: json.competencia.status || "em_revisao",
        });
      }
    }
  }

  useEffect(() => {
    carregarContratos();
  }, []);

  useEffect(() => {
    if (competenciaId) carregarCompetencia(competenciaId);
  }, [competenciaId]);

  const competenciasFiltradas = contratos
    .filter((c: any) => filtroContratoId === "TODOS" || c.id === filtroContratoId)
    .flatMap((c: any) =>
      (c.competencias || []).map((comp: any) => ({
        ...comp,
        contrato_numero: c.numero_contrato,
        os_razao_social: c.os_razao_social,
      }))
    );

  const unidadesDoContratoNovaComp =
    contratos.find((c: any) => c.id === contratoSelecionadoNovaComp)?.unidades || [];

  function aoTrocarFiltroContrato(novoFiltro: string) {
    setFiltroContratoId(novoFiltro);
    if (novoFiltro !== "TODOS") {
      setContratoSelecionadoNovaComp(novoFiltro);
      setUnidadeNovaComp("CONSOLIDADO");
    }
    const compsDoFiltro = contratos
      .filter((c: any) => novoFiltro === "TODOS" || c.id === novoFiltro)
      .flatMap((c: any) => c.competencias || []);

    if (!compsDoFiltro.some((comp: any) => comp.id === competenciaId)) {
      const primeira = compsDoFiltro[0];
      setCompetenciaId(primeira ? primeira.id : "");
      if (!primeira) setDados(null);
    }
  }

  async function criarContrato(e: React.FormEvent) {
    e.preventDefault();
    if (!exigirResponsavel()) return;
    const unidadesValidas = novoContrato.unidades.filter((u) => u.nome_unidade.trim() !== "");
    if (unidadesValidas.length === 0) {
      return setErro("Adicione pelo menos uma unidade vinculada ao contrato.");
    }
    setMsg("");
    const res = await fetch("/api/contratos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo: "contrato", ...novoContrato, unidades: unidadesValidas }),
    });
    const data = await res.json();
    if (!res.ok) return setErro(data.error || "Erro ao criar contrato");
    setMsg(`Contrato cadastrado com ${unidadesValidas.length} unidade(s).`);
    setNovoContrato({
      numero_contrato: "",
      portaria_comissao: "",
      os_razao_social: "",
      os_cnpj: "",
      os_endereco: "",
      os_site: "",
      gestor_responsavel: "",
      teto_rateio_pct: "3.00",
      unidades: [{ nome_unidade: "", cnpj_cnes: "", endereco: "" }],
    });
    await carregarContratos(competenciaId);
    if (data?.id) {
      setContratoSelecionadoNovaComp(data.id);
      setFiltroContratoId(data.id);
      setUnidadeNovaComp("CONSOLIDADO");
    }
  }

  async function salvarEdicaoContrato(e: React.FormEvent) {
    e.preventDefault();
    if (!exigirResponsavel() || !editandoContrato) return;
    const unidadesValidas = (editandoContrato.unidades || []).filter(
      (u: any) => u.nome_unidade && String(u.nome_unidade).trim() !== ""
    );
    if (unidadesValidas.length === 0) {
      return setErro("O contrato precisa ter pelo menos uma unidade.");
    }
    setMsg("");
    const res = await fetch(`/api/contratos/${editandoContrato.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        alvo: "contrato",
        responsavel: responsavel.trim(),
        ...editandoContrato,
        unidades: unidadesValidas,
      }),
    });
    const data = await res.json();
    if (!res.ok) return setErro(data.error || "Erro ao editar contrato");
    setMsg("Contrato e unidades atualizados com sucesso.");
    setEditandoContrato(null);
    await carregarContratos(competenciaId);
    if (competenciaId) await carregarCompetencia(competenciaId);
  }

  async function excluirContrato(id: string, numero: string) {
    if (!exigirResponsavel()) return;
    if (!confirm(`Deseja realmente excluir o Contrato ${numero} e todas as unidades/competências vinculadas?`)) return;
    setMsg("");
    const res = await fetch(`/api/contratos/${id}?alvo=contrato`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) return setErro(data.error || "Erro ao excluir contrato");
    setMsg("Contrato excluído.");
    if (filtroContratoId === id) setFiltroContratoId("TODOS");
    if (dados?.contrato?.id === id) {
      setCompetenciaId("");
      setDados(null);
    }
    await carregarContratos("");
  }

  async function criarCompetencia(e: React.FormEvent) {
    e.preventDefault();
    if (!exigirResponsavel()) return;
    if (!contratoSelecionadoNovaComp) return setErro("Selecione um contrato.");
    setMsg("");
    const res = await fetch("/api/contratos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
     body: JSON.stringify({
        tipo: "competencia",
        contrato_id: contratoSelecionadoNovaComp,
        unidade_id: unidadeNovaComp,
        ano: Number(anoComp),
        mes: Number(mesComp),
        responsavel: responsavel.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) return setErro(data.error || "Erro ao criar competência");
    setMsg("Competência criada com sucesso.");
    await carregarContratos(data?.id);
    if (data?.id) setCompetenciaId(data.id);
  }

  async function salvarEdicaoCompetencia(e: React.FormEvent) {
    e.preventDefault();
    if (!exigirResponsavel() || !editandoComp) return;
    setMsg("");
    const res = await fetch(`/api/contratos/${editandoComp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alvo: "competencia", responsavel: responsavel.trim(), ...editandoComp }),
    });
    const data = await res.json();
    if (!res.ok) return setErro(data.error || "Erro ao editar competência");
    setMsg("Competência atualizada.");
    setEditandoComp(null);
    await carregarContratos(competenciaId);
    await carregarCompetencia(competenciaId);
  }

  async function excluirCompetencia(id: string) {
    if (!exigirResponsavel()) return;
    if (!confirm("Deseja realmente excluir esta competência e todos os lançamentos dela?")) return;
    setMsg("");
    const res = await fetch(`/api/contratos/${id}?alvo=competencia`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) return setErro(data.error || "Erro ao excluir competência");
    setMsg("Competência excluída.");
    if (competenciaId === id) {
      setCompetenciaId("");
      setDados(null);
    }
    await carregarContratos("");
  }

  async function acaoCompetencia(payload: any, sucessoMsg = "Registro salvo.") {
    if (!exigirResponsavel()) return;
    setMsg("");
    const res = await fetch(`/api/competencia/${competenciaId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, responsavel: responsavel.trim() }),
    });
    const data = await res.json();
    if (!res.ok) return setErro(data.error || "Erro ao salvar");
    setMsg(sucessoMsg);
    await carregarCompetencia(competenciaId);
  }

  const alertasAtivos = (dados?.lancamentos || []).filter(
    (l: any) => l.tipo_alerta && l.tipo_alerta !== "OK"
  );

  const possivelDuplicidadeAntesSalvar =
    !editLancId &&
    lancForm.favorecido_informado &&
    lancForm.valor_despesa &&
    (dados?.lancamentos || []).some(
      (l: any) =>
        String(l.favorecido_padronizado || l.favorecido_informado).toUpperCase().trim() ===
          lancForm.favorecido_informado.toUpperCase().trim() &&
        Number(l.valor_despesa) === Number(lancForm.valor_despesa) &&
        ((lancForm.numero_documento && l.numero_documento === lancForm.numero_documento) ||
          (lancForm.data_pagamento && String(l.data_pagamento).slice(0, 10) === lancForm.data_pagamento))
    );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* CABEÇALHO E IDENTIFICAÇÃO DO OPERADOR */}
        <header className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">SIS-CONT</h1>
            <p className="text-sm text-slate-600">
              Auditoria e Prestação de Contas de Contratos de Gestão — Alimentação Própria, Conciliação e Trilha de Auditoria
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Responsável pelo lançamento/alteração *
              </label>
              <input
                type="text"
                placeholder="Ex.: Maria Silva (Auditora)"
                value={responsavel}
                onChange={(e) => setResponsavel(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm w-64 bg-amber-50/40"
              />
            </div>
            {dados && (
              <button
                onClick={() => exportarRelatorioDocx(dados)}
                className="bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold px-4 py-2.5 rounded-lg self-end"
              >
                Baixar Relatório (.docx)
              </button>
            )}
          </div>
        </header>

        {erro && (
          <div className="bg-red-50 border border-red-300 text-red-800 px-4 py-3 rounded-lg text-sm flex justify-between items-center">
            <span>{erro}</span>
            <button onClick={() => setErro("")} className="text-xs underline ml-4">Fechar</button>
          </div>
        )}
        {msg && (
          <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-4 py-3 rounded-lg text-sm flex justify-between items-center">
            <span>{msg}</span>
            <button onClick={() => setMsg("")} className="text-xs underline ml-4">Fechar</button>
          </div>
        )}

        {/* FILTRO POR CONTRATO, SELETOR DE COMPETÊNCIA E CADASTRO DE CONTRATO */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <h2 className="font-semibold text-sm text-slate-800">Filtrar e Selecionar Competência</h2>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                1. Filtrar por Contrato de Gestão
              </label>
              <select
                value={filtroContratoId}
                onChange={(e) => aoTrocarFiltroContrato(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-slate-50"
              >
                <option value="TODOS">Todos os Contratos ({contratos.length})</option>
                {contratos.map((c: any) => (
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
              <div className="flex gap-1.5">
                <select
                  value={competenciaId}
                  onChange={(e) => setCompetenciaId(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">Selecione uma competência...</option>
                  {competenciasFiltradas.map((comp: any) => (
                    <option key={comp.id} value={comp.id}>
                      {String(comp.mes).padStart(2, "0")}/{comp.ano} — {comp.unidade_nome || "Consolidado"} ({comp.contrato_numero})
                    </option>
                  ))}
                </select>
                {dados?.competencia && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setEditandoComp({
                          ...dados.competencia,
                          unidade_id: dados.competencia.unidade_id || "CONSOLIDADO",
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-xs font-medium"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => excluirCompetencia(dados.competencia.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
                    >
                      Excluir
                    </button>
                  </>
                )}
              </div>
            </div>

            <form onSubmit={criarCompetencia} className="pt-2 border-t border-slate-100 space-y-2">
              <p className="text-xs font-semibold text-slate-600">Nova Competência Mensal</p>
              <select
                value={contratoSelecionadoNovaComp}
                onChange={(e) => {
                  setContratoSelecionadoNovaComp(e.target.value);
                  setUnidadeNovaComp("CONSOLIDADO");
                }}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              >
                {contratos.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.numero_contrato} — {c.os_razao_social}
                  </option>
                ))}
              </select>

              <select
                value={unidadeNovaComp}
                onChange={(e) => setUnidadeNovaComp(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-slate-50"
              >
                <option value="CONSOLIDADO">Escopo: Contrato Consolidado (Todas as Unidades)</option>
                {unidadesDoContratoNovaComp.map((u: any) => (
                  <option key={u.id} value={u.id}>
                    Unidade: {u.nome_unidade}
                  </option>
                ))}
              </select>

              <div className="flex gap-2">
                <select value={mesComp} onChange={(e) => setMesComp(e.target.value)} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm flex-1">
                  {[1,2,3,4,5,6,7,8,9,10,11,12].map((m) => (
                    <option key={m} value={m}>Mês {String(m).padStart(2, "0")}</option>
                  ))}
                </select>
                <input
                  type="number"
                  value={anoComp}
                  onChange={(e) => setAnoComp(e.target.value)}
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm w-24"
                />
                <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg">
                  + Criar
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
            <form onSubmit={criarContrato} className="space-y-3">
              <h2 className="font-semibold text-sm text-slate-800">Cadastrar Novo Contrato de Gestão</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input placeholder="Nº do Contrato *" required value={novoContrato.numero_contrato} onChange={(e) => setNovoContrato({ ...novoContrato, numero_contrato: e.target.value })} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                <input placeholder="Portaria da Comissão" value={novoContrato.portaria_comissao} onChange={(e) => setNovoContrato({ ...novoContrato, portaria_comissao: e.target.value })} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                <input placeholder="Teto Rateio (%)" value={novoContrato.teto_rateio_pct} onChange={(e) => setNovoContrato({ ...novoContrato, teto_rateio_pct: e.target.value })} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                <input placeholder="Razão Social da OS *" required value={novoContrato.os_razao_social} onChange={(e) => setNovoContrato({ ...novoContrato, os_razao_social: e.target.value })} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm sm:col-span-2" />
                <input placeholder="CNPJ da OS *" required value={novoContrato.os_cnpj} onChange={(e) => setNovoContrato({ ...novoContrato, os_cnpj: e.target.value })} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                <input placeholder="Gestor Responsável" value={novoContrato.gestor_responsavel} onChange={(e) => setNovoContrato({ ...novoContrato, gestor_responsavel: e.target.value })} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm sm:col-span-3" />
              </div>

              {/* LISTA DINÂMICA DE UNIDADES DO CONTRATO */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Unidades Geridas pelo Contrato ({novoContrato.unidades.length}) *
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setNovoContrato({
                        ...novoContrato,
                        unidades: [...novoContrato.unidades, { nome_unidade: "", cnpj_cnes: "", endereco: "" }],
                      })
                    }
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold px-2.5 py-1 rounded"
                  >
                    + Adicionar Unidade
                  </button>
                </div>

                {novoContrato.unidades.map((u, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      required
                      placeholder={`Nome da Unidade ${idx + 1} * (ex.: UPA Bacaxá)`}
                      value={u.nome_unidade}
                      onChange={(e) => {
                        const copia = [...novoContrato.unidades];
                        copia[idx].nome_unidade = e.target.value;
                        setNovoContrato({ ...novoContrato, unidades: copia });
                      }}
                      className="sm:col-span-5 border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <input
                      placeholder="CNPJ / CNES"
                      value={u.cnpj_cnes}
                      onChange={(e) => {
                        const copia = [...novoContrato.unidades];
                        copia[idx].cnpj_cnes = e.target.value;
                        setNovoContrato({ ...novoContrato, unidades: copia });
                      }}
                      className="sm:col-span-3 border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <input
                      placeholder="Endereço / Bairro"
                      value={u.endereco}
                      onChange={(e) => {
                        const copia = [...novoContrato.unidades];
                        copia[idx].endereco = e.target.value;
                        setNovoContrato({ ...novoContrato, unidades: copia });
                      }}
                      className="sm:col-span-3 border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <div className="sm:col-span-1 text-right">
                      {novoContrato.unidades.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setNovoContrato({
                              ...novoContrato,
                              unidades: novoContrato.unidades.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-xs text-red-600 hover:underline font-medium"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <button type="submit" className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-4 py-2 rounded-lg">
                Salvar Contrato
              </button>
            </form>

            {contratos.length > 0 && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-600 mb-2">Contratos Cadastrados (Editar / Excluir)</p>
                <div className="flex flex-wrap gap-2">
                  {contratos.map((c: any) => (
                    <div key={c.id} className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs">
                      <span className="font-medium">{c.numero_contrato}</span>
                      <span className="text-slate-500">({(c.unidades || []).length} unid.)</span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditandoContrato({
                            ...c,
                            unidades:
                              (c.unidades || []).length > 0
                                ? c.unidades.map((u: any) => ({ ...u }))
                                : [{ nome_unidade: c.unidade_nome || "", cnpj_cnes: c.unidade_cnpj || "", endereco: c.unidade_endereco || "" }],
                          })
                        }
                        className="text-blue-700 hover:underline font-medium ml-1"
                      >
                        Editar
                      </button>
                      <button type="button" onClick={() => excluirContrato(c.id, c.numero_contrato)} className="text-red-700 hover:underline font-medium">
                        Excluir
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* CAIXA DE EDIÇÃO DE CONTRATO COM MÚLTIPLAS UNIDADES */}
        {editandoContrato && (
          <form onSubmit={salvarEdicaoContrato} className="bg-blue-50/60 border border-blue-200 rounded-xl p-4 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm text-blue-950">Editando Contrato {editandoContrato.numero_contrato}</h3>
              <button type="button" onClick={() => setEditandoContrato(null)} className="text-xs text-slate-600 underline">Cancelar</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input required value={editandoContrato.numero_contrato || ""} onChange={(e) => setEditandoContrato({ ...editandoContrato, numero_contrato: e.target.value })} placeholder="Nº do Contrato *" className="border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-sm" />
              <input value={editandoContrato.portaria_comissao || ""} onChange={(e) => setEditandoContrato({ ...editandoContrato, portaria_comissao: e.target.value })} placeholder="Portaria" className="border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-sm" />
              <input value={editandoContrato.teto_rateio_pct ?? 3} onChange={(e) => setEditandoContrato({ ...editandoContrato, teto_rateio_pct: e.target.value })} placeholder="Teto Rateio (%)" className="border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-sm" />
              <input required value={editandoContrato.os_razao_social || ""} onChange={(e) => setEditandoContrato({ ...editandoContrato, os_razao_social: e.target.value })} placeholder="Razão Social da OS *" className="border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-sm sm:col-span-2" />
              <input required value={editandoContrato.os_cnpj || ""} onChange={(e) => setEditandoContrato({ ...editandoContrato, os_cnpj: e.target.value })} placeholder="CNPJ da OS *" className="border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-sm" />
              <input value={editandoContrato.gestor_responsavel || ""} onChange={(e) => setEditandoContrato({ ...editandoContrato, gestor_responsavel: e.target.value })} placeholder="Gestor Responsável" className="border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-sm sm:col-span-3" />
            </div>

            <div className="bg-white border border-blue-200 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Unidades do Contrato ({(editandoContrato.unidades || []).length})</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditandoContrato({
                      ...editandoContrato,
                      unidades: [...(editandoContrato.unidades || []), { nome_unidade: "", cnpj_cnes: "", endereco: "" }],
                    })
                  }
                  className="text-xs bg-blue-600 text-white font-semibold px-2.5 py-1 rounded"
                >
                  + Adicionar Unidade
                </button>
              </div>
              {(editandoContrato.unidades || []).map((u: any, idx: number) => (
                <div key={u.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    required
                    placeholder="Nome da Unidade *"
                    value={u.nome_unidade || ""}
                    onChange={(e) => {
                      const copia = [...editandoContrato.unidades];
                      copia[idx] = { ...copia[idx], nome_unidade: e.target.value };
                      setEditandoContrato({ ...editandoContrato, unidades: copia });
                    }}
                    className="sm:col-span-5 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                  <input
                    placeholder="CNPJ / CNES"
                    value={u.cnpj_cnes || ""}
                    onChange={(e) => {
                      const copia = [...editandoContrato.unidades];
                      copia[idx] = { ...copia[idx], cnpj_cnes: e.target.value };
                      setEditandoContrato({ ...editandoContrato, unidades: copia });
                    }}
                    className="sm:col-span-3 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                  <input
                    placeholder="Endereço / Bairro"
                    value={u.endereco || ""}
                    onChange={(e) => {
                      const copia = [...editandoContrato.unidades];
                      copia[idx] = { ...copia[idx], endereco: e.target.value };
                      setEditandoContrato({ ...editandoContrato, unidades: copia });
                    }}
                    className="sm:col-span-3 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                  <div className="sm:col-span-1 text-right">
                    {(editandoContrato.unidades || []).length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditandoContrato({
                            ...editandoContrato,
                            unidades: editandoContrato.unidades.filter((_: any, i: number) => i !== idx),
                          })
                        }
                        className="text-xs text-red-600 hover:underline font-medium"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <button type="submit" className="bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg">Salvar Alterações do Contrato</button>
          </form>
        )}

        {/* CAIXA DE EDIÇÃO DE COMPETÊNCIA */}
        {editandoComp && (
          <form onSubmit={salvarEdicaoCompetencia} className="bg-blue-50/60 border border-blue-200 rounded-xl p-4 flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Unidade / Escopo</label>
              <select
                value={editandoComp.unidade_id || "CONSOLIDADO"}
                onChange={(e) => setEditandoComp({ ...editandoComp, unidade_id: e.target.value })}
                className="border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-sm"
              >
                <option value="CONSOLIDADO">Contrato Consolidado (Todas as Unidades)</option>
                {(dados?.unidadesContrato || []).map((u: any) => (
                  <option key={u.id} value={u.id}>
                    {u.nome_unidade}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Mês</label>
              <select value={editandoComp.mes} onChange={(e) => setEditandoComp({ ...editandoComp, mes: Number(e.target.value) })} className="border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-sm">
                {[1,2,3,4,5,6,7,8,9,10,11,12].map((m) => <option key={m} value={m}>Mês {String(m).padStart(2, "0")}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Ano</label>
              <input type="number" value={editandoComp.ano} onChange={(e) => setEditandoComp({ ...editandoComp, ano: Number(e.target.value) })} className="border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-sm w-24" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select value={editandoComp.status || "em_revisao"} onChange={(e) => setEditandoComp({ ...editandoComp, status: e.target.value })} className="border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-sm">
                <option value="em_revisao">em_revisao</option>
                <option value="fechado">fechado</option>
              </select>
            </div>
            <button type="submit" className="bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg">Salvar Competência</button>
            <button type="button" onClick={() => setEditandoComp(null)} className="text-xs text-slate-600 underline py-2">Cancelar</button>
          </form>
        )}

        {/* PAINEL DA COMPETÊNCIA ATIVA */}
        {dados && (
          <>
            <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-700 flex flex-wrap gap-x-6 gap-y-1">
              <span><strong>Contrato:</strong> {dados.contrato?.numero_contrato} ({dados.contrato?.os_razao_social})</span>
              <span>
                <strong>Escopo da Competência:</strong>{" "}
                {dados.competencia?.unidade_especifica_nome || "Contrato Consolidado (Todas as Unidades)"}
              </span>
              <span>
                <strong>Unidades do Contrato ({(dados.unidadesContrato || []).length}):</strong>{" "}
                {(dados.unidadesContrato || []).map((u: any) => u.nome_unidade).join(" • ") || dados.contrato?.unidade_nome}
              </span>
            </div>

            <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                <p className="text-xs text-slate-500">Repasses do Mês</p>
                <p className="text-lg font-bold text-slate-900">{fmtMoeda(dados.conciliacao?.total_repasses)}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                <p className="text-xs text-slate-500">Executado (Rubricas)</p>
                <p className="text-lg font-bold text-slate-900">{fmtMoeda(dados.conciliacao?.total_executado_rubricas_d)}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                <p className="text-xs text-slate-500">Lançado (Fluxo de Caixa)</p>
                <p className="text-lg font-bold text-slate-900">{fmtMoeda(dados.conciliacao?.total_saidas_fluxo_k)}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                <p className="text-xs text-slate-500">Divergência (Rubrica - Fluxo)</p>
                <p className={`text-lg font-bold ${Number(dados.conciliacao?.divergencia_d_menos_k || 0) !== 0 ? "text-amber-700" : "text-emerald-700"}`}>
                  {fmtMoeda(dados.conciliacao?.divergencia_d_menos_k)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                <p className="text-xs text-slate-500">Alertas Ativos / Multas</p>
                <p className="text-lg font-bold text-red-700">
                  {alertasAtivos.length} alertas • {fmtMoeda(dados.conciliacao?.total_multas_juros_detectados)}
                </p>
              </div>
            </section>

            {/* NAVEGAÇÃO DAS ABAS */}
            <nav className="flex flex-wrap gap-2">
              {[
                { id: "lancamentos", label: `Lançamentos e Alertas (${dados.lancamentos?.length || 0})` },
                { id: "contas_repasses", label: `Contas e Repasses (${(dados.contas?.length || 0) + (dados.repasses?.length || 0)})` },
                { id: "rubricas", label: `Rubricas Previsto x Executado (${dados.rubricas?.length || 0})` },
                { id: "conciliacao", label: "Quadro de Divergências e Parecer" },
                { id: "auditoria", label: `Trilha de Auditoria (${dados.logs?.length || 0})` },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setAba(t.id as any)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    aba === t.id ? "bg-blue-600 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </nav>

            {/* ABA 1: LANÇAMENTOS DE DESPESAS + ALERTAS */}
            {aba === "lancamentos" && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base">
                    {editLancId ? "Editando Lançamento de Despesa" : "Novo Lançamento de Despesa (Alimentação Própria)"}
                  </h3>
                  {editLancId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditLancId(null);
                        setLancForm({ data_pagamento: "", tipo_documento: "NF", numero_documento: "", favorecido_informado: "", fluxo_caixa_categoria: "", valor_despesa: "", meio_conciliacao: "Extrato Bancário", observacao_conciliacao: "" });
                      }}
                      className="text-xs text-slate-600 underline"
                    >
                      Cancelar edição
                    </button>
                  )}
                </div>

                {possivelDuplicidadeAntesSalvar && (
                  <div className="bg-amber-50 border border-amber-300 text-amber-900 px-4 py-2.5 rounded-lg text-xs font-medium">
                    Alerta preventivo: já existe lançamento nesta competência com o mesmo favorecido e mesmo valor (e mesma data ou documento). Confira antes de salvar.
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const acao = editLancId ? "edit_lancamento" : "add_lancamento";
                    acaoCompetencia(
                      { acao, item_id: editLancId, ...lancForm },
                      editLancId ? "Lançamento atualizado." : "Lançamento registrado."
                    ).then(() => {
                      setEditLancId(null);
                      setLancForm({
                        data_pagamento: "",
                        tipo_documento: "NF",
                        numero_documento: "",
                        favorecido_informado: "",
                        fluxo_caixa_categoria: "",
                        valor_despesa: "",
                        meio_conciliacao: "Extrato Bancário",
                        observacao_conciliacao: "",
                      });
                    });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  <div>
                    <label className="block text-xs font-medium mb-1">Data Pagamento *</label>
                    <input type="date" required value={lancForm.data_pagamento} onChange={(e) => setLancForm({ ...lancForm, data_pagamento: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Tipo Documento</label>
                    <select value={lancForm.tipo_documento} onChange={(e) => setLancForm({ ...lancForm, tipo_documento: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm">
                      {["NF", "DARF", "GFD", "TARIFA", "IOF/IR", "FOLHA", "FÉRIAS", "RESCISÃO", "ACORDO", "RPA", "RATEIO", "ADIANTAMENTO", "BOLETO"].map((tp) => (
                        <option key={tp} value={tp}>{tp}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Nº Documento</label>
                    <input placeholder="Ex.: 1245" value={lancForm.numero_documento} onChange={(e) => setLancForm({ ...lancForm, numero_documento: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Valor (R$) *</label>
                    <input type="number" step="0.01" required placeholder="0.00" value={lancForm.valor_despesa} onChange={(e) => setLancForm({ ...lancForm, valor_despesa: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium mb-1">Favorecido *</label>
                    <input required placeholder="Nome / Razão Social do favorecido" value={lancForm.favorecido_informado} onChange={(e) => setLancForm({ ...lancForm, favorecido_informado: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Categoria Fluxo de Caixa</label>
                    <input placeholder="Ex.: Pessoal, Materiais, Apoio" value={lancForm.fluxo_caixa_categoria} onChange={(e) => setLancForm({ ...lancForm, fluxo_caixa_categoria: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Meio de Conciliação</label>
                    <input placeholder="Ex.: Extrato Custeio" value={lancForm.meio_conciliacao} onChange={(e) => setLancForm({ ...lancForm, meio_conciliacao: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-medium mb-1">Observação / Conciliação (ex.: multa, juros, glosa)</label>
                    <input placeholder="Observações da conferência..." value={lancForm.observacao_conciliacao} onChange={(e) => setLancForm({ ...lancForm, observacao_conciliacao: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                  </div>
                  <div className="flex items-end">
                    <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold py-2 px-4 rounded-lg">
                      {editLancId ? "Salvar Alteração" : "Adicionar Lançamento"}
                    </button>
                  </div>
                </form>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-left">
                        <th className="p-2 border">Data</th>
                        <th className="p-2 border">Doc</th>
                        <th className="p-2 border">Favorecido (Padronizado)</th>
                        <th className="p-2 border">Valor</th>
                        <th className="p-2 border">Multa/Juros</th>
                        <th className="p-2 border">Alerta</th>
                        <th className="p-2 border">Status</th>
                        <th className="p-2 border">Responsável</th>
                        <th className="p-2 border">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(dados.lancamentos || []).map((l: any) => (
                        <tr key={l.id} className={l.status_revisao === "glosado" ? "bg-red-50/60" : ""}>
                          <td className="p-2 border">{fmtData(l.data_pagamento)}</td>
                          <td className="p-2 border">{l.tipo_documento} {l.numero_documento}</td>
                          <td className="p-2 border">{l.favorecido_padronizado || l.favorecido_informado}</td>
                          <td className="p-2 border font-medium">{fmtMoeda(l.valor_despesa)}</td>
                          <td className="p-2 border">{fmtMoeda(l.valor_multa_juros)}</td>
                          <td className="p-2 border">
                            <span className={`px-2 py-0.5 rounded font-semibold ${l.tipo_alerta && l.tipo_alerta !== "OK" ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-800"}`}>
                              {l.tipo_alerta || "OK"}
                            </span>
                          </td>
                          <td className="p-2 border">{l.status_revisao}</td>
                          <td className="p-2 border">{l.responsavel_registro || "-"}</td>
                          <td className="p-2 border space-x-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditLancId(l.id);
                                setLancForm({
                                  data_pagamento: String(l.data_pagamento || "").slice(0, 10),
                                  tipo_documento: l.tipo_documento || "NF",
                                  numero_documento: l.numero_documento || "",
                                  favorecido_informado: l.favorecido_informado || "",
                                  fluxo_caixa_categoria: l.fluxo_caixa_categoria || "",
                                  valor_despesa: String(l.valor_despesa ?? ""),
                                  meio_conciliacao: l.meio_conciliacao || "",
                                  observacao_conciliacao: l.observacao_conciliacao || "",
                                });
                              }}
                              className="px-2 py-1 rounded bg-slate-700 text-white"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => acaoCompetencia({ acao: "status_lancamento", lancamento_id: l.id, status_revisao: l.status_revisao === "glosado" ? "conferido" : "glosado", motivo_glosa: "Marcado na conferência" }, "Status atualizado.")}
                              className="px-2 py-1 rounded bg-amber-600 text-white"
                            >
                              {l.status_revisao === "glosado" ? "Desglosar" : "Glosar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => acaoCompetencia({ acao: "excluir_item", tabela: "lancamentos_despesas", item_id: l.id }, "Lançamento removido.")}
                              className="px-2 py-1 rounded bg-red-600 text-white"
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
            )}

            {/* ABA 2: CONTAS BANCÁRIAS E REPASSES */}
            {aba === "contas_repasses" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-base">{editRepasseId ? "Editando Repasse" : "Repasses / Entradas"}</h3>
                    {editRepasseId && (
                      <button type="button" onClick={() => { setEditRepasseId(null); setRepasseForm({ data_credito: "", descricao: "Repasse Contrato de Gestão", valor: "" }); }} className="text-xs underline text-slate-600">Cancelar</button>
                    )}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      acaoCompetencia(
                        { acao: editRepasseId ? "edit_repasse" : "add_repasse", item_id: editRepasseId, ...repasseForm },
                        editRepasseId ? "Repasse atualizado." : "Repasse salvo."
                      ).then(() => {
                        setEditRepasseId(null);
                        setRepasseForm({ data_credito: "", descricao: "Repasse Contrato de Gestão", valor: "" });
                      });
                    }}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                  >
                    <input type="date" required value={repasseForm.data_credito} onChange={(e) => setRepasseForm({ ...repasseForm, data_credito: e.target.value })} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                    <input placeholder="Descrição" value={repasseForm.descricao} onChange={(e) => setRepasseForm({ ...repasseForm, descricao: e.target.value })} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                    <div className="flex gap-1.5">
                      <input type="number" step="0.01" required placeholder="Valor" value={repasseForm.valor} onChange={(e) => setRepasseForm({ ...repasseForm, valor: e.target.value })} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm w-full" />
                      <button type="submit" className="bg-blue-600 text-white text-xs font-semibold px-3 rounded-lg">{editRepasseId ? "Salvar" : "+ Add"}</button>
                    </div>
                  </form>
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
                      {(dados.repasses || []).map((r: any) => (
                        <tr key={r.id}>
                          <td className="p-2 border">{fmtData(r.data_credito)}</td>
                          <td className="p-2 border">{r.descricao}</td>
                          <td className="p-2 border font-medium">{fmtMoeda(r.valor)}</td>
                          <td className="p-2 border space-x-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditRepasseId(r.id);
                                setRepasseForm({ data_credito: String(r.data_credito || "").slice(0, 10), descricao: r.descricao || "", valor: String(r.valor ?? "") });
                              }}
                              className="px-2 py-0.5 rounded bg-slate-700 text-white"
                            >
                              Editar
                            </button>
                            <button type="button" onClick={() => acaoCompetencia({ acao: "excluir_item", tabela: "repasses_entradas", item_id: r.id }, "Repasse excluído.")} className="px-2 py-0.5 rounded bg-red-600 text-white">Excluir</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-base">{editContaId ? "Editando Conta Bancária" : "Resumo Bancário por Conta"}</h3>
                    {editContaId && (
                      <button type="button" onClick={() => { setEditContaId(null); setContaForm({ finalidade: "CUSTEIO", tipo_conta: "Conta Corrente", numero_conta: "", saldo_inicial: "", entradas: "", saidas: "", receitas_financeiras: "", saldo_final: "" }); }} className="text-xs underline text-slate-600">Cancelar</button>
                    )}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      acaoCompetencia(
                        { acao: editContaId ? "edit_conta" : "add_conta", item_id: editContaId, ...contaForm },
                        editContaId ? "Conta atualizada." : "Conta adicionada."
                      ).then(() => {
                        setEditContaId(null);
                        setContaForm({ finalidade: "CUSTEIO", tipo_conta: "Conta Corrente", numero_conta: "", saldo_inicial: "", entradas: "", saidas: "", receitas_financeiras: "", saldo_final: "" });
                      });
                    }}
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                  >
                    <select value={contaForm.finalidade} onChange={(e) => setContaForm({ ...contaForm, finalidade: e.target.value })} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs">
                      {["CUSTEIO", "PROVISAO", "INVESTIMENTO", "ADIANTAMENTO"].map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                    <input placeholder="Tipo (ex.: CDB)" required value={contaForm.tipo_conta} onChange={(e) => setContaForm({ ...contaForm, tipo_conta: e.target.value })} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs" />
                    <input placeholder="Nº Conta" value={contaForm.numero_conta} onChange={(e) => setContaForm({ ...contaForm, numero_conta: e.target.value })} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs" />
                    <input type="number" step="0.01" placeholder="Saldo Inicial" value={contaForm.saldo_inicial} onChange={(e) => setContaForm({ ...contaForm, saldo_inicial: e.target.value })} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs" />
                    <input type="number" step="0.01" placeholder="Entradas" value={contaForm.entradas} onChange={(e) => setContaForm({ ...contaForm, entradas: e.target.value })} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs" />
                    <input type="number" step="0.01" placeholder="Saídas" value={contaForm.saidas} onChange={(e) => setContaForm({ ...contaForm, saidas: e.target.value })} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs" />
                    <input type="number" step="0.01" placeholder="Saldo Final" value={contaForm.saldo_final} onChange={(e) => setContaForm({ ...contaForm, saldo_final: e.target.value })} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs" />
                    <button type="submit" className="bg-blue-600 text-white text-xs font-semibold rounded-lg">{editContaId ? "Salvar" : "+ Salvar Conta"}</button>
                  </form>
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-left">
                        <th className="p-2 border">Finalidade</th>
                        <th className="p-2 border">Conta</th>
                        <th className="p-2 border">Saldo Final</th>
                        <th className="p-2 border">Dif. Bancária</th>
                        <th className="p-2 border">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(dados.contas || []).map((c: any) => (
                        <tr key={c.id}>
                          <td className="p-2 border">{c.finalidade}</td>
                          <td className="p-2 border">{c.tipo_conta} {c.numero_conta}</td>
                          <td className="p-2 border font-medium">{fmtMoeda(c.saldo_final)}</td>
                          <td className="p-2 border">{fmtMoeda(c.diferenca_bancaria)}</td>
                          <td className="p-2 border space-x-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditContaId(c.id);
                                setContaForm({
                                  finalidade: c.finalidade || "CUSTEIO",
                                  tipo_conta: c.tipo_conta || "Conta Corrente",
                                  numero_conta: c.numero_conta || "",
                                  saldo_inicial: String(c.saldo_inicial ?? ""),
                                  entradas: String(c.entradas ?? ""),
                                  saidas: String(c.saidas ?? ""),
                                  receitas_financeiras: String(c.receitas_financeiras ?? ""),
                                  saldo_final: String(c.saldo_final ?? ""),
                                });
                              }}
                              className="px-2 py-0.5 rounded bg-slate-700 text-white"
                            >
                              Editar
                            </button>
                            <button type="button" onClick={() => acaoCompetencia({ acao: "excluir_item", tabela: "resumo_bancario_contas", item_id: c.id }, "Conta excluída.")} className="px-2 py-0.5 rounded bg-red-600 text-white">Excluir</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ABA 3: RUBRICAS PREVISTO x EXECUTADO + SALDO ACUMULADO */}
            {aba === "rubricas" && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-base">
                    {editRubricaId ? "Editando Rubrica" : "Execução por Rubrica (Global, Acumulado e Saldo)"}
                  </h3>
                  {editRubricaId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditRubricaId(null);
                        setRubricaForm({
                          grupo: "A_PESSOAL",
                          nome_rubrica: "",
                          valor_global_previsto: "",
                          custo_mensal_previsto: "",
                          valor_executado: "",
                        });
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
                      { acao: editRubricaId ? "edit_rubrica" : "add_rubrica", item_id: editRubricaId, ...rubricaForm },
                      editRubricaId ? "Rubrica atualizada." : "Rubrica adicionada."
                    ).then(() => {
                      setEditRubricaId(null);
                      setRubricaForm({
                        grupo: "A_PESSOAL",
                        nome_rubrica: "",
                        valor_global_previsto: "",
                        custo_mensal_previsto: "",
                        valor_executado: "",
                      });
                    });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-6 gap-2"
                >
                  <select
                    value={rubricaForm.grupo}
                    onChange={(e) => setRubricaForm({ ...rubricaForm, grupo: e.target.value })}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                  >
                    {["A_PESSOAL", "B_MATERIAIS_MEDICAMENTOS", "C_AREA_APOIO", "RATEIO_CONTRATADA", "INVESTIMENTO"].map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Nome da Rubrica"
                    value={rubricaForm.nome_rubrica}
                    onChange={(e) => setRubricaForm({ ...rubricaForm, nome_rubrica: e.target.value })}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Valor Global (R$)"
                    value={rubricaForm.valor_global_previsto}
                    onChange={(e) => setRubricaForm({ ...rubricaForm, valor_global_previsto: e.target.value })}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Prev. Mensal (R$)"
                    value={rubricaForm.custo_mensal_previsto}
                    onChange={(e) => setRubricaForm({ ...rubricaForm, custo_mensal_previsto: e.target.value })}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Executado Mês (R$)"
                    value={rubricaForm.valor_executado}
                    onChange={(e) => setRubricaForm({ ...rubricaForm, valor_executado: e.target.value })}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                  />
                  <button type="submit" className="bg-blue-600 text-white text-xs font-semibold px-3 py-2 rounded-lg">
                    {editRubricaId ? "Salvar" : "+ Add Rubrica"}
                  </button>
                </form>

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
                      {(dados.rubricas || []).map((rb: any) => (
                        <tr key={rb.id}>
                          <td className="p-2 border">{rb.grupo}</td>
                          <td className="p-2 border font-medium">{rb.nome_rubrica}</td>
                          <td className="p-2 border">{fmtMoeda(rb.valor_global_previsto)}</td>
                          <td className="p-2 border">{fmtMoeda(rb.custo_mensal_previsto)}</td>
                          <td className="p-2 border">{fmtMoeda(rb.valor_executado)}</td>
                          <td className="p-2 border font-semibold text-blue-800">{fmtMoeda(rb.acumulado_ate_mes)}</td>
                          <td className={`p-2 border font-bold ${Number(rb.saldo_final || 0) < 0 ? "text-red-700" : "text-emerald-700"}`}>
                            {fmtMoeda(rb.saldo_final)}
                          </td>
                          <td className="p-2 border space-x-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditRubricaId(rb.id);
                                setRubricaForm({
                                  grupo: rb.grupo || "A_PESSOAL",
                                  nome_rubrica: rb.nome_rubrica || "",
                                  valor_global_previsto: String(rb.valor_global_previsto ?? ""),
                                  custo_mensal_previsto: String(rb.custo_mensal_previsto ?? ""),
                                  valor_executado: String(rb.valor_executado ?? ""),
                                });
                              }}
                              className="px-2 py-0.5 rounded bg-slate-700 text-white"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => acaoCompetencia({ acao: "excluir_item", tabela: "execucao_rubricas", item_id: rb.id }, "Rubrica removida.")}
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
            )}

            {/* ABA 4: QUADRO DE DIVERGÊNCIAS E PARECER */}
            {aba === "conciliacao" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
                  <h3 className="font-bold text-base">Quadro de Divergências (Rubrica x Fluxo de Caixa)</h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      acaoCompetencia({ acao: "salvar_divergencia", ...divForm }, "Divergência salva.").then(() =>
                        setDivForm({ eixo: "PROVISAO", valor_planilha_d: "", valor_planilha_k: "", justificativa: "" })
                      );
                    }}
                    className="space-y-2.5"
                  >
                    <div className="grid grid-cols-3 gap-2">
                      <select value={divForm.eixo} onChange={(e) => setDivForm({ ...divForm, eixo: e.target.value })} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs">
                        {["PROVISAO", "RATEIO", "IOF_IR", "TARIFA_PROVISAO", "PGTO_INDEVIDO"].map((ex) => (
                          <option key={ex} value={ex}>{ex}</option>
                        ))}
                      </select>
                      <input type="number" step="0.01" placeholder="Valor Rubrica" value={divForm.valor_planilha_d} onChange={(e) => setDivForm({ ...divForm, valor_planilha_d: e.target.value })} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs" />
                      <input type="number" step="0.01" placeholder="Valor Fluxo Caixa" value={divForm.valor_planilha_k} onChange={(e) => setDivForm({ ...divForm, valor_planilha_k: e.target.value })} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs" />
                    </div>
                    <input placeholder="Justificativa / apontamento da comissão" value={divForm.justificativa} onChange={(e) => setDivForm({ ...divForm, justificativa: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs" />
                    <button type="submit" className="bg-blue-600 text-white text-xs font-semibold px-4 py-2 rounded-lg">Salvar Eixo de Divergência</button>
                  </form>

                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-left">
                        <th className="p-2 border">Eixo</th>
                        <th className="p-2 border">Rubrica</th>
                        <th className="p-2 border">Fluxo</th>
                        <th className="p-2 border">Diferença</th>
                        <th className="p-2 border">Justificativa</th>
                        <th className="p-2 border">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(dados.divergencias || []).map((dv: any) => (
                        <tr key={dv.id}>
                          <td className="p-2 border font-medium">{dv.eixo}</td>
                          <td className="p-2 border">{fmtMoeda(dv.valor_planilha_d)}</td>
                          <td className="p-2 border">{fmtMoeda(dv.valor_planilha_k)}</td>
                          <td className="p-2 border">{fmtMoeda(dv.diferenca)}</td>
                          <td className="p-2 border">{dv.justificativa || "-"}</td>
                          <td className="p-2 border space-x-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setDivForm({ eixo: dv.eixo, valor_planilha_d: String(dv.valor_planilha_d ?? ""), valor_planilha_k: String(dv.valor_planilha_k ?? ""), justificativa: dv.justificativa || "" })}
                              className="px-2 py-0.5 rounded bg-slate-700 text-white"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => acaoCompetencia({ acao: "excluir_item", tabela: "conciliacao_divergencias", item_id: dv.id }, "Divergência excluída.")}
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

                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
                  <h3 className="font-bold text-base">Parecer e Conclusão da Competência</h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      acaoCompetencia({ acao: "salvar_parecer", ...parecerForm }, "Parecer salvo.");
                    }}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-medium mb-1">Parecer</label>
                        <select value={parecerForm.parecer_tipo} onChange={(e) => setParecerForm({ ...parecerForm, parecer_tipo: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm">
                          <option value="aprovado">Aprovado</option>
                          <option value="ressalvas">Aprovado com Ressalvas</option>
                          <option value="reprovado">Reprovado</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Retenção Recomendada (R$)</label>
                        <input type="number" step="0.01" value={parecerForm.valor_retencao_recomendada} onChange={(e) => setParecerForm({ ...parecerForm, valor_retencao_recomendada: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Observações de Variação Anormal</label>
                      <textarea rows={2} value={parecerForm.observacoes_variacao_anormal} onChange={(e) => setParecerForm({ ...parecerForm, observacoes_variacao_anormal: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Texto de Conclusão</label>
                      <textarea rows={3} value={parecerForm.texto_conclusao} onChange={(e) => setParecerForm({ ...parecerForm, texto_conclusao: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
                    </div>
                    <button type="submit" className="bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold px-4 py-2 rounded-lg">
                      Salvar Parecer da Competência
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ABA 5: TRILHA DE AUDITORIA */}
            {aba === "auditoria" && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
                <h3 className="font-bold text-base">Trilha de Auditoria (Quem, Quando e O Quê)</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-left">
                        <th className="p-2 border">Data/Hora</th>
                        <th className="p-2 border">Responsável</th>
                        <th className="p-2 border">Ação</th>
                        <th className="p-2 border">Tabela</th>
                        <th className="p-2 border">Resumo da Alteração</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(dados.logs || []).map((lg: any) => (
                        <tr key={lg.id}>
                          <td className="p-2 border whitespace-nowrap">{new Date(lg.criado_em).toLocaleString("pt-BR")}</td>
                          <td className="p-2 border font-medium">{lg.responsavel || "-"}</td>
                          <td className="p-2 border">{lg.acao}</td>
                          <td className="p-2 border">{lg.tabela_afetada}</td>
                          <td className="p-2 border max-w-xl truncate">
                            {JSON.stringify(lg.dados_novos || lg.dados_anteriores || {})}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
