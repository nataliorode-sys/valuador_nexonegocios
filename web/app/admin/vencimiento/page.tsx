import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { construirCorreoVencimiento } from "@/lib/notificaciones";
import { firmarTokenRenovacion } from "@/lib/renovarToken";
import PruebaButton from "./PruebaButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Preview vencimiento", robots: { index: false } };

const DAY = 86_400_000;

// Preview de admin: ver el mail de vencimiento y la página de renovación con datos
// reales, SIN enviarle nada al cliente. Solo ADMIN.
export default async function PreviewVencimientoPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; dias?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const dias = sp.dias === "1" ? 1 : 10;

  const proximas = await prisma.publicacion.findMany({
    where: { valuacion: { estado: "PUBLICADA" } },
    orderBy: { fechaVencimiento: "asc" },
    take: 40,
    select: {
      id: true, valuacionId: true, titulo: true, codigo: true,
      fechaVencimiento: true, vistas: true, estadoPub: true,
      _count: { select: { leads: true } },
    },
  });

  const correo = sp.id ? await construirCorreoVencimiento(sp.id, dias) : null;
  const selPub = sp.id ? proximas.find((p) => p.valuacionId === sp.id) ?? null : null;
  const renovarUrl = selPub ? `/renovar/${firmarTokenRenovacion(selPub.id)}` : null;
  const now = Date.now();

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-nexo">Preview de vencimiento</h1>
        <Link href="/admin/moderacion" className="text-sm text-slate-500 hover:text-nexo">← Moderación</Link>
      </div>
      <p className="mt-2 text-sm text-slate-600">
        Mirá el mail y la página de renovación con datos reales, <strong>sin enviarle nada al cliente</strong>.
        El envío real recién ocurre cuando el cron está agendado y configurado.
      </p>

      {/* Selector de días */}
      <div className="mt-4 flex gap-2 text-sm">
        <span className="text-slate-500">Ver aviso de:</span>
        <Link href={sp.id ? `?id=${sp.id}&dias=10` : "?dias=10"} className={`rounded-full px-3 py-1 ${dias === 10 ? "bg-nexo text-white" : "border border-slate-300 text-slate-600"}`}>10 días antes</Link>
        <Link href={sp.id ? `?id=${sp.id}&dias=1` : "?dias=1"} className={`rounded-full px-3 py-1 ${dias === 1 ? "bg-nexo text-white" : "border border-slate-300 text-slate-600"}`}>1 día antes</Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Lista de publicaciones */}
        <div>
          <h2 className="text-sm font-semibold text-slate-700">Publicaciones (próximas a vencer primero)</h2>
          <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {proximas.map((p) => {
              const vencida = p.estadoPub === "VENCIDA" || (!!p.fechaVencimiento && p.fechaVencimiento.getTime() < now);
              const diasRest = p.fechaVencimiento && !vencida ? Math.max(0, Math.ceil((p.fechaVencimiento.getTime() - now) / DAY)) : 0;
              const activo = sp.id === p.valuacionId;
              return (
                <Link key={p.id} href={`?id=${p.valuacionId}&dias=${dias}`}
                  className={`block px-3 py-2 text-sm ${activo ? "bg-nexo-soft" : "hover:bg-slate-50"}`}>
                  <div className="font-medium text-slate-800">{p.titulo}</div>
                  <div className="text-xs text-slate-500">
                    {p.codigo} · {vencida ? "vencida" : `vence en ${diasRest}d`} · {p.vistas} vistas · {p._count.leads} consultas
                  </div>
                </Link>
              );
            })}
            {proximas.length === 0 && <div className="px-3 py-6 text-center text-sm text-slate-400">No hay publicaciones.</div>}
          </div>
        </div>

        {/* Preview del mail + acciones */}
        <div>
          {!correo ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
              Elegí una publicación de la izquierda para ver su mail.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                {renovarUrl && (
                  <a href={renovarUrl} target="_blank" rel="noopener noreferrer"
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50">
                    🔗 Abrir página de renovación
                  </a>
                )}
                <PruebaButton valuacionId={sp.id!} dias={dias} />
              </div>
              <p className="mt-2 text-xs text-amber-700">
                Ojo: en la página de renovación, el botón verde <strong>sí renueva de verdad</strong> esa publicación. Para solo mirar, no lo toques.
              </p>

              <div className="mt-3 text-xs text-slate-400">Asunto: <span className="text-slate-600">{correo.subject}</span></div>
              <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-4">
                {/* El HTML del mail, tal cual se enviaría */}
                <div dangerouslySetInnerHTML={{ __html: correo.html }} />
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
