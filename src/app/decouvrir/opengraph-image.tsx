import { ImageResponse } from "next/og";

export const alt = "DASH FLASH — Devis, factures et gestion quotidienne";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", background: "#0f172a", color: "#fff", width: "100%", height: "100%", padding: "64px 78px", justifyContent: "space-between" }}>
        <div style={{ display: "flex", color: "#7dd3fc", fontWeight: 800, fontSize: 36, letterSpacing: 3 }}>DASH FLASH</div>
        <div style={{ display: "flex", flexDirection: "column", fontWeight: 800, letterSpacing: -2, fontSize: 76, lineHeight: 1.12 }}>
          <div>Vos devis et factures.</div>
          <div style={{ color: "#93c5fd" }}>Toute votre activité.</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", borderRadius: 16, padding: "18px 26px", background: "#1d4ed8", fontSize: 29, fontWeight: 700 }}>14 jours d’essai gratuit</div>
          <div style={{ display: "flex", fontSize: 32, color: "#cbd5e1" }}>dashflash.fr</div>
        </div>
      </div>
    ),
    size,
  );
}
