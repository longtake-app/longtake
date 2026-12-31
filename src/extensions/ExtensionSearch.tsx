import { Search } from 'lucide-react'

import { useWords } from '../language/words'
import styles from './ExtensionSearch.module.css'

interface ExtensionSearchProperties {
  text: string
  onChange: (text: string) => void
}

export function ExtensionSearch({ text, onChange }: ExtensionSearchProperties) {
  const { say } = useWords()
  return (
    <label className={styles.search}>
      <Search size={16} />
      <input
        type="search"
        spellCheck={false}
        value={text}
        aria-label={say('discover.search')}
        placeholder={say('discover.search')}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}
