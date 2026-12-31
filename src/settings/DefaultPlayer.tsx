import { ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'

import { shell } from '../bridge/shell'
import { Button } from '../components/Button'
import { useWords } from '../language/words'
import { PanelSection } from '../panels/PanelSection'

interface FileKindOwner {
  ending: string
  isOurs: boolean
}

/** Windows lets only the person choose, so this leads to the page where they can. */
export function DefaultPlayer() {
  const { say } = useWords()
  const [owners, setOwners] = useState<FileKindOwner[]>([])
  useEffect(() => {
    const read = () =>
      void shell()
        .invoke<FileKindOwner[]>('default_player_read')
        .then(setOwners, () => undefined)
    read()
    // They come back from the settings of Windows, where they may have chosen.
    window.addEventListener('focus', read)
    return () => window.removeEventListener('focus', read)
  }, [])
  const ours = owners.filter((owner) => owner.isOurs).map((owner) => owner.ending)
  const state = say('default.now', { endings: ours.join(', ') })
  return (
    <PanelSection title={say('default.title')} hint={ours.length > 0 ? state : say('default.hint')}>
      <Button icon={ExternalLink} onPress={() => void shell().invoke('default_player_offer')}>
        {say('default.choose')}
      </Button>
    </PanelSection>
  )
}
