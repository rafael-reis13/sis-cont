import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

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
      const resp = body.responsavel || 'Clonagem automática de competência';

      const [novaComp] = await sql`
        INSERT INTO competencias (contrato_id, unidade_id, ano, mes, status)
        VALUES (${body.contrato_id}::uuid, ${unidadeId}::uuid, ${anoNovo}, ${mesNovo}, 'em_revisao')
        RETURNING *
      `;

      const [compAnterior] = await sql`
        SELECT id
        FROM competencias
        WHERE contrato_id = ${body.contrato_id}::uuid
          AND unidade_id IS NOT DISTINCT FROM ${unidadeId}::uuid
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
              ${resp}
            )
          `;
        }

        const contasAnteriores = await sql`
          SELECT finalidade, tipo_conta, numero_conta, saldo_final
          FROM resumo_bancario_contas
          WHERE competencia_id = ${compAnterior.id}::uuid
          ORDER BY finalidade ASC, tipo_conta ASC
        `;

        for (const ct of contasAnteriores) {
          const saldoInicialHerdado = Number(ct.saldo_final || 0);
          await sql`
            INSERT INTO resumo_bancario_contas (
              competencia_id,
              finalidade,
              tipo_conta,
              numero_conta,
              saldo_inicial,
              entradas,
              saidas,
              receitas_financeiras,
              saldo_final,
              responsavel_registro
            ) VALUES (
              ${novaComp.id}::uuid,
              ${ct.finalidade},
              ${ct.tipo_conta},
              ${ct.numero_conta || ''},
              ${saldoInicialHerdado},
              0,
              0,
              0,
              ${saldoInicialHerdado},
              ${resp}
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
