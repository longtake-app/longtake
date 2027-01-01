import { MessageSquareWarning } from 'lucide-react'

import interfaceConfiguration from '../../config/interface.json'
import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { openWebsite } from '../extensions/extensionSources'
import { useWords } from '../language/words'

interface Versions {
  program: string
  engine: string | null
  windows: string | null
}

const pages: Record<string, string> = interfaceConfiguration.reportPages
const NOT_KNOWN = 'none'

/** Behind the "#", because a browser keeps that part to itself: the website never gets it. */
const addressOf = (page: string, { program, engine, windows }: Versions) =>
  `${page}#${[program, engine ?? NOT_KNOWN, windows ?? NOT_KNOWN].join('/')}`

export function ReportButton() {
  const { say, language } = useWords()
  const page = pages[language] ?? interfaceConfiguration.reportPages.en
  async function report() {
    await openWebsite(addressOf(page, await shell().invoke<Versions>('report_versions')))
  }
  return (
    <Button icon={MessageSquareWarning} onPress={() => void report()}>
      {say('settings.report')}
    </Button>
  )
}
