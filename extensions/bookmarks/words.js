/** What the pages of this extension say, by the code of the language. */
// eslint-disable-next-line no-unused-vars
const words = {
  en: {
    note: 'Note (optional)',
    add: 'Add',
    none: 'No bookmarks for this video.',
  },
  ar: {
    note: 'ملاحظة (اختياري)',
    add: 'إضافة',
    none: 'لا توجد إشارات مرجعية لهذا الفيديو.',
  },
  bg: {
    note: 'Бележка (по избор)',
    add: 'Добавяне',
    none: 'Няма отметки за това видео.',
  },
  bn: {
    note: 'নোট (ঐচ্ছিক)',
    add: 'যোগ করুন',
    none: 'এই ভিডিওর জন্য কোনো বুকমার্ক নেই।',
  },
  cs: {
    note: 'Poznámka (nepovinné)',
    add: 'Přidat',
    none: 'Pro toto video nejsou žádné záložky.',
  },
  da: {
    note: 'Note (valgfri)',
    add: 'Tilføj',
    none: 'Ingen bogmærker til denne video.',
  },
  de: {
    note: 'Notiz (optional)',
    add: 'Hinzufügen',
    none: 'Keine Lesezeichen für dieses Video.',
  },
  el: {
    note: 'Σημείωση (προαιρετικά)',
    add: 'Προσθήκη',
    none: 'Δεν υπάρχουν σελιδοδείκτες για αυτό το βίντεο.',
  },
  es: {
    note: 'Nota (opcional)',
    add: 'Añadir',
    none: 'No hay marcadores para este vídeo.',
  },
  fa: {
    note: 'یادداشت (اختیاری)',
    add: 'افزودن',
    none: 'برای این ویدئو نشانکی وجود ندارد.',
  },
  fi: {
    note: 'Muistiinpano (valinnainen)',
    add: 'Lisää',
    none: 'Tälle videolle ei ole kirjanmerkkejä.',
  },
  fil: {
    note: 'Tala (opsyonal)',
    add: 'Idagdag',
    none: 'Walang bookmark para sa video na ito.',
  },
  fr: {
    note: 'Note (facultative)',
    add: 'Ajouter',
    none: 'Aucun signet pour cette vidéo.',
  },
  he: {
    note: 'הערה (אופציונלי)',
    add: 'הוספה',
    none: 'אין סימניות לסרטון זה.',
  },
  hi: {
    note: 'नोट (वैकल्पिक)',
    add: 'जोड़ें',
    none: 'इस वीडियो के लिए कोई बुकमार्क नहीं है।',
  },
  hu: {
    note: 'Jegyzet (nem kötelező)',
    add: 'Hozzáadás',
    none: 'Ehhez a videóhoz nincsenek könyvjelzők.',
  },
  id: {
    note: 'Catatan (opsional)',
    add: 'Tambahkan',
    none: 'Tidak ada bookmark untuk video ini.',
  },
  it: {
    note: 'Nota (facoltativa)',
    add: 'Aggiungi',
    none: 'Nessun segnalibro per questo video.',
  },
  ja: {
    note: 'メモ (任意)',
    add: '追加',
    none: 'この動画のブックマークはありません。',
  },
  km: {
    note: 'កំណត់ចំណាំ (មិនតម្រូវ)',
    add: 'បន្ថែម',
    none: 'មិនមានចំណាំសម្រាប់វីដេអូនេះទេ។',
  },
  ko: {
    note: '메모 (선택사항)',
    add: '추가',
    none: '이 동영상의 북마크가 없습니다.',
  },
  lo: {
    note: 'ບັນທຶກຍໍ້ (ບໍ່ບັງຄັບ)',
    add: 'ເພີ່ມ',
    none: 'ບໍ່ມີບຸກມາກສຳລັບວິດີໂອນີ້.',
  },
  ms: {
    note: 'Nota (pilihan)',
    add: 'Tambah',
    none: 'Tiada penanda buku untuk video ini.',
  },
  my: {
    note: 'မှတ်စု (မဖြစ်မနေ မဟုတ်ပါ)',
    add: 'ထည့်ရန်',
    none: 'ဤဗီဒီယိုအတွက် စာညှပ် မရှိပါ။',
  },
  nb: {
    note: 'Notat (valgfritt)',
    add: 'Legg til',
    none: 'Ingen bokmerker for denne videoen.',
  },
  nl: {
    note: 'Notitie (optioneel)',
    add: 'Toevoegen',
    none: 'Geen bladwijzers voor deze video.',
  },
  pl: {
    note: 'Notatka (opcjonalnie)',
    add: 'Dodaj',
    none: 'Brak zakładek dla tego wideo.',
  },
  'pt-BR': {
    note: 'Nota (opcional)',
    add: 'Adicionar',
    none: 'Nenhum marcador para este vídeo.',
  },
  'pt-PT': {
    note: 'Nota (opcional)',
    add: 'Adicionar',
    none: 'Não existem marcadores para este vídeo.',
  },
  ro: {
    note: 'Notă (opțional)',
    add: 'Adăugare',
    none: 'Nu există marcaje pentru acest videoclip.',
  },
  ru: {
    note: 'Заметка (необязательно)',
    add: 'Добавить',
    none: 'Для этого видео нет закладок.',
  },
  sv: {
    note: 'Anteckning (valfritt)',
    add: 'Lägg till',
    none: 'Inga bokmärken för den här videon.',
  },
  th: {
    note: 'บันทึกย่อ (ไม่บังคับ)',
    add: 'เพิ่ม',
    none: 'ไม่มีที่คั่นสำหรับวิดีโอนี้',
  },
  tr: {
    note: 'Not (isteğe bağlı)',
    add: 'Ekle',
    none: 'Bu video için yer işareti yok.',
  },
  uk: {
    note: 'Нотатка (необов’язково)',
    add: 'Додати',
    none: 'Для цього відео немає закладок.',
  },
  vi: {
    note: 'Ghi chú (không bắt buộc)',
    add: 'Thêm',
    none: 'Video này chưa có dấu trang.',
  },
  'zh-Hans': {
    note: '备注（可选）',
    add: '添加',
    none: '此视频没有书签。',
  },
  'zh-Hant': {
    note: '附註（選填）',
    add: '新增',
    none: '此影片沒有書籤。',
  },
}
