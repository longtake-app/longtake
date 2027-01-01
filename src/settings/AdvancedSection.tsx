import { EngineSection } from './EngineSection'
import { ReleaseChannel } from './ReleaseChannel'
import { ResetSection } from './ResetSection'

/** Nobody needs to come here: it is for those who know mpv, or want to try what is new. */
export function AdvancedSection() {
  return (
    <>
      <EngineSection />
      <ReleaseChannel />
      <ResetSection />
    </>
  )
}
