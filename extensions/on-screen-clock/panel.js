const words = {
  en: 'The clock is shown in the top left corner of the video. Press Ctrl+K to show or hide it.',
  th: 'นาฬิกาแสดงที่มุมซ้ายบนของวิดีโอ กด Ctrl+K เพื่อแสดงหรือซ่อน',
}

window.addEventListener('longtake-ready', ({ detail }) => {
  document.getElementById('words').textContent = words[detail.language] ?? words.en
})
