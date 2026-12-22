import { useState } from 'react'
import { Check, Heart, RotateCcw, Trash2 } from 'lucide-react'
import type { Clip, Settings } from '@animos/engine'
import { defaults, type Item } from './media'

export function timestamp(seconds: number, duration = seconds) {
  if (duration < 1) return `${seconds.toFixed(2)}s`
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2, '0')).join(':')
}

export function Favorite({ item, liked, toggle }: { item: Item; liked: boolean; toggle: () => void }) {
  return <button className="icon" aria-label={`Favorite ${item.name}`} aria-pressed={liked} onClick={toggle}>
    <Heart fill={liked ? 'currentColor' : 'none'} />
  </button>
}

export function Library({ items, active, choose, likes, toggle }: {
  items: Item[]
  active: Item
  choose: (item: Item) => void
  likes: string[]
  toggle: (id: string) => void
}) {
  const [filter, setFilter] = useState('All')
  const visible = items.filter(item => filter === 'All' || (filter === 'Imports' ? item.file : likes.includes(item.id)))
  return <>
    <div className="filters">
      {['All', 'Imports', 'Favorites'].map(label =>
        <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>{label}</button>)}
    </div>
    <div className="collection">
      {visible.map(item => <div className="tile" key={item.id}>
        <button className="pick" aria-pressed={active.id === item.id} onClick={() => choose(item)}>
          <img src={item.poster} alt="" />
          <strong>{item.name}</strong>
          <small>{item.kind} · {timestamp(item.duration)}</small>
        </button>
        <Favorite item={item} liked={likes.includes(item.id)} toggle={() => toggle(item.id)} />
      </div>)}
    </div>
    {!visible.length && <p>{filter === 'Imports' ? 'Import a video or GIF from your phone.' : 'Tap a heart to save a favorite.'}</p>}
  </>
}

function Slider({ label, value, unit = '%', min = 0, max = 100, step = 1, change }: {
  label: string; value: number; unit?: string; min?: number; max?: number; step?: number; change: (v: number) => void
}) {
  return <label className="slider">
    <span>{label}<output>{Number(value.toFixed(2))}{unit}</output></span>
    <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
      style={{ backgroundSize: `${100 * (value - min) / (max - min)}% 100%` }}
      onChange={e => change(e.target.valueAsNumber)} />
  </label>
}

const colors = ['#00d9ff', '#507aff', '#a469ff', '#ff459f', '#ff7633', '#ffcf42', '#43f89e', '#ffffff']
export const displayDefaults = { size: 480, brightness: 100 }
type Display = typeof displayDefaults

export function Adjust({ clip, settings, update, display, setDisplay, remove }: {
  clip: Clip
  settings: Settings
  update: (change: Partial<Settings>) => void
  display: Display
  setDisplay: (display: Display) => void
  remove: () => void
}) {
  const { color, speed, intensity, gifScale } = settings
  return <div className="adjustments">
    <div className="line">
      <h2>Animation</h2>
      <button className="text" onClick={() => update(defaults(clip))}><RotateCcw /> Reset</button>
    </div>
    {'gif' in clip && <>
      <Slider label="GIF size" value={Math.round(gifScale * 100)} min={1} max={250} change={v => update({ gifScale: v / 100 })} />
      <div className="filters">
        <button aria-pressed={gifScale === clip.fitScale} onClick={() => update({ gifScale: clip.fitScale })}>Fit inside</button>
        <button aria-pressed={gifScale === 1} onClick={() => update({ gifScale: 1 })}>Fill</button>
      </div>
    </>}
    {'draw' in clip && <>
      <label className="line">Color <span className="color">{color}<input type="color" value={color}
        aria-label="Custom color" onChange={e => update({ color: e.target.value })} /></span></label>
      <div className="palette">
        {colors.map(c => <button key={c} aria-label={c} aria-pressed={color === c}
          style={{ backgroundColor: c }} onClick={() => update({ color: c })}>{color === c && <Check />}</button>)}
      </div>
      <Slider label="Intensity" value={Math.round(intensity * 100)} max={200} change={v => update({ intensity: v / 100 })} />
    </>}
    <Slider label="Speed" value={speed} unit="×" min={0.25} max={2} step={0.05} change={speed => update({ speed })} />
    <h2>Display</h2>
    <Slider label="Brightness" value={display.brightness} change={brightness => setDisplay({ ...display, brightness })} />
    <label className="line">Resolution
      <select value={display.size} onChange={e => setDisplay({ ...display, size: Number(e.target.value) })}>
        {[240, 480, 720, 1080].map(n => <option key={n} value={n}>{n} × {n}</option>)}
      </select>
    </label>
    {'draw' in clip || <button className="danger" onClick={remove}><Trash2 /> Remove from library</button>}
  </div>
}
