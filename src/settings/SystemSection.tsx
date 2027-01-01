import { Keyboard } from 'lucide-react'

import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { PanelSection } from '../panels/PanelSection'
import { viewStore } from '../window/viewStore'
import { DefaultPlayer } from './DefaultPlayer'
import { LanguageChoice } from './LanguageChoice'
import { Licences } from './Licences'
import { programStore } from './programStore'
import { ReportButton } from './ReportButton'
import { SupportButton } from './SupportButton'
import { UpdateSection } from './UpdateSection'

/** The program itself: its language, its place in Windows and its versions. */
export function SystemSection() {
  const { say } = useWords()
  const version = programStore.use((program) => program.version)
  return (
    <>
      <PanelSection title={say('settings.language')}>
        <LanguageChoice />
      </PanelSection>
      <DefaultPlayer />
      <UpdateSection />
      <PanelSection title={say('settings.version', { version })}>
        <Button icon={Keyboard} onPress={() => viewStore.change({ showsShortcuts: true })}>
          {say('shortcuts.title')}
        </Button>
        <ReportButton />
        <SupportButton />
        <Licences />
      </PanelSection>
    </>
  )
}
