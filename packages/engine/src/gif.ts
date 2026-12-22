import { GifReader } from 'omggif'

export function decodeGif(bytes: Uint8Array) {
  const reader = new GifReader(bytes)
  const { width, height } = reader
  if (!reader.numFrames() || width * height > 16_777_216) throw new Error('Invalid or oversized GIF')

  let duration = 0
  const ends = Array.from({ length: reader.numFrames() }, (_, i) => {
    const { delay, x, y, width: w, height: h } = reader.frameInfo(i)
    if (x + w > width || y + h > height) throw new Error('Invalid GIF frame')
    duration += delay < 2 ? 10 : delay // Centiseconds; match browser timing for very short delays.
    return duration / 100
  })

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(width, height)
  const pixels = image.data
  let current = -1

  function gif(time: number) {
    // Frames can be partial updates, so rebuild from the start on backward seeks.
    if (time < ends[current - 1]) {
      pixels.fill(0)
      current = -1
    }
    while (current < ends.length - 1 && (current < 0 || time >= ends[current])) {
      const { disposal, x, y, width: w, height: h } = reader.frameInfo(++current)
      const visible = current === ends.length - 1 || time < ends[current]
      const previous = disposal === 3 ? pixels.slice() : null
      reader.decodeAndBlitFrameRGBA(current, pixels)
      if (visible) ctx.putImageData(image, 0, 0)

      // Keep the displayed canvas intact and prepare the buffer for the next frame.
      if (previous) pixels.set(previous)
      if (disposal === 2) {
        for (let row = y; row < y + h; row++) {
          const offset = (row * width + x) * 4
          pixels.fill(0, offset, offset + w * 4)
        }
      }
    }
    return canvas
  }

  // The entire rectangle fits when its diagonal equals the circle's diameter.
  const fitScale = Math.min(width, height) / Math.hypot(width, height)
  return { duration: duration / 100, gif, fitScale }
}
