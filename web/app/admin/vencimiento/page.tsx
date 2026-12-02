import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { construirCorreoVencimiento } from "@/lib/notificaciones";
import { firmarTokenRenovacion } from "@/lib/renovarToken";
import PruebaButton from "./PruebaButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Vencimientos", robots: { index: false } };

const DAY = 86_400_000;
const fdate = (d: Date | null | undefined) =>
  d ? d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—";

// Tablero de vencimientos (solo ADMIN): estado de cada publicación, qué avisos se
// enviaron y si el dueño renovó. Abajo, preview del mail sin enviárselo al cliente.
export default async function VencimientoPanel({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; dias?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const dias = sp.dias === "1" ? 1 : 10;

  const pubs = await prisma.publicacion.findMany({
    where: { valuacion: { estado: "PUBLICADA" } },
    orderBy: { fechaVencimiento: "asc" },
    take: 200,
    select: {
      id: true, valuacionId: true, titulo: true, codigo: true,
      fechaVencimiento: true, vistas: true, estadoPub: true,
      avisoVencimiento: true, fechaAviso10: true, fechaAviso1: true,
      renovaciones: true, fechaUltimaRenovacion: true,
      _count: { select: { leads: true } },
    },
  });

  const now = Date.now();
  const estadoDe = (p: (typeof pubs)[number]) => {
    if (p.estadoPub === "VENDIDA") return { txt: "Vendida", cls: "text-slate-500" };
    if (p.estadoPub === "PAUSADA") return { txt: "Pausada", cls: "text-amber-700" };
    const vencida = p.estadoPub === "VENCIDA" || (!!p.fechaVencimiento && p.fechaVencimiento.getTime() < now);
    if (vencida) return { txt: "Vencida", cls: "text-red-600" };
    const d = p.fechaVencimiento ? Math.max(0, Math.ceil((p.fechaVencimiento.getTime() - now) / DAY)) : 0;
    return { txt: `vence en ${d}d`, cls: d <= 10 ? "text-amber-700 font-medium" : "text-slate-600" };
  };

  // Métricas rápidas
  const avisadas = pubs.filter((p) => p.avisoVencimiento > 0).length;
  const renovadas = pubs.filter((p) => p.renovaciones > 0).length;

  const correo = sp.id ? await construirCorreoVencimiento(sp.id, dias) : null;
  const selPub = sp.id ? pubs.find((p) => p.valuacionId === sp.id) ?? null : null;
  const renovarUrl = selPub ? `/renovar/${firmarTokenRenovacion(selPub.id)}` : null;

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-nexo">Vencimientos y renovaciones</h1>
        <Link href="/admin/moderacion" className="text-sm text-slate-500 hover:text-nexo">← Moderación</Link>
      </div>
      <p className="mt-2 text-sm text-slate-600">
        Estado de cada publicación, qué avisos se enviaron y si el dueño renovó. Los avisos salen solos
        (10 y 1 día antes). Podés ver el mail sin enviárselo al cliente.
      </p>

      {/* Métricas */}
      <div className="mt-5 grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-center">
          <div className="text-2xl font-bold text-nexo">{pubs.length}</div>
          <div className="text-xs text-slate-500">publicaciones activas</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-center">
          <div className="text-2xl font-bold text-nexo">{avisadas}</div>
          <div className="text-xs text-slate-500">con aviso enviado</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-center">
          <div className="text-2xl font-bold text-nexo">{renovadas}</div>
          <div className="text-xs text-slate-500">renovaron</div>
        </div>
      </div>

      {/* Tabla */}
      <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">Publicación</th>
              <th className="px-3 py-2">Estado</th>
              <th className="px-3 py-2 text-center">Visitas</th>
              <th className="px-3 py-2 text-center">Consultas</th>
              <th className="px-3 py-2 text-center">Aviso 10d</th>
              <th className="px-3 py-2 text-center">Aviso 1d</th>
              <th className="px-3 py-2">¿Renovó?</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {pubs.map((p) => {
              const e = estadoDe(p);
              return (
                <tr key={p.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-800">{p.titulo}</div>
                    <div className="text-xs text-slate-400">{p.codigo}</div>
                  </td>
                  <td className={`px-3 py-2 ${e.cls}`}>{e.txt}</td>
                  <td className="px-3 py-2 text-center text-slate-600">{p.vistas}</td>
                  <td className="px-3 py-2 text-center text-slate-600">{p._count.leads}</td>
                  <td className="px-3 py-2 text-center">
                    {p.fechaAviso10 ? <span className="text-emerald-700">✅ {fdate(p.fechaAviso10)}</span>
                      : p.avisoVencimiento >= 90 ? <span className="text-emerald-700">✅ enviado</span>
                      : <span className="text-slate-300">—</span>}
                  </td>
                  <td className="px-3 py-2 text-center">
                    {p.fechaAviso1 ? <span className="text-emerald-700">✅ {fdate(p.fechaAviso1)}</span>
                      : p.avisoVencimiento >= 99 ? <span className="text-emerald-700">✅ enviado</span>
                      : <span className="text-slate-300">—</span>}
                  </td>
                  <td className="px-3 py-2">
                    {p.renovaciones > 0
                      ? <span className="text-emerald-700">Sí{p.renovaciones > 1 ? ` ×${p.renovaciones}` : ""} · {fdate(p.fechaUltimaRenovacion)}</span>
                      : <span className="text-slate-400">No</span>}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Link href={`?id=${p.valuacionId}&dias=${dias}`} className="text-xs text-nexo underline">Ver mail</Link>
                  </td>
                </tr>
              );
            })}
            {pubs.length === 0 && (
              <tr><td colSpan={8} className="px-3 py-8 text-center text-slate-400">No hay publicaciones activas.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Preview del mail (sin enviar al cliente) */}
      {correo && (
        <section className="mt-8">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold text-nexo">Preview del mail</h2>
            <div className="flex gap-2 text-xs">
              <Link href={`?id=${sp.id}&dias=10`} className={`rounded-full px-3 py-1 ${dias === 10 ? "bg-nexo text-white" : "border border-slate-300 text-slate-600"}`}>10 días</Link>
              <Link href={`?id=${sp.id}&dias=1`} className={`rounded-full px-3 py-1 ${dias === 1 ? "bg-nexo text-white" : "border border-slate-300 text-slate-600"}`}>1 día</Link>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {renovarUrl && (
              <a href={renovarUrl} target="_blank" rel="noopener noreferrer"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50">
                🔗 Abrir página de renovación
              </a>
            )}
            <PruebaButton valuacionId={sp.id!} dias={dias} />
          </div>
          <p className="mt-2 text-xs text-amber-700">
            Ojo: en la página de renovación, el botón verde <strong>sí renueva de verdad</strong>. Para solo mirar, no lo toques.
          </p>
          <div className="mt-3 text-xs text-slate-400">Asunto: <span className="text-slate-600">{correo.subject}</span></div>
          <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div dangerouslySetInnerHTML={{ __html: correo.html }} />
          </div>
        </section>
      )}
    </main>
  );
}
