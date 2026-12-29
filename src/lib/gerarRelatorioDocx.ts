import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  TableLayoutType,
  AlignmentType,
  BorderStyle,
  VerticalAlign,
  Header,
  Footer,
  PageNumber,
  ShadingType,
} from "docx";
import { saveAs } from "file-saver";

const NAVY = "0F2644";
const SLATE = "334155";
const MUTED = "64748B";
const BORDER = "CBD5E1";
const SUBHEADER_BG = "E2E8F0";
const ALT_ROW_BG = "F8FAFC";
const ALERT_BG = "FEF2F2";
const ALERT_TEXT = "991B1B";
const OK_TEXT = "166534";

// 1 cm = 566.929 dxa (twips). Largura útil em A4 (21cm - 2*1.5cm) = 18.0 cm = 10205 dxa
const cmToDxa = (cm: number) => Math.round(cm * 566.929);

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

function bordasPadrao() {
  const b = { style: BorderStyle.SINGLE, size: 4, color: BORDER };
  return {
    top: b,
    bottom: b,
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    insideHorizontal: b,
    insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };
}

function tituloSecao(numero: string, titulo: string) {
  return new Paragraph({
    spacing: { before: 220, after: 90 },
    keepNext: true,
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 12, space: 3, color: NAVY },
    },
    children: [
      new TextRun({
        text: `${numero}. `,
        bold: true,
        size: 21,
        color: "1E40AF",
        font: "Calibri",
      }),
      new TextRun({
        text: titulo.toUpperCase(),
        bold: true,
        size: 21,
        color: NAVY,
        font: "Calibri",
      }),
    ],
  });
}

function celulaTexto(
  texto: string,
  opts: {
    widthDxa: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    bold?: boolean;
    color?: string;
    fill?: string;
    size?: number;
    colSpan?: number;
    margins?: { top?: number; bottom?: number; left?: number; right?: number };
  }
) {
  return new TableCell({
    columnSpan: opts.colSpan,
    verticalAlign: VerticalAlign.CENTER,
    width: { size: opts.widthDxa, type: WidthType.DXA },
    margins: {
      top: opts.margins?.top ?? 65,
      bottom: opts.margins?.bottom ?? 65,
      left: opts.margins?.left ?? 90,
      right: opts.margins?.right ?? 90,
    },
    shading: opts.fill
      ? { type: ShadingType.CLEAR, color: "auto", fill: opts.fill }
      : undefined,
    children: [
      new Paragraph({
        alignment: opts.align ?? AlignmentType.LEFT,
        spacing: { before: 0, after: 0, line: 230 },
        children: [
          new TextRun({
            text: texto || "-",
            bold: opts.bold ?? false,
            size: opts.size ?? 16,
            color: opts.color ?? SLATE,
            font: "Calibri",
          }),
        ],
      }),
    ],
  });
}

function montarTabela(
  cabecalhos: {
    label: string;
    widthCm: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
  }[],
  linhas: {
    values: string[];
    aligns?: (typeof AlignmentType)[keyof typeof AlignmentType][];
    boldCols?: boolean[];
    colors?: (string | undefined)[];
    fill?: string;
    size?: number;
  }[],
  mensagemVazia?: string
) {
  const widthsDxa = cabecalhos.map((c) => cmToDxa(c.widthCm));
  const totalDxa = widthsDxa.reduce((a, b) => a + b, 0);

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: cabecalhos.map((h, i) =>
      celulaTexto(h.label, {
        widthDxa: widthsDxa[i],
        align: h.align ?? AlignmentType.LEFT,
        bold: true,
        color: "FFFFFF",
        fill: NAVY,
        size: 16,
        margins: { top: 80, bottom: 80, left: 80, right: 80 },
      })
    ),
  });

  let bodyRows: TableRow[];

  if (!linhas || linhas.length === 0) {
    bodyRows = [
      new TableRow({
        cantSplit: true,
        children: [
          celulaTexto(
            mensagemVazia || "Nenhum registro encontrado para esta competência.",
            {
              widthDxa: totalDxa,
              colSpan: cabecalhos.length,
              align: AlignmentType.CENTER,
              color: MUTED,
              fill: ALT_ROW_BG,
              size: 16,
              margins: { top: 90, bottom: 90, left: 100, right: 100 },
            }
          ),
        ],
      }),
    ];
  } else {
    bodyRows = linhas.map((ln, idx) => {
      const rowFill = ln.fill ?? (idx % 2 === 1 ? ALT_ROW_BG : "FFFFFF");
      return new TableRow({
        cantSplit: true,
        children: ln.values.map((val, i) =>
          celulaTexto(val, {
            widthDxa: widthsDxa[i],
            align: ln.aligns?.[i] ?? cabecalhos[i]?.align ?? AlignmentType.LEFT,
            bold: ln.boldCols?.[i] ?? false,
            color: ln.colors?.[i] ?? SLATE,
            fill: rowFill,
            size: ln.size ?? 15,
            margins: { top: 55, bottom: 55, left: 75, right: 75 },
          })
        ),
      });
    });
  }

  return new Table({
    width: { size: totalDxa, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: widthsDxa,
    borders: bordasPadrao(),
    rows: [headerRow, ...bodyRows],
  });
}

export async function exportarRelatorioDocx(dados: any) {
  const {
    contrato,
    competencia,
    conciliacao,
    repasses,
    contas,
    rubricas,
    lancamentos,
    divergencias,
    unidadesContrato,
  } = dados || {};

  const mesFmt = String(competencia?.mes || "").padStart(2, "0");
  const anoFmt = competencia?.ano || "";
  const trimFmt = competencia?.trimestre ? ` (${competencia.trimestre}º Trimestre)` : "";

  // Banner superior
  const banner = new Table({
    width: { size: cmToDxa(18.0), type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [cmToDxa(18.0)],
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: cmToDxa(18.0), type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: NAVY },
            margins: { top: 180, bottom: 180, left: 220, right: 220 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 40 },
                children: [
                  new TextRun({
                    text: "SIS-CONT  •  RELATÓRIO DE ACOMPANHAMENTO E AUDITORIA FINANCEIRA",
                    bold: true,
                    size: 25,
                    color: "FFFFFF",
                    font: "Calibri",
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: `Contrato de Gestão nº ${contrato?.numero_contrato || "-"} - ${
                      contrato?.unidade_nome || contrato?.os_razao_social || ""
                    }   |   Competência: ${mesFmt}/${anoFmt}${trimFmt}`,
                    size: 18,
                    color: "CBD5E1",
                    font: "Calibri",
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // Seção 1: Identificação em grade limpa
  const tIdent = new Table({
    width: { size: cmToDxa(18.0), type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [cmToDxa(11.4), cmToDxa(6.6)],
    borders: bordasPadrao(),
    rows: [
      [
        `Organização Social: ${contrato?.os_razao_social || "-"}`,
        `CNPJ da OS: ${contrato?.os_cnpj || "-"}`,
      ],
      [
        `Escopo: ${
          competencia?.unidade_especifica_nome
            ? `${competencia.unidade_especifica_nome} (${
                competencia.unidade_especifica_cnpj || "s/ CNPJ"
              })`
            : "Contrato Consolidado"
        }`,
        `Portaria: ${contrato?.portaria_comissao || "-"}`,
      ],
      [
        `Unidades: ${
          Array.isArray(unidadesContrato) && unidadesContrato.length > 0
            ? unidadesContrato
                .map((u: any) => `${u.nome_unidade}${u.cnpj_cnes ? ` (${u.cnpj_cnes})` : ""}`)
                .join("; ")
            : contrato?.unidade_nome || "-"
        }`,
        `Gestor: ${contrato?.gestor_responsavel || "-"} | Rateio: ${
          contrato?.teto_rateio_pct ?? 3
        }%`,
      ],
    ].map((par, idx) =>
      new TableRow({
        cantSplit: true,
        children: par.map((txt, i) =>
          celulaTexto(txt, {
            widthDxa: cmToDxa(i === 0 ? 11.4 : 6.6),
            fill: idx % 2 === 0 ? ALT_ROW_BG : "FFFFFF",
            size: 16,
            margins: { top: 65, bottom: 65, left: 95, right: 95 },
          })
        ),
      })
    ),
  });

  // Seção 2: Conciliação
  const divValor = Number(conciliacao?.divergencia_d_menos_k || 0);
  const multasValor = Number(conciliacao?.total_multas_juros_detectados || 0);
  const glosasValor = Number(conciliacao?.total_glosas_manuais || 0);

  const concLinhas = [
    ["Saldo Inicial Bancário Consolidado", fmtMoeda(conciliacao?.saldo_inicial_bancario)],
    ["Total de Repasses / Entradas", fmtMoeda(conciliacao?.total_repasses)],
    ["Receitas Financeiras", fmtMoeda(conciliacao?.receitas_financeiras)],
    ["Total Executado por Rubricas", fmtMoeda(conciliacao?.total_executado_rubricas_d)],
    ["Total de Saídas no Fluxo de Caixa", fmtMoeda(conciliacao?.total_saidas_fluxo_k)],
    ["Divergência (Rubricas - Fluxo de Caixa)", fmtMoeda(divValor)],
    ["Multas e Juros Detectados", fmtMoeda(multasValor)],
    ["Glosas / Lançamentos Glosados", fmtMoeda(glosasValor)],
    ["Saldo Final Bancário Consolidado", fmtMoeda(conciliacao?.saldo_final_bancario)],
  ].map(([label, val], i) => {
    const isDiv = i === 5 && Math.abs(divValor) > 0.01;
    const isSaldoFinal = i === 8;
    const isAlerta = (i === 6 && multasValor > 0) || (i === 7 && glosasValor > 0);
    return {
      values: [label, val],
      aligns: [AlignmentType.LEFT, AlignmentType.RIGHT],
      boldCols: [isDiv || isSaldoFinal || isAlerta, isDiv || isSaldoFinal || isAlerta],
      colors: [
        isDiv || isAlerta ? ALERT_TEXT : NAVY,
        isDiv || isAlerta ? ALERT_TEXT : isSaldoFinal ? NAVY : SLATE,
      ],
      fill: isDiv || isAlerta ? ALERT_BG : isSaldoFinal ? SUBHEADER_BG : undefined,
      size: 16,
    };
  });

  // Seção 3: Repasses
  const repLinhas = (repasses || []).map((r: any) => ({
    values: [
      fmtData(r.data_credito),
      r.descricao || "-",
      fmtMoeda(r.valor),
      r.responsavel_registro || "-",
    ],
    aligns: [
      AlignmentType.CENTER,
      AlignmentType.LEFT,
      AlignmentType.RIGHT,
      AlignmentType.LEFT,
    ],
    boldCols: [false, false, true, false],
    size: 15,
  }));

  // Seção 4: Contas Bancárias
  const contasLinhas = (contas || []).map((c: any) => ({
    values: [
      c.finalidade || "-",
      `${c.tipo_conta || ""} ${c.numero_conta || ""}`.trim(),
      fmtMoeda(c.saldo_inicial),
      fmtMoeda(c.entradas),
      fmtMoeda(c.saidas),
      fmtMoeda(c.saldo_final),
      fmtMoeda(c.diferenca_bancaria),
    ],
    aligns: [
      AlignmentType.LEFT,
      AlignmentType.LEFT,
      AlignmentType.RIGHT,
      AlignmentType.RIGHT,
      AlignmentType.RIGHT,
      AlignmentType.RIGHT,
      AlignmentType.RIGHT,
    ],
    boldCols: [false, false, false, false, false, true, false],
    size: 14,
  }));

  // Seção 5: Rubricas com subtotais por grupo e Total Geral
  const gruposMap = new Map<string, any[]>();
  for (const rb of rubricas || []) {
    const g = rb.grupo || "OUTROS";
    if (!gruposMap.has(g)) gruposMap.set(g, []);
    gruposMap.get(g)!.push(rb);
  }

  const rubLinhas: {
    values: string[];
    aligns: (typeof AlignmentType)[keyof typeof AlignmentType][];
    boldCols: boolean[];
    colors: (string | undefined)[];
    fill?: string;
    size?: number;
  }[] = [];

  let totalGlobal = 0;
  let totalExecMes = 0;
  let totalAcum = 0;
  let totalSaldo = 0;

  for (const [grupo, items] of gruposMap.entries()) {
    let subG = 0;
    let subE = 0;
    let subA = 0;
    let subS = 0;

    for (const rb of items) {
      const vg = Number(rb.valor_global_previsto || 0);
      const em = Number(rb.valor_executado || 0);
      const ac = Number(rb.acumulado_ate_mes || 0);
      const sf = Number(rb.saldo_final || 0);
      const prevMes = Number(rb.custo_mensal_previsto || 0);
      const excedeu = (prevMes > 0 && em > prevMes) || sf < 0;

      subG += vg;
      subE += em;
      subA += ac;
      subS += sf;

      const grupoCurto = grupo
        .replace("B_MATERIAIS_MEDICAMENTOS", "B_MAT./MED.")
        .replace("RATEIO_CONTRATADA", "RATEIO");

      rubLinhas.push({
        values: [
          grupoCurto,
          rb.nome_rubrica || "-",
          fmtMoeda(vg),
          fmtMoeda(em),
          fmtMoeda(ac),
          fmtMoeda(sf),
        ],
        aligns: [
          AlignmentType.LEFT,
          AlignmentType.LEFT,
          AlignmentType.RIGHT,
          AlignmentType.RIGHT,
          AlignmentType.RIGHT,
          AlignmentType.RIGHT,
        ],
        boldCols: [false, excedeu, false, excedeu, false, sf < 0],
        colors: [
          SLATE,
          excedeu ? ALERT_TEXT : SLATE,
          SLATE,
          excedeu ? ALERT_TEXT : SLATE,
          SLATE,
          sf < 0 ? ALERT_TEXT : OK_TEXT,
        ],
        fill: excedeu ? ALERT_BG : undefined,
        size: 14,
      });
    }

    totalGlobal += subG;
    totalExecMes += subE;
    totalAcum += subA;
    totalSaldo += subS;

    rubLinhas.push({
      values: [
        "SUBTOTAL",
        grupo,
        fmtMoeda(subG),
        fmtMoeda(subE),
        fmtMoeda(subA),
        fmtMoeda(subS),
      ],
      aligns: [
        AlignmentType.LEFT,
        AlignmentType.LEFT,
        AlignmentType.RIGHT,
        AlignmentType.RIGHT,
        AlignmentType.RIGHT,
        AlignmentType.RIGHT,
      ],
      boldCols: [true, true, true, true, true, true],
      colors: [NAVY, NAVY, NAVY, NAVY, NAVY, subS < 0 ? ALERT_TEXT : NAVY],
      fill: SUBHEADER_BG,
      size: 14,
    });
  }

  if ((rubricas || []).length > 0) {
    rubLinhas.push({
      values: [
        "TOTAL GERAL",
        "Todas as Rubricas",
        fmtMoeda(totalGlobal),
        fmtMoeda(totalExecMes),
        fmtMoeda(totalAcum),
        fmtMoeda(totalSaldo),
      ],
      aligns: [
        AlignmentType.LEFT,
        AlignmentType.LEFT,
        AlignmentType.RIGHT,
        AlignmentType.RIGHT,
        AlignmentType.RIGHT,
        AlignmentType.RIGHT,
      ],
      boldCols: [true, true, true, true, true, true],
      colors: ["FFFFFF", "FFFFFF", "FFFFFF", "FFFFFF", "FFFFFF", "FFFFFF"],
      fill: NAVY,
      size: 15,
    });
  }

  // Seção 6: Divergências
  const divLinhas = (divergencias || []).map((dv: any) => ({
    values: [
      dv.eixo || "-",
      fmtMoeda(dv.valor_planilha_d),
      fmtMoeda(dv.valor_planilha_k),
      fmtMoeda(dv.diferenca),
      dv.justificativa || "-",
    ],
    aligns: [
      AlignmentType.LEFT,
      AlignmentType.RIGHT,
      AlignmentType.RIGHT,
      AlignmentType.RIGHT,
      AlignmentType.LEFT,
    ],
    boldCols: [true, false, false, true, false],
    size: 14,
  }));

  // Seção 7: Lançamentos
  const lancLinhas = (lancamentos || []).map((l: any) => {
    const isGlosa =
      l.status_revisao === "glosado" || Number(l.valor_multa_juros || 0) > 0;
    return {
      values: [
        fmtData(l.data_pagamento),
        `${l.tipo_documento || ""} ${l.numero_documento || ""}`.trim() || "-",
        l.favorecido_padronizado || l.favorecido_informado || "-",
        fmtMoeda(l.valor_despesa),
        `${l.status_revisao || "conferido"} | ${l.tipo_alerta || "OK"}`,
      ],
      aligns: [
        AlignmentType.CENTER,
        AlignmentType.LEFT,
        AlignmentType.LEFT,
        AlignmentType.RIGHT,
        AlignmentType.CENTER,
      ],
      boldCols: [false, false, false, true, true],
      colors: [
        SLATE,
        SLATE,
        SLATE,
        isGlosa ? ALERT_TEXT : SLATE,
        isGlosa ? ALERT_TEXT : OK_TEXT,
      ],
      fill: isGlosa ? ALERT_BG : undefined,
      size: 14,
    };
  });

  // Seção 8: Parecer
  const tParecer = new Table({
    width: { size: cmToDxa(18.0), type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [cmToDxa(10.0), cmToDxa(8.0)],
    borders: bordasPadrao(),
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          celulaTexto(`Parecer: ${competencia?.parecer_tipo || "Não definido"}`, {
            widthDxa: cmToDxa(10.0),
            bold: true,
            color: NAVY,
            fill: ALT_ROW_BG,
          }),
          celulaTexto(
            `Retenção Recomendada: ${fmtMoeda(competencia?.valor_retencao_recomendada)}`,
            {
              widthDxa: cmToDxa(8.0),
              align: AlignmentType.RIGHT,
              bold: true,
              color: NAVY,
              fill: ALT_ROW_BG,
            }
          ),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          celulaTexto(
            `Variações Atípicas: ${competencia?.observacoes_variacao_anormal || "-"}`,
            { widthDxa: cmToDxa(10.0), fill: "FFFFFF" }
          ),
          celulaTexto(
            `Responsável: ${competencia?.responsavel_parecer || "-"}`,
            { widthDxa: cmToDxa(8.0), fill: "FFFFFF" }
          ),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          celulaTexto(`Conclusão: ${competencia?.texto_conclusao || "-"}`, {
            widthDxa: cmToDxa(18.0),
            colSpan: 2,
            fill: ALT_ROW_BG,
            margins: { top: 85, bottom: 85, left: 95, right: 95 },
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: cmToDxa(21.0), height: cmToDxa(29.7) },
            margin: {
              top: cmToDxa(1.4),
              bottom: cmToDxa(1.4),
              left: cmToDxa(1.5),
              right: cmToDxa(1.5),
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `SIS-CONT  |  Contrato ${contrato?.numero_contrato || "-"}  |  Competência ${mesFmt}/${anoFmt}`,
                    size: 15,
                    color: MUTED,
                    font: "Calibri",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: "Auditoria e Prestação de Contas — Página ",
                    size: 15,
                    color: MUTED,
                    font: "Calibri",
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 15,
                    color: MUTED,
                    font: "Calibri",
                  }),
                  new TextRun({
                    text: " de ",
                    size: 15,
                    color: MUTED,
                    font: "Calibri",
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 15,
                    color: MUTED,
                    font: "Calibri",
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          banner,
          tituloSecao("1", "Identificação do Contrato, Organização Social e Unidades"),
          tIdent,

          tituloSecao("2", "Conciliação Financeira Consolidada"),
          montarTabela(
            [
              { label: "Indicador Financeiro", widthCm: 12.2, align: AlignmentType.LEFT },
              { label: "Valor Consolidado", widthCm: 5.8, align: AlignmentType.RIGHT },
            ],
            concLinhas
          ),

          tituloSecao("3", "Repasses e Entradas do Período"),
          montarTabela(
            [
              { label: "Data Crédito", widthCm: 2.5, align: AlignmentType.CENTER },
              { label: "Descrição", widthCm: 9.4, align: AlignmentType.LEFT },
              { label: "Valor", widthCm: 3.1, align: AlignmentType.RIGHT },
              { label: "Responsável", widthCm: 3.0, align: AlignmentType.LEFT },
            ],
            repLinhas,
            "Nenhum repasse registrado no período."
          ),

          tituloSecao("4", "Resumo Bancário por Conta"),
          montarTabela(
            [
              { label: "Finalidade", widthCm: 2.4, align: AlignmentType.LEFT },
              { label: "Tipo / Conta", widthCm: 3.6, align: AlignmentType.LEFT },
              { label: "Saldo Inicial", widthCm: 2.6, align: AlignmentType.RIGHT },
              { label: "Entradas", widthCm: 2.3, align: AlignmentType.RIGHT },
              { label: "Saídas", widthCm: 2.3, align: AlignmentType.RIGHT },
              { label: "Saldo Final", widthCm: 2.7, align: AlignmentType.RIGHT },
              { label: "Diferença", widthCm: 2.1, align: AlignmentType.RIGHT },
            ],
            contasLinhas,
            "Nenhuma conta bancária cadastrada."
          ),

          tituloSecao("5", "Execução por Rubrica (Previsto x Executado)"),
          montarTabela(
            [
              { label: "Grupo", widthCm: 2.6, align: AlignmentType.LEFT },
              { label: "Rubrica", widthCm: 5.6, align: AlignmentType.LEFT },
              { label: "Valor Global", widthCm: 2.5, align: AlignmentType.RIGHT },
              { label: "Exec. Mês", widthCm: 2.3, align: AlignmentType.RIGHT },
              { label: "Acumulado", widthCm: 2.4, align: AlignmentType.RIGHT },
              { label: "Saldo Final", widthCm: 2.6, align: AlignmentType.RIGHT },
            ],
            rubLinhas,
            "Nenhuma rubrica cadastrada."
          ),

          tituloSecao("6", "Quadro de Divergências e Justificativas"),
          montarTabela(
            [
              { label: "Eixo", widthCm: 3.2, align: AlignmentType.LEFT },
              { label: "Rubrica", widthCm: 2.8, align: AlignmentType.RIGHT },
              { label: "Fluxo de Caixa", widthCm: 2.8, align: AlignmentType.RIGHT },
              { label: "Diferença", widthCm: 2.6, align: AlignmentType.RIGHT },
              { label: "Justificativa", widthCm: 6.6, align: AlignmentType.LEFT },
            ],
            divLinhas,
            "Nenhuma divergência cadastrada manualmente para esta competência."
          ),

          tituloSecao("7", "Lançamentos de Despesas e Alertas"),
          montarTabela(
            [
              { label: "Data", widthCm: 2.3, align: AlignmentType.CENTER },
              { label: "Documento", widthCm: 2.8, align: AlignmentType.LEFT },
              { label: "Favorecido", widthCm: 6.9, align: AlignmentType.LEFT },
              { label: "Valor", widthCm: 2.6, align: AlignmentType.RIGHT },
              { label: "Status / Alerta", widthCm: 3.4, align: AlignmentType.CENTER },
            ],
            lancLinhas,
            "Nenhum lançamento de despesa no período."
          ),

          tituloSecao("8", "Parecer e Conclusão da Comissão"),
          tParecer,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(
    blob,
    `SIS-CONT_Contrato_${contrato?.numero_contrato || "Relatorio"}_${mesFmt}_${anoFmt}.docx`
  );
}

export const gerarRelatorioDocx = exportarRelatorioDocx;
export default exportarRelatorioDocx;
