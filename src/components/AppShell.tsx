"use client";

import { useState } from "react";
import { useSession } from "./SessionProvider";

const planes = [
  { titulo: "Paseo Marítimo", texto: "Un paseo tranquilo frente al mar al atardecer." },
  { titulo: "Parque Nacional", texto: "Naturaleza, sombra y buen ambiente en pleno Malabo." },
  { titulo: "Café en el centro", texto: "Algo sencillo para conversar sin prisas." },
  { titulo: "Playa de Arena Blanca", texto: "Plan de fin de semana para desconectar." },
];

export default function AppShell() {
  const { name, setName } = useSession();
  const [draft, setDraft] = useState("");

  return (
    <main style={{ minHeight: "100vh", background: "#fff7f9", color: "#23131a", fontFamily: "system-ui, sans-serif", padding: "24px 18px 48px" }}>
      <div style={{ maxWidth: 640, margin: "0 auto" }}>
        <p style={{ color: "#e11d63", fontWeight: 800, letterSpacing: 2, fontSize: 12 }}>MALABO · GUINEA ECUATORIAL</p>
        <h1 style={{ fontSize: 42, lineHeight: 1.05, margin: "8px 0" }}>Mejor Cita Malabo</h1>
        <p style={{ fontSize: 18, color: "#5b4350" }}>Conoce gente nueva y descubre buenos planes para quedar en la ciudad.</p>

        {name ? (
          <div style={{ background: "#fff", borderRadius: 20, padding: 20, margin: "24px 0", boxShadow: "0 8px 30px rgba(0,0,0,.08)" }}>
            <h2 style={{ margin: "0 0 6px" }}>Hola, {name} 👋</h2>
            <p style={{ color: "#5b4350" }}>Ya estás dentro. Estos son los planes de hoy:</p>
            <button onClick={() => setName(null)} style={{ background: "none", border: "none", color: "#e11d63", fontWeight: 700, padding: 0 }}>Salir</button>
          </div>
        ) : (
          <div style={{ background: "#fff", borderRadius: 20, padding: 20, margin: "24px 0", boxShadow: "0 8px 30px rgba(0,0,0,.08)" }}>
            <h2 style={{ marginTop: 0 }}>¿Cómo te llamas?</h2>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Tu nombre" style={{ width: "100%", boxSizing: "border-box", padding: 14, borderRadius: 12, border: "1px solid #ead5dd", fontSize: 16 }} />
            <button onClick={() => draft.trim() && setName(draft.trim())} style={{ width: "100%", marginTop: 12, padding: 14, borderRadius: 12, border: "none", background: "#e11d63", color: "#fff", fontSize: 16, fontWeight: 800 }}>Entrar</button>
            <p style={{ fontSize: 12, color: "#8a6b78" }}>Solo para mayores de 18 años.</p>
          </div>
        )}

        <div style={{ display: "grid", gap: 14 }}>
          {planes.map((plan) => (
            <article key={plan.titulo} style={{ background: "#fff", borderRadius: 20, padding: 20, boxShadow: "0 8px 30px rgba(0,0,0,.06)" }}>
              <h3 style={{ margin: "0 0 6px", fontSize: 20 }}>{plan.titulo}</h3>
              <p style={{ margin: 0, color: "#5b4350" }}>{plan.texto}</p>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
