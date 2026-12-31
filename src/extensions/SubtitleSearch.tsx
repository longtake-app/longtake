import { Search } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../components/Button'
import { Flag } from '../components/Flag'
import { regionOf } from '../engine/trackFacts'
import { chooseWords, useWords } from '../language/words'
import { extensionStore } from './extensionStore'
import type { Extension } from './extensionTypes'
import styles from './SubtitleSearch.module.css'
import {
  isSubtitleSource,
  searchSubtitles,
  takeSubtitles,
  type FoundSubtitles,
} from './subtitleSources'

/** One button for each extension that knows where subtitles are to be had. */
export function SubtitleSearch() {
  const extensions = extensionStore.use((store) => store.extensions)
  return extensions
    .filter(isSubtitleSource)
    .map((source) => <SourceSearch key={source.identifier} source={source} />)
}

function SourceSearch({ source }: { source: Extension }) {
  const { say, language } = useWords()
  const [found, setFound] = useState<FoundSubtitles[] | null>(null)
  const [isWorking, setIsWorking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const name = chooseWords(source.name, language)

  async function work(task: () => Promise<void>) {
    setIsWorking(true)
    setProblem(null)
    await task().catch((reason: unknown) => setProblem(String(reason)))
    setIsWorking(false)
  }

  return (
    <div className={styles.source}>
      <Button
        icon={Search}
        isDisabled={isWorking}
        onPress={() => void work(async () => setFound(await searchSubtitles(source, language)))}
      >
        {isWorking ? say('found.searching') : say('found.search', { name })}
      </Button>
      {problem && <p role="alert">{`${say('found.failed')}: ${problem}`}</p>}
      {found?.length === 0 && <p>{say('found.none')}</p>}
      {found?.map((each) => (
        <button
          key={each.identifier}
          type="button"
          disabled={isWorking}
          onClick={() => void work(() => takeSubtitles(source, each))}
        >
          <Flag region={regionOf(each.language ?? undefined)} code={each.language ?? undefined} />
          <span>
            {each.title}
            {each.detail && <small>{each.detail}</small>}
          </span>
        </button>
      ))}
    </div>
  )
}
