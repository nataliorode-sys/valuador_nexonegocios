"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { verificarTokenRenovacion } from "@/lib/renovarToken";

// Cuántos días suma una renovación gratuita.
const DIAS_RENOVACION = 90;

/**
 * Renueva (extiende) una publicación a partir del token del mail de vencimiento.
 * Suma días SOBRE el vencimiento actual si todavía es futuro (no acorta), y
 * reactiva la publicación si ya estaba VENCIDA. Requiere que la valuación siga
 * aprobada por moderación.
 */
export async function renovarConToken(
  token: string,
): Promise<{ ok: true; hasta: string } | { ok: false; error: string }> {
  const pubId = verificarTokenRenovacion(token);
  if (!pubId) return { ok: false, error: "El enlace no es válido o ya venció. Entrá a tu panel para renovar." };

  const pub = await prisma.publicacion.findUnique({
    where: { id: pubId },
    include: { valuacion: { select: { estado: true } } },
  });
  if (!pub) return { ok: false, error: "No encontramos la publicación." };
  if (pub.valuacion?.estado !== "PUBLICADA") {
    return { ok: false, error: "La publicación no está aprobada para renovar. Escribinos y lo vemos." };
  }
  if (pub.estadoPub === "VENDIDA") {
    return { ok: false, error: "Esta publicación figura como vendida. Si no es así, escribinos." };
  }

  const now = new Date();
  // No acortar: si el vencimiento todavía es futuro, extendemos desde ahí.
  const desde = pub.fechaVencimiento && pub.fechaVencimiento > now ? pub.fechaVencimiento : now;
  const hasta = new Date(desde.getTime() + DIAS_RENOVACION * 86_400_000);

  await prisma.publicacion.update({
    where: { id: pub.id },
    data: {
      fechaVencimiento: hasta,
      avisoVencimiento: 0, // reinicia el ciclo de avisos
      fechaAviso10: null, // ciclo nuevo: se limpian los avisos del anterior
      fechaAviso1: null,
      renovaciones: { increment: 1 },
      fechaUltimaRenovacion: now,
      // Reactiva solo si estaba vencida; respeta una pausa hecha por el dueño.
      estadoPub: pub.estadoPub === "VENCIDA" ? "PUBLICADA" : pub.estadoPub,
    },
  });

  revalidatePath(`/empresa/${pub.codigo}`);
  return { ok: true, hasta: hasta.toLocaleDateString("es-AR") };
}
