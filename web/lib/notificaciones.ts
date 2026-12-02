// Notificaciones de negocio (buscan el destinatario y envían el email).
import { prisma } from "@/lib/prisma";
import { enviarEmail, layout } from "@/lib/email";
import { baseUrl } from "@/lib/seo";
import { firmarTokenRenovacion } from "@/lib/renovarToken";

const APP = process.env.APP_BASE_URL ? baseUrl() : "";

/** Nueva consulta de un comprador → avisa al vendedor. */
export async function notificarNuevoLead(
  publicacionId: string,
  lead: { nombre: string; email: string | null; telefono: string | null; mensaje: string },
): Promise<void> {
  const pub = await prisma.publicacion.findUnique({
    where: { id: publicacionId },
    include: { valuacion: { include: { user: true } } },
  });
  if (!pub) return;
  const to = pub.valuacion.user.email;
  const contacto = [lead.email, lead.telefono].filter(Boolean).join(" · ") || "sin datos";
  await enviarEmail({
    to,
    subject: `Nueva consulta por "${pub.titulo}"`,
    html: layout("Tenés una nueva consulta 🎉", `
      <p><strong>${lead.nombre}</strong> está interesado en tu empresa publicada en NexoDirecto.</p>
      <p style="background:#f8fafc;border-radius:8px;padding:12px">${lead.mensaje || "(sin mensaje)"}</p>
      <p>Contacto del interesado: ${contacto}</p>
      <p>Escribile vos con esos datos para avanzar. Tu contacto no se comparte: lo manejás vos.</p>`),
  });
}

/** Resultado de la moderación → avisa al vendedor. */
export async function notificarModeracion(valuacionId: string, aprobada: boolean, motivo?: string): Promise<void> {
  const val = await prisma.valuacion.findUnique({
    where: { id: valuacionId },
    include: { user: true, publicacion: true },
  });
  if (!val) return;
  const to = val.user.email;
  if (aprobada) {
    const url = APP ? `${APP}/empresa/${val.publicacion?.codigo}` : "tu panel de NexoDirecto";
    await enviarEmail({
      to,
      subject: "Tu publicación ya está online",
      html: layout("¡Tu empresa está publicada! ✅", `
        <p>Aprobamos tu publicación y ya está visible en el Marketplace de NexoNegocios por 100 días.</p>
        <p>Verla: ${APP ? `<a href="${url}">${url}</a>` : url}</p>
        <p>Compartí tu flyer para llegar a más compradores.</p>`),
    });
  } else {
    await enviarEmail({
      to,
      subject: "Sobre tu publicación en NexoDirecto",
      html: layout("Tu publicación necesita cambios", `
        <p>Revisamos tu publicación y no pudimos aprobarla.</p>
        <p><strong>Motivo:</strong> ${motivo || "No cumple con nuestras condiciones de publicación."}</p>
        <p>Si el pago corresponde, será reintegrado. Podés ajustar el contenido y volver a enviarla.</p>`),
    });
  }
}

/** Pago aprobado → envía el comprobante al comprador. */
export async function notificarPagoAprobado(valuacionId: string): Promise<void> {
  const val = await prisma.valuacion.findUnique({
    where: { id: valuacionId },
    include: { user: true, pago: true },
  });
  if (!val) return;
  const monto = val.pago?.montoArs ?? 35_000;
  const montoTxt = "$" + Math.round(monto).toLocaleString("es-AR");
  const fecha = new Date().toLocaleDateString("es-AR");
  const url = APP ? `${APP}/valuar/${valuacionId}/completo` : "tu panel de NexoDirecto";
  await enviarEmail({
    to: val.user.email,
    subject: `Comprobante de tu pago · ${val.codigo}`,
    html: layout("¡Gracias por tu compra! 🎉", `
      <p>Registramos tu pago del servicio NexoDirecto.</p>
      <table style="width:100%;font-size:14px;border-collapse:collapse;margin:12px 0">
        <tr><td style="color:#607083;padding:4px 0">Servicio</td><td style="text-align:right">Valuación + publicación</td></tr>
        <tr><td style="color:#607083;padding:4px 0">Referencia</td><td style="text-align:right">${val.codigo}</td></tr>
        <tr><td style="color:#607083;padding:4px 0">Fecha</td><td style="text-align:right">${fecha}</td></tr>
        <tr><td style="color:#607083;padding:4px 0;font-weight:700">Total (IVA incluido)</td><td style="text-align:right;font-weight:700">${montoTxt}</td></tr>
      </table>
      <p>Ya podés ver tu valuación completa y descargar el informe: ${APP ? `<a href="${url}">${url}</a>` : url}</p>
      <p style="color:#607083;font-size:12px">La factura fiscal se emite por separado. Ante cualquier duda, respondé este correo.</p>`),
  });
}

/**
 * Construye el correo de aviso de vencimiento (sin enviarlo). Se usa tanto para
 * el envío real como para el preview de admin, así lo que se ve es idéntico a lo
 * que se manda. Incluye resumen de desempeño, recomendación y botón de renovación.
 */
export async function construirCorreoVencimiento(
  valuacionId: string,
  dias: number,
): Promise<{ to: string; subject: string; html: string } | null> {
  const val = await prisma.valuacion.findUnique({
    where: { id: valuacionId },
    include: { user: true, publicacion: { include: { _count: { select: { leads: true } } } } },
  });
  if (!val || !val.publicacion) return null;
  const pub = val.publicacion;
  const vistas = pub.vistas;
  const consultas = pub._count.leads;

  const base = baseUrl();
  const renovarUrl = `${base}/renovar/${firmarTokenRenovacion(pub.id)}`;

  // Recomendación principal según cómo le fue.
  let tip: string;
  if (consultas === 0 && vistas >= 20) {
    tip = "Tuviste visitas pero todavía ninguna consulta: puede que el precio esté alto o falten fotos. Es buen momento para ajustar el aviso.";
  } else if (vistas < 20) {
    tip = "Tu aviso tuvo pocas visitas: compartí el flyer por WhatsApp y redes para llegar a más interesados.";
  } else {
    tip = "Mantené el título y las fotos al día para seguir atrayendo consultas.";
  }

  const boton = `
    <div style="margin:20px 0">
      <a href="${renovarUrl}" style="display:inline-block;background:#45b649;color:#fff;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px">
        Renovar gratis 90 días más →
      </a>
    </div>`;

  return {
    to: val.user.email,
    subject: `Tu publicación vence en ${dias} día${dias === 1 ? "" : "s"} · resumen y renovación`,
    html: layout(`Tu publicación vence en ${dias} día${dias === 1 ? "" : "s"} ⏳`, `
      <p>Tu empresa "<strong>${pub.titulo}</strong>" seguirá visible <strong>${dias} día${dias === 1 ? "" : "s"}</strong> más en NexoDirecto.</p>
      <p style="margin:16px 0 6px;font-weight:700">Cómo le fue a tu publicación</p>
      <table style="width:100%;font-size:14px;border-collapse:collapse">
        <tr><td style="color:#607083;padding:4px 0">👁️ Entraron a tu publicación</td><td style="text-align:right;font-weight:700">${vistas} ${vistas === 1 ? "visita" : "visitas"}</td></tr>
        <tr><td style="color:#607083;padding:4px 0">✉️ Consultas recibidas</td><td style="text-align:right;font-weight:700">${consultas}</td></tr>
      </table>
      <p style="background:#f8fafc;border-radius:8px;padding:12px;margin-top:14px">💡 ${tip}</p>
      <p>Si todavía no la vendiste, podés <strong>renovarla gratis</strong> con un clic y sigue publicada 90 días más:</p>
      ${boton}
      <p style="color:#607083;font-size:12px">Si ya vendiste o no querés renovar, no hace falta que hagas nada: el aviso se da de baja solo.</p>`),
  };
}

/**
 * Aviso de vencimiento (día 90 = 10 días restantes, día 99 = 1 día). Envía el
 * correo construido por construirCorreoVencimiento.
 */
export async function notificarVencimiento(valuacionId: string, dias: number): Promise<void> {
  const correo = await construirCorreoVencimiento(valuacionId, dias);
  if (correo) await enviarEmail(correo);
}
