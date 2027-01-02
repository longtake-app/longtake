/** Says beside each language how many of its texts somebody has looked at. */
export async function countChecked(list) {
  const counts = await fetch('/api/translations').then((answer) => (answer.ok ? answer.json() : {}))
  for (const place of list.querySelectorAll('small[data-checked]')) {
    const count = counts[place.dataset.checked]
    if (!count) continue
    const { checked: sentence, total } = list.dataset
    place.textContent = sentence.replace('{count}', count).replace('{total}', total)
  }
}
