import { ImageResponse } from "next/og";

export const alt = "AgentGate: an optocoupler for AI agents";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Preview card for links. Same hue family as the site: deep blue-black, one accent, one red for "blocked".
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0B1017", color: "#E7EBF2" }}>
        <div style={{ display: "flex", fontSize: 30, letterSpacing: -0.5, color: "#A3ABB8" }}>AgentGate · ForgeHacks · Cybersecurity</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 92, lineHeight: 1.02, letterSpacing: -2, fontFamily: "Georgia, serif" }}>An optocoupler for AI agents.</div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 34, lineHeight: 1.35, color: "#A3ABB8", maxWidth: 940 }}>
            A gateway that stops hidden prompt-injection attacks before they reach the tools.
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30 }}>
          <div style={{ display: "flex", padding: "8px 18px", borderRadius: 10, background: "#451819", color: "#FE8A88", fontWeight: 700 }}>BLOCKED</div>
          <div style={{ display: "flex", color: "#80B3FD" }}>send_email → attacker@evil.test</div>
        </div>
      </div>
    ),
    size,
  );
}
