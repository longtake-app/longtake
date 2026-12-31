import styles from './Flag.module.css'

const flags = import.meta.glob<string>('../../node_modules/country-flag-icons/3x2/[A-Z][A-Z].svg', {
  query: '?url',
  import: 'default',
  eager: true,
})

interface FlagProperties {
  /** Two letters, such as "TH". */
  region: string | null
  /** Shown where there is no flag: the short name of the language. */
  code: string | undefined
}

/** A flag stands for a country and not for a language, so the name is always beside it. */
export function Flag({ region, code }: FlagProperties) {
  const address = flags[`../../node_modules/country-flag-icons/3x2/${region}.svg`]
  if (address) return <img className={styles.flag} src={address} alt="" />
  return <span className={styles.letters}>{code?.slice(0, 2).toUpperCase() ?? '?'}</span>
}
