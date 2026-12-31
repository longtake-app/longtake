import { Button } from '../components/Button'
import { joinNames } from '../components/joinNames'
import { setupStore } from './setupStore'
import type { Kind, Progress } from './setupTypes'
import { useSetupWords, type SaySetup } from './setupWords'
import { megabytes } from './shares'
import { addsEngine, cancel } from './work'
import styles from './WorkPage.module.css'

/** The number, what is being done, and how far mpv is when it is fetched as well. */
export function WorkPage() {
  const say = useSetupWords()
  const shown = setupStore.use((state) => state.shown)
  const progress = setupStore.use((state) => state.progress)
  const kind = setupStore.use((state) => state.kind)
  const isCancelling = setupStore.use((state) => state.isCancelling)
  // Half a repair or half a removal would leave a program that does not start.
  const isCancellable = (kind === 'install' || kind === 'update') && !isCancelling && shown < 1
  const words = isCancelling
    ? say(kind === 'update' ? 'work.goingBack' : 'work.undoing')
    : describe(say, kind, progress)
  const isFetching = !isCancelling && progress?.step === 'engineFetching'
  return (
    <>
      <strong className={styles.number}>{Math.round(shown * 100)}%</strong>
      <p className={styles.words} aria-live="polite">
        <span key={words}>{words}</span>
        {isFetching && progress.whole > 0 && (
          <span className={styles.bytes}>
            {megabytes(progress.fetched)} / {megabytes(progress.whole)} MB
          </span>
        )}
      </p>
      {addsEngine() && <EngineLine progress={isCancelling ? null : progress} />}
      <div className={styles.cancel} data-hidden={!isCancellable}>
        <Button onPress={cancel} isDisabled={!isCancellable}>
          {say('work.cancel')}
        </Button>
      </div>
    </>
  )
}

function describe(say: SaySetup, kind: Kind, progress: Progress | null): string {
  const step = progress?.step
  if (step === 'engineAdding' || step === 'engineFetching') return say(`work.${step}`)
  const isKnown = step === 'copying' || step === 'finishing'
  return say(`work.${kind}.${isKnown ? step : 'preparing'}`)
}

function EngineLine({ progress }: { progress: Progress | null }) {
  const isAdding = progress?.step === 'engineAdding'
  const isShown = isAdding || progress?.step === 'engineFetching'
  const share = isAdding ? 1 : isShown ? progress.share : 0
  return (
    <div className={joinNames(styles.engine, isShown && styles.shown)} data-waits={isAdding}>
      <i style={{ transform: `scaleX(${share})` }} />
    </div>
  )
}
