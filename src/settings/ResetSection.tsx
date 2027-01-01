import { RotateCcw } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { PanelSection } from '../panels/PanelSection'
import { resetSettings } from './resetSettings'

/** Asks in its own place, as removing an extension does: the second press does it. */
export function ResetSection() {
  const { say } = useWords()
  const [isAsking, setIsAsking] = useState(false)
  const [isWorking, setIsWorking] = useState(false)
  async function reset() {
    setIsWorking(true)
    await resetSettings().finally(() => setIsWorking(false))
    setIsAsking(false)
  }
  return (
    <PanelSection title={say('settings.reset')} hint={say('settings.resetHint')}>
      <span onPointerLeave={() => setIsAsking(false)}>
        <Button
          icon={RotateCcw}
          look={isAsking ? 'danger' : 'usual'}
          isWorking={isWorking}
          onPress={() => (isAsking ? void reset() : setIsAsking(true))}
        >
          {say(isAsking ? 'settings.resetSure' : 'picture.reset')}
        </Button>
      </span>
    </PanelSection>
  )
}
