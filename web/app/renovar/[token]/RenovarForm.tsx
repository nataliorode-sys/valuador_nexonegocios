"use client";

import { useState, useTransition } from "react";
import { renovarConToken } from "./actions";

type Estado = { ok: true; hasta: string } | { ok: false; error: string } | null;

export default function RenovarForm({ token }: { token: string }) {
  const [estado, setEstado] = useState<Estado>(null);
  const [pending, start] = useTransition();

  if (estado?.ok) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
        <p className="font-semibold">¡Listo! Tu publicación sigue activa ✅</p>
        <p className="mt-1 text-sm">
          Queda visible hasta el <strong>{estado.hasta}</strong>. Gracias por seguir con NexoDirecto.
        </p>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setEstado(await renovarConToken(token)))}
        className="w-full rounded-xl bg-nexo-accent px-5 py-3 text-center font-semibold text-white transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
      >
        {pending ? "Renovando…" : "Sí, extender mi publicación 90 días gratis"}
      </button>
      {estado && !estado.ok && <p className="mt-2 text-sm text-red-600">{estado.error}</p>}
    </div>
  );
}
