"use client";

import { useState, useTransition } from "react";
import { enviarmePrueba } from "./actions";

export default function PruebaButton({ valuacionId, dias }: { valuacionId: string; dias: number }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await enviarmePrueba(valuacionId, dias);
            setMsg(r.ok ? `✅ Enviado a ${r.to}` : `⚠️ ${r.error ?? "Error"}`);
          })
        }
        className="rounded-lg border border-nexo px-3 py-1.5 text-sm font-medium text-nexo hover:bg-nexo-soft disabled:opacity-60"
      >
        {pending ? "Enviando…" : "📧 Enviarme esta prueba a mi correo"}
      </button>
      {msg && <span className="ml-2 text-xs text-slate-500">{msg}</span>}
    </span>
  );
}
