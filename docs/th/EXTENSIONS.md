# ส่วนเสริม

ส่วนเสริมคือโฟลเดอร์หนึ่งโฟลเดอร์ หรือไฟล์ zip ของโฟลเดอร์นั้น ข้างในมีไฟล์ `extension.json`
ทุกตัวมีสวิตช์เปิดปิด และถอนออกได้

## มาจากไหนได้บ้าง

| ที่มา                           | คืออะไร                                                   |
| ----------------------------- | -------------------------------------------------------- |
| **เลือกดู**                     | ร้านส่วนเสริม ทุกตัวผ่านทั้งบอตและคนอ่าน และไฟล์ทุกไฟล์ถูกตรวจว่าตรงกัน |
| **เลือกดู** จากโปรเจกต์บน GitHub | โปรเจกต์ใดก็ได้ ใช้รุ่นล่าสุดที่ออก หรือโค้ดล่าสุดถ้ายังไม่เคยออกรุ่น       |
| **ติดตั้งแล้ว** จากไฟล์หรือโฟลเดอร์  | ตัวที่ทำเอง หรือตัวที่มีคนส่งให้                                   |

**ตรวจหาอัปเดต** ทำงานเมื่อกด และวันละครั้งถ้าเปิดไว้ในการตั้งค่า โปรเจกต์ที่ทำไว้ให้ mpv อย่างเดียวก็ใช้ได้
โปรแกรมจะหาไฟล์ `.lua` `.js` `.glsl` และ `.hook` กับโฟลเดอร์ที่มี `main.lua` หรือ `main.js`
ถ้าเจอหลายตัวจะถามว่าต้องการตัวไหน

ถ้าจะเผยแพร่บน GitHub ให้วาง `extension.json` ไว้ที่โฟลเดอร์นอกสุดของโปรเจกต์แล้วออกรุ่น
จากนั้นใครก็ติดตั้งได้ด้วยที่อยู่ของโปรเจกต์

### ลงในร้าน

ร้านเป็นโปรเจกต์แยก ชื่อ `longtake-app/extensions` มีแม่แบบของแต่ละชนิด และมีตัวตรวจแบบเดียวกับที่บอตใช้

```bash
npm run new -- yourname.film-clock panel
npm run check -- yourname.film-clock
```

เขียนเสร็จแล้วลองด้วย **จากโฟลเดอร์** แล้วส่งเข้ามาเป็น pull request ใส่ `icon.png` ขนาด 256 x 256
และภาพขนาด 1280 x 720 ได้ไม่เกินสามภาพ บอตจะตอบภายในไม่กี่นาทีว่าพบอะไรบ้าง จากนั้นมีคนอ่านโค้ด
รายละเอียดการตรวจอยู่ในหน้าของตัวเอง (`SECURITY.md` ในโปรเจกต์นั้น)

โปรแกรมดึงรายการเมื่อเปิดหน้า **เลือกดู** หรือตรวจหาอัปเดต และรับเฉพาะไฟล์ที่ SHA-256 ตรงกับในรายการ
รายการล่าสุดถูกเก็บไว้ใช้ตอนไม่มีอินเทอร์เน็ต ถ้าพบทีหลังว่าส่วนเสริมตัวไหนอันตราย ตัวนั้นจะถูกถอนออก
ติดตั้งเพิ่มไม่ได้ และโปรแกรมจะปิดในเครื่องที่ติดตั้งไว้เมื่ออ่านรายการครั้งถัดไป

## ส่วนเสริมสามชนิด

| ชนิด      | คืออะไร                           | ทำอะไรได้                               |
| -------- | -------------------------------- | -------------------------------------- |
| `panel`  | แผง หน้าเล็กๆ ข้างวิดีโอ              | เฉพาะสิ่งที่ขอสิทธิ์ไว้                        |
| `effect` | เอฟเฟกต์ เป็น GLSL shader ของ mpv  | ปรับเปลี่ยนภาพเท่านั้น                       |
| `script` | สคริปต์ Lua หรือ JavaScript ของ mpv | ทุกอย่างที่โปรแกรมหนึ่งทำได้ในคอมพิวเตอร์เครื่องนี้ |

สคริปต์มีอำนาจเท่ากับโปรแกรมหนึ่งตัว ติดตั้งเฉพาะของผู้พัฒนาที่ไว้ใจได้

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

- `identifier` ใช้ตัวอักษรอังกฤษ ตัวเลข `.` `-` และ `_` ตั้งแล้วห้ามเปลี่ยน รุ่นใหม่ใช้ชื่อเดิม
- `files` คือหน้าของแผง หรือไฟล์ที่ mpv โหลดสำหรับเอฟเฟกต์และสคริปต์
- `website` `permissions` และ `addresses` ไม่ใส่ก็ได้

### สิทธิ์ของแผง

| สิทธิ์               | ทำอะไรได้                                                     |
| ----------------- | ------------------------------------------------------------ |
| `readPlayback`    | ดูว่ากำลังเล่นอะไรและถึงตรงไหน                                    |
| `controlPlayback` | เล่น หยุดชั่วคราว ข้าม ปรับเสียง และแสดงข้อความ                      |
| `storage`         | จำข้อมูลของตัวเอง                                               |
| `network`         | เชื่อมต่อที่อยู่ใน `addresses` เช่น `https://example.com` และที่อื่นไม่ได้ |
| `overlay`         | แสดงหน้าที่ระบุใน `overlay` ทับบนวิดีโอ                             |
| `commands`        | เพิ่มคำสั่งใน `commands` แต่ละคำสั่งมีแป้นพิมพ์ลัดได้                     |
| `queue`           | ดูและแก้ไขคิว และเพิ่มที่อยู่เว็บเข้าคิว                                 |
| `subtitles`       | ให้บริการคำบรรยายของวิดีโอที่เปิดอยู่                                 |
| `engine`          | อ่านและตั้งค่าของ mpv ตามที่มีใน `config/extension-engine.json`     |

### ทับบนวิดีโอ และคำสั่ง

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

`overlay` เป็นหน้าที่สอง ใหญ่เท่าหน้าต่างและโปร่งใส อยู่ใต้ปุ่มควบคุม และไม่รับเมาส์ หน้านี้อยู่ตลอดเวลาที่เล่นวิดีโอ
จึงเหมาะจะเรียก `onCommand` และ `offerSubtitles` จากที่นี่ ชื่อปุ่มใช้แบบเดียวกับใน `config/shortcuts.json`
ถ้าซ้ำกัน ปุ่มของโปรแกรมและของ `input.conf` จะทำงานก่อน

### ไอคอน

`alarm-clock` `audio-lines` `bell` `blocks` `bookmark` `brush` `calendar-days` `captions` `clock`
`cloud` `download` `file-code` `film` `flame` `gauge` `globe` `heart` `images` `keyboard` `languages`
`layout-panel-top` `library` `list-plus` `message-circle` `mic` `moon` `music` `notebook-pen`
`palette` `scan-eye` `scissors` `search` `sparkles` `star` `sun` `timer` `trophy` `users` `wand`
`waves`

## ตัวอย่างแผง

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

`/host/longtake.css` ให้สีและรูปทรงแบบเดียวกับโปรแกรม โหลดอะไรจากที่อื่นไม่ได้
สคริปต์ ภาพ และฟอนต์ทุกไฟล์ต้องอยู่ในโฟลเดอร์ของส่วนเสริม

`extension-host/longtake.d.ts` มีทุกคำสั่งที่เรียกได้ พร้อมความหมายและสิทธิ์ที่ต้องใช้
ให้โปรแกรมแก้โค้ดอ่านไฟล์นี้ แล้วจะเติมคำสั่งให้ตอนพิมพ์

```js
/// <reference path="longtake.d.ts" />
longtake.onCommand('toggle', () => longtake.showMessage('Hello'))
const brightness = await longtake.engine.read('brightness')
```

`onPlayback` ให้ค่า `title` `file` `position` `duration` `isPaused` `speed` `volume` และ `chapters`
คำสั่งอื่นคืนค่าเป็น promise ซึ่งจะล้มเหลวถ้าไม่ได้รับสิทธิ์ ส่วนเหตุการณ์ `longtake-ready` บน `window` บอกภาษาใน `language`

ดูตัวอย่างฉบับเต็มได้ที่ `extensions/sleep-timer` `extensions/bookmarks` และ `extensions/on-screen-clock`

## สัญญาอนุญาตของส่วนเสริม

เลือกเองได้ `extension-host/` และส่วนเสริมที่มากับ Longtake ใช้สัญญาอนุญาต MIT จึงคัดลอกไปใช้ได้
รวมถึงในส่วนเสริมที่ไม่เปิดเผยโค้ด
