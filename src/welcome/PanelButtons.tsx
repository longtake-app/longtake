import { Blocks, Settings, Smartphone } from 'lucide-react'

import { IconButton } from '../components/IconButton'
import { useWords } from '../language/words'
import { togglePanel } from '../window/viewStore'

/** What can be opened without a film, and before there is an mpv too. */
export function PanelButtons() {
  const { say } = useWords()
  return (
    <>
      <IconButton
        icon={Smartphone}
        label={say('phone.title')}
        onPress={() => togglePanel('phone')}
      />
      <IconButton
        icon={Blocks}
        label={say('control.extensions')}
        onPress={() => togglePanel('extensions')}
      />
      <IconButton
        icon={Settings}
        label={say('control.settings')}
        onPress={() => togglePanel('settings')}
      />
    </>
  )
}
