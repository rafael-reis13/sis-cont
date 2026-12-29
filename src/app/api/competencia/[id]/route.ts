import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

const UUID_NULO = '00000000-0000-0000-0000-000000000000';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;

    const [competencia] = await sql`
      SELECT comp.*, u.nome_unidade AS unidade_especifica_nome, u.cnpj_cnes AS unidade_especifica_cnpj
      FROM competencias comp
      LEFT JOIN contrato_unidades u ON u.id = comp.unidade_id
      WHERE comp.id = ${id}::uuid
    `;
    if (!competencia) {
      return NextResponse.json({ error: 'Competência não encontrada' }, { status: 404 });
    }

    const unidadeIdFiltro = competencia.unidade_id || null;

    const [contrato] = await sql`
      SELECT * FROM contratos_gestao WHERE id = ${competencia.contrato_id}::uuid
    `;
    const unidadesContrato = await sql`
      SELECT * FROM contrato_unidades
      WHERE contrato_id = ${competencia.contrato_id}::uuid
      ORDER BY criado_em ASC
    `;
    const [conciliacao] = await sql`
      SELECT * FROM vw_motor_conciliacao_mensal WHERE competencia_id = ${id}::uuid
    `;
    const repasses = await sql`
      SELECT * FROM repasses_entradas
      WHERE competencia_id = ${id}::uuid
      ORDER BY data_credito ASC
    `;
    const contas = await sql`
      SELECT * FROM resumo_bancario_contas
      WHERE competencia_id = ${id}::uuid
      ORDER BY finalidade ASC
    `;

    const rubricas = await sql`
      SELECT
        er.*,
        COALESCE(
          NULLIF(er.valor_global_previsto, 0),
          (
            SELECT MAX(er2.valor_global_previsto)
            FROM execucao_rubricas er2
            JOIN competencias c2 ON c2.id = er2.competencia_id
            WHERE c2.contrato_id = ${competencia.contrato_id}::uuid
              AND COALESCE(c2.unidade_id, ${UUID_NULO}::uuid) = COALESCE(${unidadeIdFiltro}::uuid, ${UUID_NULO}::uuid)
              AND er2.grupo = er.grupo
              AND UPPER(TRIM(er2.nome_rubrica)) = UPPER(TRIM(er.nome_rubrica))
          ),
          0
        ) AS valor_global_exibido,
        COALESCE(
          (
            SELECT SUM(er2.valor_executado)
            FROM execucao_rubricas er2
            JOIN competencias c2 ON c2.id = er2.competencia_id
            WHERE c2.contrato_id = ${competencia.contrato_id}::uuid
              AND COALESCE(c2.unidade_id, ${UUID_NULO}::uuid) = COALESCE(${unidadeIdFiltro}::uuid, ${UUID_NULO}::uuid)
              AND er2.grupo = er.grupo
              AND UPPER(TRIM(er2.nome_rubrica)) = UPPER(TRIM(er.nome_rubrica))
              AND (c2.ano < ${competencia.ano} OR (c2.ano = ${competencia.ano} AND c2.mes <= ${competencia.mes}))
          ),
          er.valor_executado
        ) AS acumulado_ate_mes,
        COALESCE(
          (
            SELECT SUM(er2.valor_executado)
            FROM execucao_rubricas er2
            JOIN competencias c2 ON c2.id = er2.competencia_id
            WHERE c2.contrato_id = ${competencia.contrato_id}::uuid
              AND COALESCE(c2.unidade_id, ${UUID_NULO}::uuid) = COALESCE(${unidadeIdFiltro}::uuid, ${UUID_NULO}::uuid)
              AND er2.grupo = er.grupo
              AND UPPER(TRIM(er2.nome_rubrica)) = UPPER(TRIM(er.nome_rubrica))
              AND (c2.ano < ${competencia.ano} OR (c2.ano = ${competencia.ano} AND c2.mes < ${competencia.mes}))
          ),
          0
        ) AS acumulado_anterior
      FROM execucao_rubricas er
      WHERE er.competencia_id = ${id}::uuid
      ORDER BY er.grupo ASC, er.nome_rubrica ASC
    `;

    const rubricasComSaldo = rubricas.map((rb: any) => {
      const global = Number(rb.valor_global_exibido || 0);
      const acumulado = Number(rb.acumulado_ate_mes || 0);
      return {
        ...rb,
        valor_global_previsto: global,
        acumulado_anterior: Number(rb.acumulado_anterior || 0),
        acumulado_ate_mes: acumulado,
        saldo_final: global - acumulado,
      };
    });

    const lancamentos = await sql`
      SELECT l.*, a.tipo_alerta
      FROM lancamentos_despesas l
      LEFT JOIN vw_alertas_inconsistencias a ON a.lancamento_id = l.id
      WHERE l.competencia_id = ${id}::uuid
      ORDER BY l.data_pagamento ASC, l.criado_em ASC
    `;
    const divergencias = await sql`
      SELECT * FROM conciliacao_divergencias WHERE competencia_id = ${id}::uuid
    `;
    const logs = await sql`
      SELECT * FROM audit_logs WHERE competencia_id = ${id}::uuid ORDER BY criado_em DESC LIMIT 150
    `;

    return NextResponse.json({
      contrato,
      unidadesContrato,
      competencia,
      conciliacao,
      repasses,
      contas,
      rubricas: rubricasComSaldo,
      lancamentos,
      divergencias,
      logs,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const resp = body.responsavel || 'Operador não identificado';

    // --- REPASSES ---
    if (body.acao === 'add_repasse') {
      await sql`
        INSERT INTO repasses_entradas (competencia_id, data_credito, descricao, valor, responsavel_registro)
        VALUES (${id}::uuid, ${body.data_credito}, ${body.descricao || 'Repasse Contrato de Gestão'}, ${Number(body.valor || 0)}, ${resp})
      `;
      return NextResponse.json({ ok: true });
    }

    if (body.acao === 'edit_repasse') {
      await sql`
        UPDATE repasses_entradas
        SET data_credito = ${body.data_credito},
            descricao = ${body.descricao || 'Repasse Contrato de Gestão'},
            valor = ${Number(body.valor || 0)},
            responsavel_registro = ${resp}
        WHERE id = ${body.item_id}::uuid AND competencia_id = ${id}::uuid
      `;
      return NextResponse.json({ ok: true });
    }

    // --- CONTAS BANCÁRIAS ---
    if (body.acao === 'add_conta') {
      await sql`
        INSERT INTO resumo_bancario_contas (
          competencia_id, finalidade, tipo_conta, numero_conta,
          saldo_inicial, entradas, saidas, receitas_financeiras, saldo_final, responsavel_registro
        ) VALUES (
          ${id}::uuid, ${body.finalidade}, ${body.tipo_conta}, ${body.numero_conta || ''},
          ${Number(body.saldo_inicial || 0)}, ${Number(body.entradas || 0)}, ${Number(body.saidas || 0)},
          ${Number(body.receitas_financeiras || 0)}, ${Number(body.saldo_final || 0)}, ${resp}
        )
      `;
      return NextResponse.json({ ok: true });
    }

    if (body.acao === 'edit_conta') {
      await sql`
        UPDATE resumo_bancario_contas
        SET finalidade = ${body.finalidade},
            tipo_conta = ${body.tipo_conta},
            numero_conta = ${body.numero_conta || ''},
            saldo_inicial = ${Number(body.saldo_inicial || 0)},
            entradas = ${Number(body.entradas || 0)},
            saidas = ${Number(body.saidas || 0)},
            receitas_financeiras = ${Number(body.receitas_financeiras || 0)},
            saldo_final = ${Number(body.saldo_final || 0)},
            responsavel_registro = ${resp}
        WHERE id = ${body.item_id}::uuid AND competencia_id = ${id}::uuid
      `;
      return NextResponse.json({ ok: true });
    }

    // --- RUBRICAS ---
    if (body.acao === 'add_rubrica') {
      await sql`
        INSERT INTO execucao_rubricas (
          competencia_id, grupo, nome_rubrica, valor_global_previsto,
          custo_mensal_previsto, valor_executado, responsavel_registro
        ) VALUES (
          ${id}::uuid, ${body.grupo}, ${body.nome_rubrica},
          ${Number(body.valor_global_previsto || 0)},
          ${Number(body.custo_mensal_previsto || 0)}, ${Number(body.valor_executado || 0)}, ${resp}
        )
      `;
      return NextResponse.json({ ok: true });
    }

    if (body.acao === 'edit_rubrica') {
      await sql`
        UPDATE execucao_rubricas
        SET grupo = ${body.grupo},
            nome_rubrica = ${body.nome_rubrica},
            valor_global_previsto = ${Number(body.valor_global_previsto || 0)},
            custo_mensal_previsto = ${Number(body.custo_mensal_previsto || 0)},
            valor_executado = ${Number(body.valor_executado || 0)},
            responsavel_registro = ${resp}
        WHERE id = ${body.item_id}::uuid AND competencia_id = ${id}::uuid
      `;
      return NextResponse.json({ ok: true });
    }

    // --- LANÇAMENTOS ---
    if (body.acao === 'add_lancamento') {
      const principal = Number(body.valor_principal ?? body.valor_despesa ?? 0);
      const multaJuros = Number(body.valor_multa_juros ?? 0);
      const totalPago =
        body.valor_total_pago !== undefined && body.valor_total_pago !== ''
          ? Number(body.valor_total_pago)
          : principal + multaJuros;

      const temVedacao = multaJuros > 0;
      const valorGlosa = multaJuros;
      const statusRevisao = temVedacao ? 'glosado' : 'conferido';
      const motivoGlosa = temVedacao
        ? body.motivo_glosa || 'Glosa automática: pagamento de juros/multa vedado no contrato de gestão.'
        : null;

      await sql`
        INSERT INTO lancamentos_despesas (
          competencia_id, rubrica_id, data_pagamento, tipo_documento, numero_documento,
          favorecido_informado, fluxo_caixa_categoria,
          valor_principal, valor_multa_juros, valor_despesa, valor_glosa,
          meio_conciliacao, observacao_conciliacao, status_revisao, motivo_glosa, responsavel_registro
        ) VALUES (
          ${id}::uuid,
          ${body.rubrica_id ? body.rubrica_id : null}::uuid,
          ${body.data_pagamento},
          ${body.tipo_documento || ''},
          ${body.numero_documento || ''},
          ${body.favorecido_informado},
          ${body.fluxo_caixa_categoria || ''},
          ${principal},
          ${multaJuros},
          ${totalPago},
          ${valorGlosa},
          ${body.meio_conciliacao || ''},
          ${body.observacao_conciliacao || ''},
          ${statusRevisao},
          ${motivoGlosa},
          ${resp}
        )
      `;
      return NextResponse.json({ ok: true });
    }

    if (body.acao === 'edit_lancamento') {
      const principal = Number(body.valor_principal ?? body.valor_despesa ?? 0);
      const multaJuros = Number(body.valor_multa_juros ?? 0);
      const totalPago =
        body.valor_total_pago !== undefined && body.valor_total_pago !== ''
          ? Number(body.valor_total_pago)
          : principal + multaJuros;

      const temVedacao = multaJuros > 0;
      const valorGlosa = multaJuros;
      const statusRevisao = temVedacao ? 'glosado' : (body.status_revisao || 'conferido');
      const motivoGlosa = temVedacao
        ? body.motivo_glosa || 'Glosa automática: pagamento de juros/multa vedado no contrato de gestão.'
        : (body.motivo_glosa ?? null);

      await sql`
        UPDATE lancamentos_despesas
        SET data_pagamento = ${body.data_pagamento},
            tipo_documento = ${body.tipo_documento || ''},
            numero_documento = ${body.numero_documento || ''},
            favorecido_informado = ${body.favorecido_informado},
            fluxo_caixa_categoria = ${body.fluxo_caixa_categoria || ''},
            valor_principal = ${principal},
            valor_multa_juros = ${multaJuros},
            valor_despesa = ${totalPago},
            valor_glosa = ${valorGlosa},
            meio_conciliacao = ${body.meio_conciliacao || ''},
            observacao_conciliacao = ${body.observacao_conciliacao || ''},
            status_revisao = ${statusRevisao},
            motivo_glosa = ${motivoGlosa},
            responsavel_registro = ${resp}
        WHERE id = ${body.item_id}::uuid AND competencia_id = ${id}::uuid
      `;
      return NextResponse.json({ ok: true });
    }

    if (body.acao === 'status_lancamento') {
      await sql`
        UPDATE lancamentos_despesas
        SET status_revisao = ${body.status_revisao},
            motivo_glosa = ${body.motivo_glosa || null},
            responsavel_registro = ${resp}
        WHERE id = ${body.lancamento_id}::uuid AND competencia_id = ${id}::uuid
      `;
      return NextResponse.json({ ok: true });
    }

    // --- DIVERGÊNCIAS ---
    if (body.acao === 'salvar_divergencia') {
      await sql`
        INSERT INTO conciliacao_divergencias (
          competencia_id, eixo, valor_planilha_d, valor_planilha_k, justificativa, responsavel_registro
        ) VALUES (
          ${id}::uuid, ${body.eixo}, ${Number(body.valor_planilha_d || 0)}, ${Number(body.valor_planilha_k || 0)},
          ${body.justificativa || ''}, ${resp}
        )
        ON CONFLICT (competencia_id, eixo) DO UPDATE SET
          valor_planilha_d = EXCLUDED.valor_planilha_d,
          valor_planilha_k = EXCLUDED.valor_planilha_k,
          justificativa = EXCLUDED.justificativa,
          responsavel_registro = EXCLUDED.responsavel_registro
      `;
      return NextResponse.json({ ok: true });
    }

    // --- EXCLUSÃO DE QUALQUER ITEM DA COMPETÊNCIA ---
    if (body.acao === 'excluir_item') {
      if (body.tabela === 'lancamentos_despesas') {
        await sql`UPDATE lancamentos_despesas SET responsavel_registro = ${resp} WHERE id = ${body.item_id}::uuid`;
        await sql`DELETE FROM lancamentos_despesas WHERE id = ${body.item_id}::uuid AND competencia_id = ${id}::uuid`;
      } else if (body.tabela === 'execucao_rubricas') {
        await sql`UPDATE execucao_rubricas SET responsavel_registro = ${resp} WHERE id = ${body.item_id}::uuid`;
        await sql`DELETE FROM execucao_rubricas WHERE id = ${body.item_id}::uuid AND competencia_id = ${id}::uuid`;
      } else if (body.tabela === 'resumo_bancario_contas') {
        await sql`UPDATE resumo_bancario_contas SET responsavel_registro = ${resp} WHERE id = ${body.item_id}::uuid`;
        await sql`DELETE FROM resumo_bancario_contas WHERE id = ${body.item_id}::uuid AND competencia_id = ${id}::uuid`;
      } else if (body.tabela === 'repasses_entradas') {
        await sql`DELETE FROM repasses_entradas WHERE id = ${body.item_id}::uuid AND competencia_id = ${id}::uuid`;
      } else if (body.tabela === 'conciliacao_divergencias') {
        await sql`DELETE FROM conciliacao_divergencias WHERE id = ${body.item_id}::uuid AND competencia_id = ${id}::uuid`;
      }
      return NextResponse.json({ ok: true });
    }

    // --- PARECER ---
    if (body.acao === 'salvar_parecer') {
      await sql`
        UPDATE competencias
        SET parecer_tipo = ${body.parecer_tipo},
            valor_retencao_recomendada = ${Number(body.valor_retencao_recomendada || 0)},
            observacoes_variacao_anormal = ${body.observacoes_variacao_anormal || ''},
            texto_conclusao = ${body.texto_conclusao || ''},
            responsavel_parecer = ${resp},
            status = ${body.status || 'fechado'}
        WHERE id = ${id}::uuid
      `;
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Ação inválida' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const resp = searchParams.get('responsavel') || 'Operador não identificado';

    // Garante que a competência existe antes de remover os filhos
    const [existente] = await sql`
      SELECT id FROM competencias WHERE id = ${id}::uuid
    `;
    if (!existente) {
      return NextResponse.json({ error: 'Competência não encontrada' }, { status: 404 });
    }

    // Regista o responsável nos itens antes da exclusão (caso exista trigger de auditoria)
    await sql`UPDATE lancamentos_despesas SET responsavel_registro = ${resp} WHERE competencia_id = ${id}::uuid`;
    await sql`UPDATE execucao_rubricas SET responsavel_registro = ${resp} WHERE competencia_id = ${id}::uuid`;
    await sql`UPDATE resumo_bancario_contas SET responsavel_registro = ${resp} WHERE competencia_id = ${id}::uuid`;

    // Remove registos filhos para evitar violação de chave estrangeira
    await sql`DELETE FROM lancamentos_despesas WHERE competencia_id = ${id}::uuid`;
    await sql`DELETE FROM execucao_rubricas WHERE competencia_id = ${id}::uuid`;
    await sql`DELETE FROM resumo_bancario_contas WHERE competencia_id = ${id}::uuid`;
    await sql`DELETE FROM repasses_entradas WHERE competencia_id = ${id}::uuid`;
    await sql`DELETE FROM conciliacao_divergencias WHERE competencia_id = ${id}::uuid`;
    await sql`DELETE FROM audit_logs WHERE competencia_id = ${id}::uuid`;

    const removida = await sql`
      DELETE FROM competencias
      WHERE id = ${id}::uuid
      RETURNING id
    `;

    if (removida.length === 0) {
      return NextResponse.json({ error: 'Competência não encontrada' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id: removida[0].id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
