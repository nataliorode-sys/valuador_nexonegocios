import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { verificarTokenRenovacion } from "@/lib/renovarToken";
import SiteHeader from "@/components/SiteHeader";
import RenovarForm from "./RenovarForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Renovar publicación", robots: { index: false } };

const DAY = 86_400_000;

export default async function RenovarPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const pubId = verificarTokenRenovacion(token);
  const pub = pubId
    ? await prisma.publicacion.findUnique({
        where: { id: pubId },
        include: { _count: { select: { leads: true } }, valuacion: { select: { estado: true } } },
      })
    : null;

  if (!pub || pub.valuacion?.estado !== "PUBLICADA") {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-lg px-4 py-16 text-center">
          <h1 className="text-xl font-bold text-nexo">El enlace no es válido o ya venció</h1>
          <p className="mt-2 text-slate-600">
            Entrá a tu panel para renovar tu publicación, o escribinos y te ayudamos.
          </p>
          <Link href="/panel" className="mt-6 inline-block rounded-lg bg-nexo px-5 py-2.5 text-sm font-medium text-white">
            Ir a mi panel
          </Link>
        </main>
      </>
    );
  }

  const now = Date.now();
  const vencida = pub.estadoPub === "VENCIDA" || (!!pub.fechaVencimiento && pub.fechaVencimiento.getTime() < now);
  const diasRest = pub.fechaVencimiento && !vencida ? Math.max(0, Math.ceil((pub.fechaVencimiento.getTime() - now) / DAY)) : 0;
  const vistas = pub.vistas;
  const consultas = pub._count.leads;

  // Recomendaciones según cómo le fue al aviso.
  const tips: string[] = [];
  if (consultas === 0 && vistas >= 20) {
    tips.push("Tuviste visitas pero todavía ninguna consulta. Suele indicar que el precio está alto o faltan fotos/datos: probá ajustar el precio o sumar más fotos.");
  } else if (vistas < 20) {
    tips.push("Tu aviso tuvo pocas visitas. Compartí el flyer por WhatsApp y redes para llegar a más interesados.");
  }
  if (consultas > 0) {
    tips.push(`Ya recibiste ${consultas} consulta${consultas === 1 ? "" : "s"}. Si alguna quedó sin responder, es un buen momento para retomarla.`);
  }
  tips.push("Revisá que el título y la descripción muestren lo mejor del negocio y estén al día.");

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <span className="rounded-full bg-nexo-accent/10 px-2.5 py-0.5 text-xs font-medium text-nexo-accent">NexoDirecto</span>
        <h1 className="mt-3 text-2xl font-bold text-nexo">
          {vencida ? "Tu publicación venció" : `Tu publicación vence en ${diasRest} día${diasRest === 1 ? "" : "s"}`}
        </h1>
        <p className="mt-1 text-slate-600">{pub.titulo}</p>

        {/* Resumen */}
        <div className="mt-6 grid grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center">
            <div className="text-3xl font-bold text-nexo">{vistas}</div>
            <div className="text-xs text-slate-500">{vistas === 1 ? "visita" : "visitas"} a tu publicación</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center">
            <div className="text-3xl font-bold text-nexo">{consultas}</div>
            <div className="text-xs text-slate-500">consulta{consultas === 1 ? "" : "s"} recibida{consultas === 1 ? "" : "s"}</div>
          </div>
        </div>

        {/* Recomendaciones */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
          <h2 className="text-sm font-semibold text-slate-700">Para la próxima etapa</h2>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
            {tips.map((t, i) => <li key={i}>• {t}</li>)}
          </ul>
        </div>

        {/* CTA renovar */}
        <div className="mt-6 rounded-xl border border-nexo-accent/30 bg-nexo-soft p-5">
          <p className="text-sm text-slate-700">
            ¿Querés seguir publicado? <strong>Es gratis.</strong> Con un clic extendés tu aviso{" "}
            <strong>90 días más</strong>{vencida ? " y vuelve a estar visible" : ""}.
          </p>
          <div className="mt-4">
            <RenovarForm token={token} />
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          Si ya vendiste o no querés renovar, no hace falta que hagas nada: el aviso se da de baja solo.
        </p>
      </main>
    </>
  );
}
