import { Check, ExternalLink } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { shell } from '../bridge/shell'
import { isMac } from '../bridge/system'
import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { PanelSection } from '../panels/PanelSection'

/** A Mac makes the change by itself, a moment after it was asked. */
const CHANGE_MILLISECONDS = 1000

interface FileKindOwner {
  ending: string
  isOurs: boolean
}

/** Windows lets only the person choose, so this leads to the page where they can. A Mac does it. */
export function DefaultPlayer() {
  const { say } = useWords()
  const [owners, setOwners] = useState<FileKindOwner[]>([])
  const read = useCallback(() => {
    const answer = shell().invoke<FileKindOwner[]>('default_player_read')
    void answer.then(setOwners, () => undefined)
  }, [])
  useEffect(() => {
    read()
    // They come back from the settings of Windows, where they may have chosen.
    window.addEventListener('focus', read)
    return () => window.removeEventListener('focus', read)
  }, [read])
  const offer = () => {
    void shell().invoke('default_player_offer')
    if (isMac()) setTimeout(read, CHANGE_MILLISECONDS)
  }
  const ours = owners.filter((owner) => owner.isOurs).map((owner) => owner.ending)
  const state = say('default.now', { endings: ours.join(', ') })
  return (
    <PanelSection title={say('default.title')} hint={ours.length > 0 ? state : say('default.hint')}>
      <Button icon={isMac() ? Check : ExternalLink} onPress={offer}>
        {say('default.choose')}
      </Button>
    </PanelSection>
  )
}
