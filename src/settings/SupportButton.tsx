import { Heart } from 'lucide-react'

import interfaceConfiguration from '../../config/interface.json'
import { Button } from '../components/Button'
import { openWebsite } from '../extensions/extensionSources'
import { useWords } from '../language/words'

const pages: Record<string, string> = interfaceConfiguration.supportPages

/** Leads to the page of the website where the ways to give are, in the language that it has. */
export function SupportButton() {
  const { say, language } = useWords()
  const page = pages[language] ?? interfaceConfiguration.supportPages.en
  return (
    <Button icon={Heart} onPress={() => void openWebsite(page)}>
      {say('settings.support')}
    </Button>
  )
}
