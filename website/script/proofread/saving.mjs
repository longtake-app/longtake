/** While an answer is on its way, the button that sent it says so. Gives back how to end that. */
export function showSaving(button, words) {
  const before = button.textContent
  const wheel = document.createElement('i')
  wheel.className = 'wheel'
  wheel.ariaHidden = 'true'
  button.style.minWidth = `${button.offsetWidth}px`
  button.classList.add('is-saving')
  button.replaceChildren(wheel, words)
  return () => {
    button.style.minWidth = ''
    button.classList.remove('is-saving')
    button.textContent = before
  }
}
