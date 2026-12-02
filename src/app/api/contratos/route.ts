import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET() {
  try {
    const contratos = await sql`
      SELECT c.*, 
        COALESCE(
          (SELECT json_agg(comp ORDER BY comp.ano DESC, comp.mes DESC)
           FROM competencias comp WHERE comp.contrato_id = c.id),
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
      const [novo] = await sql`
        INSERT INTO contratos_gestao (
          numero_contrato, portaria_comissao, os_razao_social, os_cnpj,
          os_endereco, os_site, unidade_nome, unidade_cnpj, unidade_endereco,
          gestor_responsavel, teto_rateio_pct
        ) VALUES (
          ${body.numero_contrato}, ${body.portaria_comissao || ''}, ${body.os_razao_social}, ${body.os_cnpj},
          ${body.os_endereco || ''}, ${body.os_site || ''}, ${body.unidade_nome}, ${body.unidade_cnpj || ''},
          ${body.unidade_endereco || ''}, ${body.gestor_responsavel || ''}, ${Number(body.teto_rateio_pct || 3)}
        )
        RETURNING *
      `;
      return NextResponse.json(novo);
    }

    if (body.tipo === 'competencia') {
      const [novaComp] = await sql`
        INSERT INTO competencias (contrato_id, ano, mes, status)
        VALUES (${body.contrato_id}, ${Number(body.ano)}, ${Number(body.mes)}, 'em_revisao')
        RETURNING *
      `;
      return NextResponse.json(novaComp);
    }

    return NextResponse.json({ error: 'Tipo de operação inválido' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
