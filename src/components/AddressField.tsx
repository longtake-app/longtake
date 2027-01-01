import type { LucideIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import styles from './AddressField.module.css'
import { Button } from './Button'

interface AddressFieldProperties {
  label: string
  placeholder: string
  icon: LucideIcon
  buttonText: string
  isWorking?: boolean
  leadsOn?: boolean
  hasFocus?: boolean
  onGive: (address: string) => void
}

/** A line to paste an address into, and the button that does something with it. */
export function AddressField(properties: AddressFieldProperties) {
  const { label, placeholder, icon, buttonText, isWorking, leadsOn, hasFocus } = properties
  const { onGive } = properties
  const [text, setText] = useState('')
  const address = text.trim()
  function give(event?: FormEvent) {
    event?.preventDefault()
    if (address && !isWorking) onGive(address)
  }
  return (
    <form className={styles.row} onSubmit={give}>
      <input
        ref={(field) => {
          if (hasFocus && field && document.activeElement === document.body) field.focus()
        }}
        type="text"
        spellCheck={false}
        value={text}
        aria-label={label}
        placeholder={placeholder}
        onChange={(event) => setText(event.target.value)}
      />
      <Button
        icon={icon}
        isWorking={isWorking}
        leadsOn={leadsOn}
        isDisabled={!address}
        onPress={() => give()}
      >
        {buttonText}
      </Button>
    </form>
  )
}
