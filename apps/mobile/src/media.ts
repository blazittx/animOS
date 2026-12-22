import { decodeGif, effects, render, type Clip, type Settings } from '@animos/engine'
import { createStore, del, set, values } from 'idb-keyval'

export const defaults = (clip: Clip): Settings => ({
  color: 'color' in clip ? clip.color : '#ffffff', intensity: 1, speed: 1, loop: true, gifScale: 1,
})

export type Item = Pick<Clip, 'id' | 'name' | 'duration'> & {
  poster: string
  kind: 'Built-in' | 'GIF' | 'Video'
  file?: File
}

function item(clip: Clip, file?: File): Item {
  const { id, name, duration } = clip
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 224
  render(canvas.getContext('2d')!, clip, duration * 0.14, defaults(clip))
  return { id, name, duration, file, poster: canvas.toDataURL('image/jpeg', 0.9),
    kind: 'draw' in clip ? 'Built-in' : 'video' in clip ? 'Video' : 'GIF' }
}

// Keep files and still previews in the library. Only the current clip needs a decoder.
const store = createStore('animos', 'media')
export const builtins = effects.map(clip => item(clip))
export const loadImports = () => values<Item>(store).then(items => items.reverse())
export const removeImport = (id: string) => del(id, store)

export async function openClip({ id, name, file }: Pick<Item, 'id' | 'name' | 'file'>): Promise<Clip> {
  if (!file) return effects.find(effect => effect.id === id)!
  if (file.type === 'image/gif' || /\.gif$/i.test(name)) {
    return { id, name, ...decodeGif(new Uint8Array(await file.arrayBuffer())) }
  }
  const video = document.createElement('video')
  video.muted = video.playsInline = true
  video.preload = 'auto'
  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => {
      if (Number.isFinite(video.duration) && video.duration > 0 && video.videoWidth) resolve()
      else reject()
    }
    video.onerror = () => reject()
    video.src = URL.createObjectURL(file)
  }).catch(() => {
    URL.revokeObjectURL(video.src)
    throw new Error('Unsupported video')
  })
  return { id, name, video, duration: video.duration }
}

export function release(clip: Clip) {
  if ('video' in clip) URL.revokeObjectURL(clip.video.src)
}

export async function addImport(file: File) {
  const clip = await openClip({ file, id: `media-${Date.now()}`, name: file.name })
  const entry = item(clip, file)
  try {
    await set(clip.id, entry, store)
  } catch {
    release(clip)
    throw new Error('Could not save this file. Check available storage.')
  }
  return { clip, entry }
}
