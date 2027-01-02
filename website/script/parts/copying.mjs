const SHOWN_FOR = 2000

/** A button that holds a command puts it on the clipboard, and says so for a moment. */
export function offerCopy(button) {
  const note = button.querySelector('small')
  const before = note.textContent
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(button.dataset.copy)
    note.textContent = button.dataset.copied
    setTimeout(() => (note.textContent = before), SHOWN_FOR)
  })
}
