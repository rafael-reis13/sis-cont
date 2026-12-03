import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();

    if (body.alvo === 'contrato') {
      const unidades: any[] = Array.isArray(body.unidades)
        ? body.unidades.filter((u: any) => u?.nome_unidade && String(u.nome_unidade).trim() !== '')
        : [];

      const resumoUnidades =
        unidades.length > 0
          ? unidades.map((u: any) => u.nome_unidade.trim()).join(' | ')
          : body.unidade_nome || 'Unidade não informada';

      const [atualizado] = await sql`
        UPDATE contratos_gestao
        SET numero_contrato = ${body.numero_contrato},
            portaria_comissao = ${body.portaria_comissao || ''},
            os_razao_social = ${body.os_razao_social},
            os_cnpj = ${body.os_cnpj},
            os_endereco = ${body.os_endereco || ''},
            os_site = ${body.os_site || ''},
            unidade_nome = ${resumoUnidades},
            gestor_responsavel = ${body.gestor_responsavel || ''},
            teto_rateio_pct = ${Number(body.teto_rateio_pct ?? 3)}
        WHERE id = ${id}
        RETURNING *
      `;

      // Sincroniza unidades: remove as excluídas, atualiza existentes e insere novas
      const idsMantidos = unidades.filter((u: any) => u.id).map((u: any) => u.id);
      if (idsMantidos.length > 0) {
        await sql`DELETE FROM contrato_unidades WHERE contrato_id = ${id} AND NOT (id = ANY(${idsMantidos}::uuid[]))`;
      } else {
        await sql`DELETE FROM contrato_unidades WHERE contrato_id = ${id}`;
      }

      for (const u of unidades) {
        if (u.id) {
          await sql`
            UPDATE contrato_unidades
            SET nome_unidade = ${u.nome_unidade.trim()},
                cnpj_cnes = ${u.cnpj_cnes || ''},
                endereco = ${u.endereco || ''}
            WHERE id = ${u.id} AND contrato_id = ${id}
          `;
        } else {
          await sql`
            INSERT INTO contrato_unidades (contrato_id, nome_unidade, cnpj_cnes, endereco)
            VALUES (${id}, ${u.nome_unidade.trim()}, ${u.cnpj_cnes || ''}, ${u.endereco || ''})
          `;
        }
      }

      return NextResponse.json(atualizado);
    }

    if (body.alvo === 'competencia') {
      const unidadeId = body.unidade_id && body.unidade_id !== 'CONSOLIDADO' ? body.unidade_id : null;
      const [atualizada] = await sql`
        UPDATE competencias
        SET ano = ${Number(body.ano)},
            mes = ${Number(body.mes)},
            unidade_id = ${unidadeId},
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
