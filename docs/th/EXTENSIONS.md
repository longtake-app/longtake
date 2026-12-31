# ส่วนเสริม

ส่วนเสริมคือโฟลเดอร์ที่มีไฟล์ `extension.json` อยู่ข้างใน จะบีบเป็น zip ก็ได้ แต่ละตัวเปิดปิดหรือถอนการติดตั้งได้

## หาส่วนเสริมได้จากไหน

| ที่มา                          | รายละเอียด                                          |
| ---------------------------- | -------------------------------------------------- |
| **เลือกดู**                    | ร้านส่วนเสริม มีทั้งบอตและคนอ่านโค้ดแล้ว                    |
| **เลือกดู** จาก GitHub         | โปรเจกต์ไหนก็ได้ ใช้ release ล่าสุด ถ้าไม่มีก็ใช้ commit ล่าสุด |
| **ติดตั้งแล้ว** จากไฟล์หรือโฟลเดอร์ | ตัวที่เขียนเอง หรือตัวที่มีคนส่งให้                           |

**ตรวจหาอัปเดต** จะตรวจเมื่อกด หรือวันละครั้งถ้าเปิดไว้ในการตั้งค่า

โปรเจกต์ที่ทำไว้ให้ mpv ก็ใช้ได้ Longtake จะหาไฟล์ `.lua` `.js` `.glsl` `.hook`
และโฟลเดอร์ที่มี `main.lua` หรือ `main.js` ถ้าเจอหลายตัวจะถามว่าจะเอาตัวไหน

ถ้าอยากแจกผ่าน GitHub ให้วาง `extension.json` ไว้ชั้นนอกสุดของโปรเจกต์แล้วออก release
คนอื่นใส่ที่อยู่ของโปรเจกต์ก็ติดตั้งได้เลย

### ลงในร้านส่วนเสริม

ร้านอยู่ในโปรเจกต์ `longtake-app/extensions` มีแม่แบบให้ทุกชนิด และรันตัวตรวจเดียวกับบอตในเครื่องก่อนได้

```bash
npm run new -- yourname.film-clock panel
npm run check -- yourname.film-clock
```

เขียนเสร็จแล้วลองติดตั้งด้วย **จากโฟลเดอร์** แล้วเปิด pull request จะใส่ `icon.png` (256 x 256)
กับภาพหน้าจอ (1280 x 720) ไม่เกินสามภาพก็ได้ บอตจะตอบในไม่กี่นาทีว่าเจออะไรบ้าง จากนั้นผู้ดูแลจะอ่านโค้ด
เราตรวจอะไรบ้างดูได้ใน `SECURITY.md` ของโปรเจกต์นั้น

Longtake โหลดรายการตอนเปิดหน้า **เลือกดู** หรือตรวจหาอัปเดต ติดตั้งเฉพาะไฟล์ที่ SHA-256 ตรงกับในรายการ
และเก็บรายการล่าสุดไว้ใช้ตอนไม่มีอินเทอร์เน็ต

ถ้ามารู้ทีหลังว่าส่วนเสริมตัวไหนอันตราย เราจะถอนออกจากร้าน หลังจากนั้นจะติดตั้งไม่ได้อีก
ส่วนเครื่องที่ติดตั้งไปแล้ว Longtake จะปิดตัวนั้นให้ตอนโหลดรายการครั้งถัดไป

## ส่วนเสริมมีสามชนิด

| ชนิด      | คืออะไร                           | ทำอะไรได้                      |
| -------- | -------------------------------- | ----------------------------- |
| `panel`  | เครื่องมือ เป็นหน้าเล็กๆ ข้างวิดีโอ       | แค่ที่ขอสิทธิ์ไว้                    |
| `effect` | เอฟเฟกต์ เป็น GLSL shader ของ mpv  | ปรับภาพได้อย่างเดียว              |
| `script` | สคริปต์ Lua หรือ JavaScript ของ mpv | ทุกอย่างที่โปรแกรมทั่วไปทำในเครื่องได้ |

ให้คิดว่าสคริปต์คือโปรแกรมตัวหนึ่ง ถ้าไม่ไว้ใจคนเขียนก็อย่าติดตั้ง

## extension.json

```json
{
  "identifier": "example.clock",
  "version": "1.0.0",
  "kind": "panel",
  "name": { "en": "Clock", "th": "นาฬิกา" },
  "description": { "en": "Shows when the film ends.", "th": "บอกเวลาที่หนังจบ" },
  "author": "Your name",
  "icon": "clock",
  "website": "https://example.com",
  "permissions": ["readPlayback"],
  "files": ["index.html"]
}
```

- `identifier` ใช้ตัวอักษรอังกฤษ ตัวเลข `.` `-` และ `_` ทุกเวอร์ชันต้องใช้ชื่อเดิม
- `files` คือหน้าของเครื่องมือ หรือไฟล์ที่ให้ mpv โหลดถ้าเป็นเอฟเฟกต์หรือสคริปต์
- `website` `permissions` และ `addresses` จะไม่ใส่ก็ได้

### สิทธิ์ของเครื่องมือ

| สิทธิ์               | ทำอะไรได้                                                     |
| ----------------- | ------------------------------------------------------------ |
| `readPlayback`    | ดูว่ากำลังเล่นอะไร ถึงนาทีไหนแล้ว                                   |
| `controlPlayback` | เล่น หยุด เลื่อนเวลา ปรับเสียง และแสดงข้อความ                       |
| `storage`         | บันทึกข้อมูลของตัวเอง                                             |
| `network`         | ต่อไปยังเว็บที่ระบุใน `addresses` เช่น `https://example.com`        |
| `overlay`         | แสดงหน้าที่ระบุใน `overlay` ทับบนวิดีโอ                             |
| `commands`        | เพิ่มคำสั่งใน `commands` จะตั้งปุ่มลัดด้วยก็ได้                          |
| `queue`           | ดูและแก้คิว และเพิ่มวิดีโอจากเว็บ                                    |
| `subtitles`       | หาคำบรรยายให้วิดีโอที่เปิดอยู่                                       |
| `engine`          | อ่านและแก้ค่าของ mpv ตามรายการใน `config/extension-engine.json` |

### หน้าที่ทับบนวิดีโอ และคำสั่ง

```json
{
  "permissions": ["readPlayback", "overlay", "commands"],
  "files": ["index.html"],
  "overlay": "overlay.html",
  "commands": [
    {
      "identifier": "toggle",
      "name": { "en": "Show or hide" },
      "icon": "clock",
      "key": "Ctrl+KeyK"
    }
  ]
}
```

`overlay` คือหน้าที่สอง ใหญ่เต็มหน้าต่าง โปร่งใส อยู่ใต้ปุ่มควบคุม และคลิกไม่ได้
หน้านี้โหลดค้างไว้ตลอดตอนเล่นวิดีโอ ให้เรียก `onCommand` กับ `offerSubtitles` จากหน้านี้

ชื่อปุ่มดูได้จาก `config/shortcuts.json` ถ้าปุ่มไหน Longtake หรือ `input.conf` ใช้อยู่แล้ว จะทำงานตามของเดิม

### ไอคอน

`alarm-clock` `audio-lines` `bell` `blocks` `bookmark` `brush` `calendar-days` `captions` `clock`
`cloud` `download` `file-code` `film` `flame` `gauge` `globe` `heart` `images` `keyboard` `languages`
`layout-panel-top` `library` `list-plus` `message-circle` `mic` `moon` `music` `notebook-pen`
`palette` `scan-eye` `scissors` `search` `sparkles` `star` `sun` `timer` `trophy` `users` `wand`
`waves`

## ตัวอย่างเครื่องมือ

```html
<!doctype html>
<link rel="stylesheet" href="/host/longtake.css" />
<script src="/host/longtake.js"></script>
<p id="end"></p>
<script src="clock.js"></script>
```

```js
longtake.onPlayback(({ position, duration, speed }) => {
  const end = new Date(Date.now() + ((duration - position) / speed) * 1000)
  document.querySelector('#end').textContent = end.toLocaleTimeString()
})
```

`/host/longtake.css` ทำให้หน้าของเครื่องมือใช้สีและปุ่มแบบเดียวกับโปรแกรม
เครื่องมือโหลดสคริปต์ ภาพ หรือฟอนต์จากเว็บไม่ได้ ให้ใส่ไว้ในโฟลเดอร์ของส่วนเสริม

`extension-host/longtake.d.ts` มีคำสั่งทั้งหมด บอกว่าทำอะไรและต้องใช้สิทธิ์ไหน
ถ้าอ้างถึงไฟล์นี้ไว้ โปรแกรมแก้โค้ดจะช่วยเติมคำสั่งให้

```js
/// <reference path="longtake.d.ts" />
longtake.onCommand('toggle', () => longtake.showMessage('Hello'))
const brightness = await longtake.engine.read('brightness')
```

`onPlayback` ให้ค่า `title` `file` `position` `duration` `isPaused` `speed` `volume` และ `chapters`
คำสั่งอื่นคืนค่าเป็น promise ถ้าไม่มีสิทธิ์จะ reject ส่วนภาษาที่ผู้ใช้เลือกดูได้จาก `language`
ในเหตุการณ์ `longtake-ready` ของ `window`

ถ้าอยากดูตัวเต็ม มีตัวอย่างอยู่ใน `extensions/sleep-timer` `extensions/bookmarks` และ `extensions/on-screen-clock`

## สัญญาอนุญาต

เลือกใช้แบบไหนก็ได้ `extension-host/` กับส่วนเสริมที่มากับโปรแกรมใช้ MIT จึงคัดลอกไปใช้ได้
แม้ส่วนเสริมที่เขียนจะไม่เปิดโค้ด
