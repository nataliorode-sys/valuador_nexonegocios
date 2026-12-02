"use server";

import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { construirCorreoVencimiento } from "@/lib/notificaciones";
import { enviarEmail } from "@/lib/email";

/**
 * Envía el mail de vencimiento de una publicación AL CORREO DEL ADMIN (no al
 * cliente), para previsualizarlo en un cliente de correo real. Solo admin.
 */
export async function enviarmePrueba(
  valuacionId: string,
  dias: number,
): Promise<{ ok: boolean; to?: string; error?: string }> {
  const adminId = await requireAdmin();
  const admin = await prisma.user.findUnique({ where: { id: adminId }, select: { email: true } });
  if (!admin?.email) return { ok: false, error: "No encontramos tu email de admin." };

  const correo = await construirCorreoVencimiento(valuacionId, dias === 1 ? 1 : 10);
  if (!correo) return { ok: false, error: "No se pudo construir el correo." };

  // Se manda SOLO a vos (admin), con marca [PRUEBA] en el asunto.
  await enviarEmail({ to: admin.email, subject: `[PRUEBA] ${correo.subject}`, html: correo.html });
  return { ok: true, to: admin.email };
}
