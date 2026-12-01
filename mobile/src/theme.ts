// Lightfoot's palette, shared with the website (frontend/src/app/globals.css).
export const colors = {
  cream: "#f8f4ec",
  paper: "#fffdf8",
  sand: "#ece3d2",
  sandDeep: "#d9cbb0",
  ink: "#1e2a23",
  inkSoft: "#56625b",
  forest: "#24493a",
  forestDeep: "#173327",
  moss: "#5d8a64",
  mint: "#e1ebdc",
  clay: "#c4643c",
  sun: "#e9b04f",
};

/** A colour per landscape, standing in for photos until hosts upload them. */
export const landscapeColors: Record<string, { background: string; text: string }> = {
  mountains: { background: "#5b6f7c", text: colors.cream },
  coast: { background: "#3f7891", text: colors.cream },
  forest: { background: colors.forest, text: colors.cream },
  countryside: { background: "#b99a5b", text: colors.forestDeep },
  river: { background: "#4e8a86", text: colors.cream },
};

export const fallbackLandscape = { background: colors.moss, text: colors.cream };
