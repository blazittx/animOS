import type { Effect } from './effects'
import { decodeGif } from './gif'
export { effects, type Effect } from './effects'
export { decodeGif }

type MediaClip = {
  id: string
  name: string
  duration: number
} & ({ video: HTMLVideoElement } | ReturnType<typeof decodeGif>)

export type Clip = Effect | MediaClip

export type Settings = {
  color: string
  intensity: number
  speed: number
  loop: boolean
  gifScale: number
}

export function render(ctx: CanvasRenderingContext2D, clip: Clip, time: number, settings: Settings) {
  ctx.save()
  const scale = ctx.canvas.width / 480
  ctx.scale(scale, scale)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 480, 480)
  ctx.translate(240, 240)
  if ('draw' in clip) {
    clip.draw(ctx, time / clip.duration * Math.PI * 2, settings.color, settings.intensity)
  } else {
    const source = 'video' in clip ? clip.video : clip.gif(time)
    const width = 'videoWidth' in source ? source.videoWidth : source.width
    const height = 'videoHeight' in source ? source.videoHeight : source.height
    const zoom = 'gif' in clip ? settings.gifScale : 1
    const factor = 480 * zoom / Math.min(width, height)
    ctx.scale(factor, factor)
    ctx.drawImage(source, -width / 2, -height / 2)
  }
  ctx.restore()
}

export class Player {
  private ctx: CanvasRenderingContext2D
  private clip!: Clip
  private settings!: Settings
  private playing = false
  private time = 0
  private last = 0
  private frame = 0
  private previous?: HTMLCanvasElement
  private changedAt = 0
  private frames = 0
  private sampledAt = 0
  private fps = 0
  private reportedAt = 0

  constructor(canvas: HTMLCanvasElement, private report: (time: number, fps: number, playing: boolean) => void) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
  }

  update(clip: Clip, settings: Settings, playing: boolean, size: number) {
    const canvas = this.ctx.canvas
    if (this.clip !== clip) {
      if (this.clip) {
        this.previous = document.createElement('canvas')
        this.previous.width = this.previous.height = canvas.width
        this.previous.getContext('2d')!.drawImage(canvas, 0, 0)
        this.changedAt = performance.now()
        if ('video' in this.clip) {
          this.clip.video.onseeked = null
          this.clip.video.pause()
        }
      }
      this.clip = clip
      this.seek(0)
    }
    if (canvas.width !== size) canvas.width = canvas.height = size
    this.settings = settings
    if ('video' in clip) {
      const v = clip.video
      v.loop = settings.loop
      v.playbackRate = settings.speed
      v.onseeked = this.requestFrame
      if (playing && v.paused) v.play().catch(error => {
        if (error.name !== 'AbortError' && clip === this.clip) this.playing = false
      })
      if (!playing) v.pause()
    }
    if (playing && !this.playing) {
      if (this.time >= clip.duration) this.seek(0)
      this.sampledAt = this.last = performance.now()
      this.frames = 0
    }
    this.playing = playing
    this.reportedAt = 0
    this.requestFrame()
  }

  seek(time: number) {
    this.time = time
    this.last = performance.now()
    if ('video' in this.clip) this.clip.video.currentTime = time
    this.reportedAt = 0
    this.requestFrame()
  }

  private requestFrame = () => {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.frame = 0
    const { clip, settings, ctx } = this
    if ('video' in clip) {
      this.time = clip.video.currentTime
      if (clip.video.ended) this.playing = false
    } else if (this.playing) {
      this.time += Math.max(0, now - this.last) / 1000 * settings.speed
      if (this.time >= clip.duration) {
        if (settings.loop) this.time %= clip.duration
        else {
          this.time = clip.duration
          this.playing = false
        }
      }
    }
    this.last = now
    render(ctx, clip, this.time, settings)
    if (this.previous) {
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, now - this.changedAt) / 350)
      ctx.drawImage(this.previous, 0, 0, ctx.canvas.width, ctx.canvas.height)
      if (!ctx.globalAlpha) this.previous = undefined
      ctx.globalAlpha = 1
    }
    this.frames++
    if (now - this.sampledAt >= 1000) {
      this.fps = Math.round(this.frames * 1000 / (now - this.sampledAt))
      this.sampledAt = now
      this.frames = 0
    }
    if (!this.playing || now - this.reportedAt >= 60) {
      this.report(this.time, this.playing ? this.fps : 0, this.playing)
      this.reportedAt = now
    }
    if (this.playing || this.previous) this.requestFrame()
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    if ('video' in this.clip) {
      this.clip.video.pause()
      this.clip.video.onseeked = null
    }
  }
}
