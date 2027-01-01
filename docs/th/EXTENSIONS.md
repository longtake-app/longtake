# ส่วนเสริม

ส่วนเสริมคือโฟลเดอร์ที่มีไฟล์ `extension.json` หรือไฟล์ zip ของโฟลเดอร์นั้น ส่วนเสริมแต่ละรายการเปิด ปิด และถอนการติดตั้งได้

## แหล่งที่มาของส่วนเสริม

| ที่มา                          | รายละเอียด                                                  |
| ---------------------------- | ---------------------------------------------------------- |
| **เลือกดู**                    | ร้านส่วนเสริม ผ่านการตรวจโดยบอตและผู้ดูแล                         |
| **เลือกดู** จาก GitHub         | โปรเจกต์ใดก็ได้ ใช้ release ล่าสุด หรือ commit ล่าสุดหากไม่มี release |
| **ติดตั้งแล้ว** จากไฟล์หรือโฟลเดอร์ | ส่วนเสริมที่เขียนเองหรือได้รับจากผู้อื่น                               |

**ตรวจหาอัปเดต** ทำงานเมื่อกดปุ่ม หรือวันละครั้งหากเปิดไว้ในการตั้งค่า

โปรเจกต์ที่สร้างขึ้นสำหรับ mpv ใช้งานได้เช่นกัน Longtake จะค้นหาไฟล์ `.lua` `.js` `.glsl` `.hook`
และโฟลเดอร์ที่มี `main.lua` หรือ `main.js` หากพบหลายรายการจะให้ผู้ใช้เลือก

หากต้องการเผยแพร่ผ่าน GitHub ให้วาง `extension.json` ไว้ที่ระดับบนสุดของโปรเจกต์แล้วออก release
ผู้ใช้จะติดตั้งได้โดยระบุที่อยู่ของโปรเจกต์

### การเผยแพร่ในร้านส่วนเสริม

ร้านอยู่ในโปรเจกต์ `longtake-app/extensions` มีแม่แบบสำหรับทุกชนิด และใช้ตัวตรวจเดียวกับบอตในเครื่องก่อนส่งได้

```bash
npm run new -- yourname.film-clock panel
npm run check -- yourname.film-clock
```

เมื่อเขียนเสร็จ ให้ทดลองติดตั้งด้วย **จากโฟลเดอร์** แล้วเปิด pull request โดยแนบ `icon.png` (256 x 256)
และภาพหน้าจอ (1280 x 720) ได้ไม่เกินสามภาพ บอตจะแจ้งผลการตรวจภายในไม่กี่นาที จากนั้นผู้ดูแลจะอ่านโค้ด
รายการที่ตรวจอยู่ใน `SECURITY.md` ของโปรเจกต์นั้น

Longtake โหลดรายการเมื่อเปิดหน้า **เลือกดู** หรือตรวจหาอัปเดต ติดตั้งเฉพาะไฟล์ที่ SHA-256 ตรงกับในรายการ
และเก็บรายการล่าสุดไว้ใช้เมื่อไม่มีอินเทอร์เน็ต

หากพบภายหลังว่าส่วนเสริมใดเป็นอันตราย ส่วนเสริมนั้นจะถูกถอนออกจากร้านและติดตั้งไม่ได้อีก
Longtake จะปิดใช้งานในเครื่องที่ติดตั้งไว้เมื่อโหลดรายการครั้งถัดไป

## ชนิดของส่วนเสริม

| ชนิด      | รายละเอียด                        | ขอบเขต                        |
| -------- | -------------------------------- | ----------------------------- |
| `panel`  | เครื่องมือ แสดงเป็นหน้าย่อยข้างวิดีโอ     | เฉพาะสิทธิ์ที่ขอไว้                 |
| `effect` | เอฟเฟกต์ เป็น GLSL shader ของ mpv  | ปรับภาพเท่านั้น                   |
| `script` | สคริปต์ Lua หรือ JavaScript ของ mpv | ทุกอย่างที่โปรแกรมทั่วไปทำได้ในเครื่อง |

สคริปต์มีสิทธิ์เทียบเท่าโปรแกรมทั่วไป ควรติดตั้งเฉพาะจากผู้เขียนที่เชื่อถือได้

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
- `website` `permissions` และ `addresses` ไม่บังคับ

### สิทธิ์ของเครื่องมือ

| สิทธิ์               | รายละเอียด                                                    |
| ----------------- | ------------------------------------------------------------ |
| `readPlayback`    | อ่านชื่อวิดีโอและตำแหน่งที่กำลังเล่น                                   |
| `controlPlayback` | เล่น หยุด เลื่อนเวลา ปรับเสียง และแสดงข้อความ                       |
| `storage`         | บันทึกข้อมูลของตัวเอง                                             |
| `network`         | เชื่อมต่อกับเว็บไซต์ที่ระบุใน `addresses` เช่น `https://example.com`   |
| `overlay`         | แสดงหน้าที่ระบุใน `overlay` ทับบนวิดีโอ                             |
| `commands`        | เพิ่มคำสั่งใน `commands` และกำหนดปุ่มลัดได้                          |
| `queue`           | ดูและแก้คิว และเพิ่มวิดีโอจากเว็บ                                    |
| `subtitles`       | ค้นหาคำบรรยายสำหรับวิดีโอที่เปิดอยู่                                  |
| `engine`          | อ่านและแก้ค่าของ mpv ตามรายการใน `config/extension-engine.json` |

### หน้าที่แสดงทับบนวิดีโอและคำสั่ง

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

`overlay` คือหน้าที่สองซึ่งโปร่งใส มีขนาดเต็มหน้าต่าง อยู่ใต้ปุ่มควบคุม และไม่รับการคลิก
หน้านี้ทำงานตลอดเวลาที่เล่นวิดีโอ ให้เรียก `onCommand` และ `offerSubtitles` จากหน้านี้

ชื่อปุ่มอยู่ใน `config/shortcuts.json` ปุ่มที่ Longtake หรือ `input.conf` ใช้อยู่แล้วจะทำงานตามเดิม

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

`/host/longtake.css` กำหนดให้หน้าของเครื่องมือใช้สีและปุ่มแบบเดียวกับโปรแกรม
เครื่องมือไม่สามารถโหลดสคริปต์ ภาพ หรือฟอนต์จากเว็บไซต์ ให้เก็บไฟล์เหล่านี้ไว้ในโฟลเดอร์ของส่วนเสริม

`extension-host/longtake.d.ts` รวบรวมคำสั่งทั้งหมด พร้อมหน้าที่และสิทธิ์ที่ต้องใช้
เมื่ออ้างอิงไฟล์นี้ โปรแกรมแก้ไขโค้ดจะแนะนำคำสั่งโดยอัตโนมัติ

```js
/// <reference path="longtake.d.ts" />
longtake.onCommand('toggle', () => longtake.showMessage('Hello'))
const brightness = await longtake.engine.read('brightness')
```

`onPlayback` ให้ค่า `title` `file` `position` `duration` `isPaused` `speed` `volume` และ `chapters`
คำสั่งอื่นคืนค่าเป็น promise ซึ่งจะ reject หากไม่มีสิทธิ์ ภาษาที่ผู้ใช้เลือกอยู่ใน `language`
ของเหตุการณ์ `longtake-ready` ของ `window`

ตัวอย่างฉบับสมบูรณ์อยู่ใน `extensions/sleep-timer` `extensions/bookmarks` และ `extensions/on-screen-clock`

## สัญญาอนุญาต

ผู้เขียนเลือกสัญญาอนุญาตได้เอง `extension-host/` และส่วนเสริมที่มากับโปรแกรมใช้ MIT จึงคัดลอกไปใช้ได้
แม้ส่วนเสริมนั้นไม่เปิดเผยโค้ด
