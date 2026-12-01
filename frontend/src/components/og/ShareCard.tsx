// Layout for Open Graph share images (rendered by next/og, which supports a subset of CSS: flexbox only).

const COLORS = { forest: "#173327", cream: "#f8f4ec", sun: "#e9b04f", mint: "#e1ebdc", clay: "#c4643c" };

export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

export function ShareCard({
  eyebrow,
  title,
  text,
  badges = [],
}: {
  eyebrow: string;
  title: string;
  text: string;
  badges?: string[];
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        background: COLORS.forest,
        color: COLORS.cream,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 28, letterSpacing: 4, textTransform: "uppercase", color: COLORS.sun }}>{eyebrow}</div>
        <div style={{ marginTop: 24, fontSize: title.length > 28 ? 64 : 80, fontWeight: 700, lineHeight: 1.05 }}>
          {title}
        </div>
        <div style={{ marginTop: 28, fontSize: 34, lineHeight: 1.35, color: COLORS.mint, maxWidth: 980 }}>{text}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", gap: 16 }}>
          {badges.map((badge) => (
            <div
              key={badge}
              style={{
                display: "flex",
                padding: "10px 22px",
                borderRadius: 999,
                background: COLORS.cream,
                color: COLORS.forest,
                fontSize: 26,
                fontWeight: 700,
              }}
            >
              {badge}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", fontSize: 36, fontWeight: 700, color: COLORS.cream }}>
          Lightfoot<span style={{ color: COLORS.clay }}>.</span>
        </div>
      </div>
    </div>
  );
}
