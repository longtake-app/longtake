import { Search } from 'lucide-react'

import styles from './SearchField.module.css'

interface SearchFieldProperties {
  label: string
  text: string
  onChange: (text: string) => void
}

export function SearchField({ label, text, onChange }: SearchFieldProperties) {
  return (
    <label className={styles.search}>
      <Search size={16} />
      <input
        type="search"
        spellCheck={false}
        value={text}
        aria-label={label}
        placeholder={label}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}
