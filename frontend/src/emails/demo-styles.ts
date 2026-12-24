import type { CSSProperties } from "react";

export const body: CSSProperties = {
  backgroundColor: "#f6f1e9",
  fontFamily:
    "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
  margin: 0,
  padding: "32px 12px",
};

export const container: CSSProperties = {
  backgroundColor: "#fffdf8",
  borderRadius: 20,
  color: "#17211c",
  margin: "0 auto",
  maxWidth: 520,
  padding: "36px 36px 32px",
};

export const paragraph: CSSProperties = {
  color: "#4e584f",
  fontSize: 15,
  lineHeight: "1.6",
  margin: "0 0 24px",
};

export const day: CSSProperties = {
  fontSize: 26,
  fontWeight: 600,
  letterSpacing: "-0.015em",
  lineHeight: "1.2",
  margin: 0,
};

export const time: CSSProperties = {
  color: "#4e584f",
  fontSize: 17,
  lineHeight: "1.5",
  margin: "4px 0 24px",
};

export const button: CSSProperties = {
  backgroundColor: "#047857",
  borderRadius: 12,
  color: "#fffdf8",
  display: "inline-block",
  fontSize: 15,
  fontWeight: 600,
  padding: "13px 22px",
  textDecoration: "none",
};

export const meetLink: CSSProperties = {
  color: "#4e584f",
  fontSize: 13,
  lineHeight: "1.5",
  margin: "10px 0 0",
};

export const anchor: CSSProperties = { color: "#047857", textDecoration: "none" };
