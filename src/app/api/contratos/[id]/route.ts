import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const resp = body.responsavel || 'Operador não identificado';

    if (body.alvo === 'contrato') {
      const [atualizado] = await sql`
        UPDATE contratos_gestao
        SET numero_contrato = ${body.numero_contrato},
            portaria_comissao = ${body.portaria_comissao || ''},
            os_razao_social = ${body.os_razao_social},
            os_cnpj = ${body.os_cnpj},
            os_endereco = ${body.os_endereco || ''},
            os_site = ${body.os_site || ''},
            unidade_nome = ${body.unidade_nome},
            unidade_cnpj = ${body.unidade_cnpj || ''},
            gestor_responsavel = ${body.gestor_responsavel || ''},
            teto_rateio_pct = ${Number(body.teto_rateio_pct ?? 3)}
        WHERE id = ${id}
        RETURNING *
      `;
      return NextResponse.json(atualizado);
    }

    if (body.alvo === 'competencia') {
      const [atualizada] = await sql`
        UPDATE competencias
        SET ano = ${Number(body.ano)},
            mes = ${Number(body.mes)},
            status = ${body.status || 'em_revisao'}
        WHERE id = ${id}
        RETURNING *
      `;
      return NextResponse.json(atualizada);
    }

    return NextResponse.json({ error: 'Alvo inválido' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const alvo = searchParams.get('alvo') || 'contrato';

    if (alvo === 'competencia') {
      await sql`DELETE FROM competencias WHERE id = ${id}`;
      return NextResponse.json({ ok: true });
    }

    await sql`DELETE FROM contratos_gestao WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
