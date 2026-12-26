import Icon from "./Icon"

export default function SearchBox({ value, onChange, placeholder, numeric }: { value: string; onChange: (v: string) => void; placeholder: string; numeric?: boolean }) {
  return (
    <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
      <Icon name="search" size={19} color="var(--nm-text-faint)" style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
      <input type="search" className="nm-input" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)}
        inputMode={numeric ? "numeric" : undefined} style={{ padding: "9px 8px 9px 36px", minHeight: "44px" }} />
    </div>
  )
}
