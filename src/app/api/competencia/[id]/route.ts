import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

const UUID_NULO = '00000000-0000-0000-0000-000000000000';

export async function GET() {
  try {
    const contratos = await sql`
      SELECT c.*,
        COALESCE(
          (SELECT json_agg(u ORDER BY u.criado_em ASC)
           FROM contrato_unidades u WHERE u.contrato_id = c.id),
          '[]'::json
        ) AS unidades,
        COALESCE(
          (SELECT json_agg(
             json_build_object(
               'id', comp.id,
               'contrato_id', comp.contrato_id,
               'unidade_id', comp.unidade_id,
               'unidade_nome', u.nome_unidade,
               'ano', comp.ano,
               'mes', comp.mes,
               'trimestre', comp.trimestre,
               'status', comp.status
             ) ORDER BY comp.ano DESC, comp.mes DESC
           )
           FROM competencias comp
           LEFT JOIN contrato_unidades u ON u.id = comp.unidade_id
           WHERE comp.contrato_id = c.id),
          '[]'::json
        ) AS competencias
      FROM contratos_gestao c
      ORDER BY c.criado_em DESC
    `;
    return NextResponse.json(contratos);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (body.tipo === 'contrato') {
      const unidades: any[] = Array.isArray(body.unidades)
        ? body.unidades.filter((u: any) => u?.nome_unidade && String(u.nome_unidade).trim() !== '')
        : [];

      const resumoUnidades =
        unidades.length > 0
          ? unidades.map((u: any) => u.nome_unidade.trim()).join(' | ')
          : body.unidade_nome || 'Unidade não informada';

      const [novo] = await sql`
        INSERT INTO contratos_gestao (
          numero_contrato, portaria_comissao, os_razao_social, os_cnpj,
          os_endereco, os_site, unidade_nome, unidade_cnpj, unidade_endereco,
          gestor_responsavel, teto_rateio_pct
        ) VALUES (
          ${body.numero_contrato}, ${body.portaria_comissao || ''}, ${body.os_razao_social}, ${body.os_cnpj},
          ${body.os_endereco || ''}, ${body.os_site || ''}, ${resumoUnidades}, ${unidades[0]?.cnpj_cnes || body.unidade_cnpj || ''},
          ${unidades[0]?.endereco || body.unidade_endereco || ''}, ${body.gestor_responsavel || ''}, ${Number(body.teto_rateio_pct || 3)}
        )
        RETURNING *
      `;

      for (const u of unidades) {
        await sql`
          INSERT INTO contrato_unidades (contrato_id, nome_unidade, cnpj_cnes, endereco)
          VALUES (${novo.id}::uuid, ${u.nome_unidade.trim()}, ${u.cnpj_cnes || ''}, ${u.endereco || ''})
        `;
      }

      return NextResponse.json(novo);
    }

    if (body.tipo === 'competencia') {
      const unidadeId = body.unidade_id && body.unidade_id !== 'CONSOLIDADO' ? body.unidade_id : null;
      const anoNovo = Number(body.ano);
      const mesNovo = Number(body.mes);

      const [novaComp] = await sql`
        INSERT INTO competencias (contrato_id, unidade_id, ano, mes, status)
        VALUES (${body.contrato_id}::uuid, ${unidadeId}::uuid, ${anoNovo}, ${mesNovo}, 'em_revisao')
        RETURNING *
      `;

      // Busca a competência anterior mais recente do mesmo contrato e escopo de unidade
      const [compAnterior] = await sql`
        SELECT id
        FROM competencias
        WHERE contrato_id = ${body.contrato_id}::uuid
          AND COALESCE(unidade_id, ${UUID_NULO}::uuid) = COALESCE(${unidadeId}::uuid, ${UUID_NULO}::uuid)
          AND (ano < ${anoNovo} OR (ano = ${anoNovo} AND mes < ${mesNovo}))
        ORDER BY ano DESC, mes DESC
        LIMIT 1
      `;

      if (compAnterior?.id) {
        const rubricasAnteriores = await sql`
          SELECT grupo, nome_rubrica, valor_global_previsto, custo_mensal_previsto
          FROM execucao_rubricas
          WHERE competencia_id = ${compAnterior.id}::uuid
          ORDER BY grupo ASC, nome_rubrica ASC
        `;

        for (const rb of rubricasAnteriores) {
          await sql`
            INSERT INTO execucao_rubricas (
              competencia_id,
              grupo,
              nome_rubrica,
              valor_global_previsto,
              custo_mensal_previsto,
              valor_executado,
              responsavel_registro
            ) VALUES (
              ${novaComp.id}::uuid,
              ${rb.grupo},
              ${rb.nome_rubrica},
              ${Number(rb.valor_global_previsto || 0)},
              ${Number(rb.custo_mensal_previsto || 0)},
              0,
              ${body.responsavel || 'Clonagem automática de competência'}
            )
          `;
        }
      }

      return NextResponse.json(novaComp);
    }

    return NextResponse.json({ error: 'Tipo de operação inválido' }, { status: 400 });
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
      await sql`
        INSERT INTO lancamentos_despesas (
          competencia_id, rubrica_id, data_pagamento, tipo_documento, numero_documento,
          favorecido_informado, fluxo_caixa_categoria, valor_despesa, meio_conciliacao,
          observacao_conciliacao, status_revisao, responsavel_registro
        ) VALUES (
          ${id}::uuid, ${body.rubrica_id ? body.rubrica_id : null}::uuid, ${body.data_pagamento}, ${body.tipo_documento || ''},
          ${body.numero_documento || ''}, ${body.favorecido_informado}, ${body.fluxo_caixa_categoria || ''},
          ${Number(body.valor_despesa || 0)}, ${body.meio_conciliacao || ''},
          ${body.observacao_conciliacao || ''}, 'conferido', ${resp}
        )
      `;
      return NextResponse.json({ ok: true });
    }

    if (body.acao === 'edit_lancamento') {
      await sql`
        UPDATE lancamentos_despesas
        SET data_pagamento = ${body.data_pagamento},
            tipo_documento = ${body.tipo_documento || ''},
            numero_documento = ${body.numero_documento || ''},
            favorecido_informado = ${body.favorecido_informado},
            fluxo_caixa_categoria = ${body.fluxo_caixa_categoria || ''},
            valor_despesa = ${Number(body.valor_despesa || 0)},
            meio_conciliacao = ${body.meio_conciliacao || ''},
            observacao_conciliacao = ${body.observacao_conciliacao || ''},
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
