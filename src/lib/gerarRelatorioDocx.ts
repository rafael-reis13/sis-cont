import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
} from "docx";
import { saveAs } from "file-saver";

function fmtMoeda(valor: any) {
  const n = Number(valor || 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function fmtData(dataStr: any) {
  if (!dataStr) return "-";
  const d = new Date(String(dataStr).slice(0, 10) + "T12:00:00");
  if (isNaN(d.getTime())) return String(dataStr);
  return d.toLocaleDateString("pt-BR");
}

function criarTabelaSimples(cabecalhos: string[], linhas: string[][]) {
  const borda = { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" };
  const bordasCelula = { top: borda, bottom: borda, left: borda, right: borda };

  const headerRow = new TableRow({
    tableHeader: true,
    children: cabecalhos.map(
      (h) =>
        new TableCell({
          borders: bordasCelula,
          shading: { fill: "1E293B" },
          children: [
            new Paragraph({
              children: [new TextRun({ text: h, bold: true, color: "FFFFFF", size: 18 })],
            }),
          ],
        })
    ),
  });

  const bodyRows = linhas.map(
    (cols) =>
      new TableRow({
        children: cols.map(
          (c) =>
            new TableCell({
              borders: bordasCelula,
              children: [
                new Paragraph({
                  children: [new TextRun({ text: c || "-", size: 18 })],
                }),
              ],
            })
        ),
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows],
  });
}

export async function exportarRelatorioDocx(dados: any) {
  const { contrato, competencia, conciliacao, repasses, contas, rubricas, lancamentos, divergencias } = dados;

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            text: "SIS-CONT — RELATÓRIO DE ACOMPANHAMENTO E AUDITORIA FINANCEIRA",
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [
              new TextRun({
                text: `Contrato de Gestão nº ${contrato?.numero_contrato || "-"} | Competência: ${String(
                  competencia?.mes || ""
                ).padStart(2, "0")}/${competencia?.ano || ""} (${competencia?.trimestre || ""}º Trimestre)`,
                bold: true,
                size: 20,
              }),
            ],
          }),

          new Paragraph({ text: "1. IDENTIFICAÇÃO DO CONTRATO, ORGANIZAÇÃO SOCIAL E UNIDADES", heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ children: [new TextRun({ text: "Organização Social: ", bold: true }), new TextRun(`${contrato?.os_razao_social || "-"} — CNPJ: ${contrato?.os_cnpj || "-"}`)] }),
          new Paragraph({
            children: [
              new TextRun({ text: "Escopo desta Competência: ", bold: true }),
              new TextRun(
                competencia?.unidade_especifica_nome
                  ? `${competencia.unidade_especifica_nome} (${competencia.unidade_especifica_cnpj || "CNPJ/CNES não informado"})`
                  : "Contrato Consolidado (Todas as Unidades)"
              ),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "Unidades Vinculadas ao Contrato: ", bold: true }),
              new TextRun(
                (dados.unidadesContrato || []).length > 0
                  ? dados.unidadesContrato.map((u: any) => `${u.nome_unidade}${u.cnpj_cnes ? ` (${u.cnpj_cnes})` : ""}`).join("; ")
                  : contrato?.unidade_nome || "-"
              ),
            ],
          }),
          new Paragraph({ children: [new TextRun({ text: "Portaria da Comissão: ", bold: true }), new TextRun(`${contrato?.portaria_comissao || "-"} | Gestor: ${contrato?.gestor_responsavel || "-"}`)] }),
          new Paragraph({ spacing: { after: 160 }, children: [new TextRun({ text: "Teto de Rateio Contratual: ", bold: true }), new TextRun(`${contrato?.teto_rateio_pct ?? 3}%`)] }),

          new Paragraph({ text: "2. CONCILIAÇÃO FINANCEIRA CONSOLIDADA", heading: HeadingLevel.HEADING_2 }),
          criarTabelaSimples(
            ["Indicador", "Valor"],
            [
              ["Saldo Inicial Bancário Consolidado", fmtMoeda(conciliacao?.saldo_inicial_bancario)],
              ["Total de Repasses / Entradas", fmtMoeda(conciliacao?.total_repasses)],
              ["Receitas Financeiras", fmtMoeda(conciliacao?.receitas_financeiras)],
              ["Total Executado por Rubricas", fmtMoeda(conciliacao?.total_executado_rubricas_d)],
              ["Total de Saídas no Fluxo de Caixa", fmtMoeda(conciliacao?.total_saidas_fluxo_k)],
              ["Divergência (Rubricas - Fluxo de Caixa)", fmtMoeda(conciliacao?.divergencia_d_menos_k)],
              ["Multas e Juros Detectados", fmtMoeda(conciliacao?.total_multas_juros_detectados)],
              ["Glosas / Lançamentos Glosados", fmtMoeda(conciliacao?.total_glosas_manuais)],
              ["Saldo Final Bancário Consolidado", fmtMoeda(conciliacao?.saldo_final_bancario)],
            ]
          ),

          new Paragraph({ text: "3. REPASSES E ENTRADAS DO PERÍODO", heading: HeadingLevel.HEADING_2, spacing: { before: 200 } }),
          criarTabelaSimples(
            ["Data Crédito", "Descrição", "Valor", "Responsável"],
            (repasses || []).map((r: any) => [
              fmtData(r.data_credito),
              r.descricao || "-",
              fmtMoeda(r.valor),
              r.responsavel_registro || "-",
            ])
          ),

          new Paragraph({ text: "4. RESUMO BANCÁRIO POR CONTA", heading: HeadingLevel.HEADING_2, spacing: { before: 200 } }),
          criarTabelaSimples(
            ["Finalidade", "Tipo / Conta", "Saldo Inicial", "Entradas", "Saídas", "Saldo Final", "Diferença"],
            (contas || []).map((c: any) => [
              c.finalidade,
              `${c.tipo_conta} ${c.numero_conta || ""}`.trim(),
              fmtMoeda(c.saldo_inicial),
              fmtMoeda(c.entradas),
              fmtMoeda(c.saidas),
              fmtMoeda(c.saldo_final),
              fmtMoeda(c.diferenca_bancaria),
            ])
          ),

          new Paragraph({ text: "5. EXECUÇÃO POR RUBRICA (PREVISTO x EXECUTADO)", heading: HeadingLevel.HEADING_2, spacing: { before: 200 } }),
          criarTabelaSimples(
            ["Grupo", "Rubrica", "Valor Global", "Exec. Mês", "Acumulado até o Mês", "Saldo Final"],
            (rubricas || []).map((rb: any) => [
              rb.grupo,
              rb.nome_rubrica,
              fmtMoeda(rb.valor_global_previsto),
              fmtMoeda(rb.valor_executado),
              fmtMoeda(rb.acumulado_ate_mes),
              fmtMoeda(rb.saldo_final),
            ])
          ),

          new Paragraph({ text: "6. QUADRO DE DIVERGÊNCIAS E JUSTIFICATIVAS", heading: HeadingLevel.HEADING_2, spacing: { before: 200 } }),
          criarTabelaSimples(
            ["Eixo", "Rubrica", "Fluxo de Caixa", "Diferença", "Justificativa"],
            (divergencias || []).map((dv: any) => [
              dv.eixo,
              fmtMoeda(dv.valor_planilha_d),
              fmtMoeda(dv.valor_planilha_k),
              fmtMoeda(dv.diferenca),
              dv.justificativa || "-",
            ])
          ),

          new Paragraph({ text: "7. LANÇAMENTOS DE DESPESAS E ALERTAS", heading: HeadingLevel.HEADING_2, spacing: { before: 200 } }),
          criarTabelaSimples(
            ["Data", "Documento", "Favorecido", "Valor", "Status / Alerta"],
            (lancamentos || []).map((l: any) => [
              fmtData(l.data_pagamento),
              `${l.tipo_documento || ""} ${l.numero_documento || ""}`.trim(),
              l.favorecido_padronizado || l.favorecido_informado,
              fmtMoeda(l.valor_despesa),
              `${l.status_revisao} | ${l.tipo_alerta || "OK"}`,
            ])
          ),

          new Paragraph({ text: "8. PARECER E CONCLUSÃO DA COMISSÃO", heading: HeadingLevel.HEADING_2, spacing: { before: 200 } }),
          new Paragraph({ children: [new TextRun({ text: "Parecer: ", bold: true }), new TextRun(competencia?.parecer_tipo || "Não definido")] }),
          new Paragraph({ children: [new TextRun({ text: "Retenção Recomendada: ", bold: true }), new TextRun(fmtMoeda(competencia?.valor_retencao_recomendada))] }),
          new Paragraph({ children: [new TextRun({ text: "Variações Atípicas: ", bold: true }), new TextRun(competencia?.observacoes_variacao_anormal || "-")] }),
          new Paragraph({ children: [new TextRun({ text: "Conclusão: ", bold: true }), new TextRun(competencia?.texto_conclusao || "-")] }),
          new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: "Responsável pelo Parecer: ", bold: true }), new TextRun(competencia?.responsavel_parecer || "-")] }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `SIS-CONT_Contrato_${contrato?.numero_contrato || "Relatorio"}_${competencia?.mes}_${competencia?.ano}.docx`);
}
