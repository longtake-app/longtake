import { QrCode, Smartphone, Tablet, X } from 'lucide-react'
import { useEffect } from 'react'

import { mostPhones } from '../../config/phone.json'
import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import { useWords } from '../language/words'
import { Fold, FoldingRows } from '../movement/Fold'
import { PanelSection } from '../panels/PanelSection'
import { PhoneCodeCard } from './PhoneCodeCard'
import styles from './PhonePanel.module.css'
import { endPhones, hideCode, phoneStore, removePhone, showCode } from './phoneStore'
import { PhoneTour } from './PhoneTour'
import type { Device } from './phoneTypes'

/** The same as between the rows in PhonePanel.module.css. */
const ROW_GAP = 6

const names: Record<Exclude<Device, 'other'>, string> = {
  iphone: 'iPhone',
  ipad: 'iPad',
  android: 'Android',
}

export function PhonePanel() {
  const { say } = useWords()
  const { phones, code, isOpening, hasFailed } = phoneStore.use((store) => store)
  const hasPhones = phones.length > 0
  // The first code comes by itself, and with the panel it goes again.
  useEffect(() => {
    if (phoneStore.read().phones.length === 0) void showCode()
    return () => void hideCode()
  }, [])
  return (
    <PanelSection title={say('phone.connect')} hint={say('phone.hint')}>
      <Fold>{(code || (isOpening && !hasPhones)) && <PhoneCodeCard code={code} />}</Fold>
      <Fold>
        {hasFailed && (
          <p className={styles.problem} role="alert">
            {say('phone.failed')}
          </p>
        )}
      </Fold>
      <div className={styles.list}>
        <FoldingRows rows={phones} keyOf={({ number }) => String(number)} gap={ROW_GAP}>
          {({ number, device, isHere }) => (
            <div className={styles.phone} data-here={isHere}>
              {device === 'ipad' ? <Tablet size={20} /> : <Smartphone size={20} />}
              <span>
                <strong>{device === 'other' ? say('phone.short') : names[device]}</strong>
                <small>{say(isHere ? 'phone.here' : 'phone.away')}</small>
              </span>
              <IconButton
                icon={X}
                size="small"
                side="left"
                label={say('phone.remove')}
                onPress={() => void removePhone(number)}
              />
            </div>
          )}
        </FoldingRows>
      </div>
      <div className={styles.actions}>
        {!code && phones.length < mostPhones && (
          <Button icon={QrCode} isWorking={isOpening} leadsOn onPress={() => void showCode()}>
            {say(hasPhones ? 'phone.another' : 'phone.show')}
          </Button>
        )}
        {hasPhones && (
          <Button look="quiet" onPress={() => void endPhones()}>
            {say('phone.end')}
          </Button>
        )}
      </div>
      <Fold>{!hasPhones && <PhoneTour />}</Fold>
      <p className={styles.note}>{say('phone.trust')}</p>
      <p className={styles.note}>{say('cast.firewall')}</p>
    </PanelSection>
  )
}
