window.addEventListener('longtake-ready', ({ detail }) => {
  document.getElementById('words').textContent = (words[detail.language] ?? words.en).hint
})
