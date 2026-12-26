/** A weight as one of the screen's big numbers: "1,234 kg". Long ones are smaller, so they fit beside each other on a small phone. */
export default function Kg({ n, color }: { n: number; color: string }) {
  const text = Number.isInteger(n) ? n.toLocaleString("en-IN") : n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return (
    <span style={{ display: "block", fontSize: text.length > 6 ? "18px" : "30px", fontWeight: 800, lineHeight: 1.3, whiteSpace: "nowrap", color: n < 0 ? "var(--nm-red)" : color }}>
      {text} <span style={{ fontSize: "16px" }}>kg</span>
    </span>
  )
}
