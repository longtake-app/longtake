/** Films one window wherever it lies, also behind all others. */
import { spawn } from 'node:child_process'

import { settings } from './places.mjs'

const LONGEST_WAIT = 12000

export async function film(windowHandle, file, work) {
  const source = `gfxcapture=hwnd=${windowHandle}:capture_cursor=0:max_framerate=60`
  const filter = `${source}:width=-2:height=-2,hwdownload,format=bgra`
  const options = ['-v', 'error', '-y', '-progress', 'pipe:1', '-stats_period', '0.05']
  const picture = ['-c:v', 'h264_nvenc', '-cq', String(settings.quality.raw), '-pix_fmt', 'yuv420p']
  const camera = spawn('ffmpeg', [...options, '-filter_complex', filter, ...picture, file])
  const ended = new Promise((resolve) => camera.once('exit', resolve))
  const began = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      camera.kill()
      reject(new Error('the camera sees nothing'))
    }, LONGEST_WAIT)
    camera.stdout.on('data', (text) => {
      const microseconds = Number(/out_time_us=(\d+)/.exec(text)?.[1] ?? 0)
      if (!microseconds) return
      clearTimeout(timer)
      resolve(Date.now() - microseconds / 1000)
    })
  })
  const now = () => (Date.now() - began) / 1000
  const from = now()
  await work()
  const until = now()
  camera.stdin.write('q')
  await ended
  return { from, until }
}
