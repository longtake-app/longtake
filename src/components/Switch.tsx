import styles from './Switch.module.css'

interface SwitchProperties {
  label: string
  isOn: boolean
  onChange: (isOn: boolean) => void
}

export function Switch({ label, isOn, onChange }: SwitchProperties) {
  return (
    <button
      type="button"
      role="switch"
      className={styles.track}
      aria-checked={isOn}
      aria-label={label}
      onClick={() => onChange(!isOn)}
    >
      <span className={styles.thumb} />
    </button>
  )
}
