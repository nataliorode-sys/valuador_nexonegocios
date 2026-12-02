// Token firmado (HMAC) para que el dueño renueve su publicación desde el mail de
// vencimiento, sin tener que iniciar sesión. TTL largo: cubre toda la ventana de
// aviso (10 días antes) más una gracia después del vencimiento.
import crypto from "node:crypto";

const SECRET = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "dev-secret-cambiar";
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 días

export function firmarTokenRenovacion(publicacionId: string): string {
  const exp = Date.now() + TTL_MS;
  const payload = `${publicacionId}.${exp}`;
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("hex");
  return Buffer.from(`${payload}.${sig}`).toString("base64url");
}

/** Devuelve el publicacionId si el token es válido y no venció; null si no. */
export function verificarTokenRenovacion(token: string): string | null {
  try {
    const [id, expStr, sig] = Buffer.from(token, "base64url").toString().split(".");
    const exp = Number(expStr);
    if (!id || !Number.isFinite(exp) || Date.now() > exp) return null;
    const expected = crypto.createHmac("sha256", SECRET).update(`${id}.${exp}`).digest("hex");
    const a = Buffer.from(sig ?? "", "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return id;
  } catch {
    return null;
  }
}
