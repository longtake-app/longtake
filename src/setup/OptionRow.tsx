import { Switch } from '../components/Switch'
import styles from './Page.module.css'

interface OptionRowProperties {
  label: string
  isOn: boolean
  onChange: (isOn: boolean) => void
}

export function OptionRow({ label, isOn, onChange }: OptionRowProperties) {
  return (
    <div className={styles.option}>
      <Switch label={label} isOn={isOn} onChange={onChange} />
      <span aria-hidden="true" onClick={() => onChange(!isOn)}>
        {label}
      </span>
    </div>
  )
}
