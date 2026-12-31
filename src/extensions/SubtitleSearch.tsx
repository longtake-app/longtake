import { Search } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../components/Button'
import { Flag } from '../components/Flag'
import { regionOf } from '../engine/trackFacts'
import { chooseWords, useWords } from '../language/words'
import { Fold, FoldingRows } from '../movement/Fold'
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

/** The same as between the rows in SubtitleSearch.module.css. */
const ROW_GAP = 4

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
        isWorking={isWorking}
        onPress={() => void work(async () => setFound(await searchSubtitles(source, language)))}
      >
        {isWorking ? say('found.searching') : say('found.search', { name })}
      </Button>
      <Fold gap={ROW_GAP}>
        {problem && <p role="alert">{`${say('found.failed')}: ${problem}`}</p>}
      </Fold>
      <Fold gap={ROW_GAP}>{found?.length === 0 && <p>{say('found.none')}</p>}</Fold>
      <FoldingRows rows={found ?? []} keyOf={({ identifier }) => identifier} gap={ROW_GAP}>
        {(each) => (
          <button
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
        )}
      </FoldingRows>
    </div>
  )
}
