import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  AudioLines, CirclePlay, Expand, LayoutGrid, Pause, Play, Plus, Repeat, RotateCcw,
  SkipBack, SkipForward, SlidersHorizontal, X,
} from 'lucide-react'
import { effects, Player, type Clip, type Settings } from '@animos/engine'
import { addImport, builtins, defaults, loadImports, openClip, release, removeImport, type Item } from './media'
import { Adjust, displayDefaults, Favorite, Library, timestamp } from './controls'
import '@fontsource-variable/jetbrains-mono'
import './style.css'

const saved = JSON.parse(localStorage.getItem('studio') ?? '{}')
const tabs = { Player: CirclePlay, Library: LayoutGrid, Adjust: SlidersHorizontal }
type Page = keyof typeof tabs

function App({ initial, imports, warning }: { initial: Clip; imports: Item[]; warning: string }) {
  const [items, setItems] = useState([...imports, ...builtins])
  const [clip, setClip] = useState(initial)
  const [likes, setLikes] = useState<string[]>(() => JSON.parse(localStorage.getItem('likes') ?? '[]'))
  const [presets, setPresets] = useState<Record<string, Settings>>(saved.presets ?? {})
  const [display, setDisplay] = useState<typeof displayDefaults>(saved.display ?? displayDefaults)
  const [page, setPage] = useState<Page>('Player')
  const [playing, play] = useState(true)
  const [output, setOutput] = useState(location.pathname === '/display')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(warning)
  const canvas = useRef<HTMLCanvasElement>(null)
  const position = useRef<HTMLInputElement>(null)
  const elapsed = useRef<HTMLTimeElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const player = useRef<Player | null>(null)
  const confirm = useRef<HTMLDialogElement>(null)
  const active = items.find(item => item.id === clip.id)!
  const settings = presets[clip.id] ?? defaults(clip)

  function update(change: Partial<Settings>) {
    setPresets({ ...presets, [clip.id]: { ...settings, ...change } })
  }

  function toggle(id: string) {
    setLikes(likes.includes(id) ? likes.filter(key => key !== id) : [...likes, id])
  }

  function start(next: Clip) {
    if (next === clip) player.current!.seek(0)
    setClip(next)
    play(true)
    setPage('Player')
  }

  async function choose(item: Item) {
    if (busy) return
    setBusy(true)
    try {
      start(item === active ? clip : await openClip(item))
    } catch {
      setError(`Could not play ${item.name}.`)
    } finally {
      setBusy(false)
    }
  }

  function step(direction: number) {
    void choose(items[(items.indexOf(active) + direction + items.length) % items.length])
  }

  async function importFile(source: File) {
    setBusy(true)
    setError('')
    try {
      const { clip, entry } = await addImport(source)
      setItems(current => [entry, ...current])
      start(clip)
    } catch (e) {
      setError(e instanceof Error && e.message.includes('storage') ? e.message : 'Could not import this file. Try a GIF, H.264 MP4 or WebM.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    try {
      await removeImport(clip.id)
      setItems(items.filter(item => item !== active))
      setLikes(likes.filter(id => id !== clip.id))
      const next = { ...presets }
      delete next[clip.id]
      setPresets(next)
      start(effects[0])
    } catch {
      setError('Could not remove this file.')
    }
    confirm.current!.close()
  }

  function expand() {
    history.pushState(null, '', output ? '/' : '/display')
    setOutput(!output)
  }

  useEffect(() => {
    player.current = new Player(canvas.current!, (time, _, running) => {
      const slider = position.current!
      slider.value = String(time)
      slider.style.backgroundSize = `${100 * time / Number(slider.max)}% 100%`
      elapsed.current!.textContent = timestamp(time, Number(slider.max))
      if (!running) play(false)
    })
    const route = () => setOutput(location.pathname === '/display')
    window.addEventListener('popstate', route)
    return () => {
      player.current!.dispose()
      window.removeEventListener('popstate', route)
    }
  }, [])

  useEffect(() => () => release(clip), [clip])
  useEffect(() => {
    player.current!.update(clip, settings, playing, display.size)
  }, [clip, presets, playing, display.size])

  useEffect(() => {
    localStorage.setItem('studio', JSON.stringify({ id: clip.id, presets, display }))
    localStorage.setItem('likes', JSON.stringify(likes))
  }, [clip, presets, display, likes])

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || confirm.current!.open) return
      if (event.key === 'Escape') output ? expand() : setPage('Player')
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
      if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault()
        play(!playing)
      }
      if (event.key === 'ArrowLeft') step(-1)
      if (event.key === 'ArrowRight') step(1)
      if (event.code === 'KeyF') expand()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const Playback = playing ? Pause : Play
  return <div className={output ? 'output' : 'app'} data-page={page}>
    <header>
      <h1><img src="/mark.svg" alt="" />animOS</h1>
      <input ref={file} type="file" accept="video/*,image/gif,.gif" hidden onChange={e => {
        const source = e.target.files?.[0]
        e.target.value = ''
        if (source) void importFile(source)
      }} />
      <button className="primary" disabled={busy} aria-label="Import video or GIF" onClick={() => file.current!.click()}>
        <Plus />{busy ? 'Loading…' : 'Import'}
      </button>
    </header>
    <main>
      <section className="widget player">
        <div className="line">
          <h2><AudioLines />{playing ? 'Now playing' : 'Paused'}</h2>
          <button className="icon" aria-label="Display mode" onClick={expand}><Expand /></button>
        </div>
        <button className="dial" aria-label={output ? 'Exit display mode' : 'Toggle playback'}
          onClick={() => output ? expand() : play(!playing)}>
          <canvas ref={canvas} aria-label={`${clip.name} preview`} style={{ filter: `brightness(${display.brightness}%)` }} />
        </button>
        <div className="line title">
          <div><strong>{clip.name}</strong><small>{active.kind} · {settings.speed}×</small></div>
          <Favorite item={active} liked={likes.includes(clip.id)} toggle={() => toggle(clip.id)} />
        </div>
        <div className="timeline">
          <time ref={elapsed}>00:00</time>
          <input ref={position} type="range" aria-label="Playback position" min="0" max={clip.duration} step="any"
            defaultValue="0" onInput={e => player.current!.seek(e.currentTarget.valueAsNumber)} />
          <time>{timestamp(clip.duration)}</time>
        </div>
        <div className="transport">
          <button className="icon" aria-label="Restart" onClick={() => player.current!.seek(0)}><RotateCcw /></button>
          <button className="icon" aria-label="Previous animation" onClick={() => step(-1)}><SkipBack fill="currentColor" /></button>
          <button className="play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => play(!playing)}><Playback fill="currentColor" /></button>
          <button className="icon" aria-label="Next animation" onClick={() => step(1)}><SkipForward fill="currentColor" /></button>
          <button className="icon" aria-label="Loop" aria-pressed={settings.loop} onClick={() => update({ loop: !settings.loop })}><Repeat /></button>
        </div>
      </section>
      <section className="widget quick">
        <div className="line"><h2>Quick switch</h2><small>{items.length} clips</small></div>
        <div className="strip">
          {items.map(item => <button key={item.id} aria-label={item.name} aria-pressed={item === active} onClick={() => choose(item)}>
            <img src={item.poster} alt="" />
          </button>)}
        </div>
      </section>
      <section className="widget tools">
        <div className="tool-head">
          <h2>{page}</h2>
          {(['Library', 'Adjust'] as const).map(label => <button key={label} aria-pressed={label === 'Adjust' ? page === label : page !== 'Adjust'}
            onClick={() => setPage(label)}>{label}</button>)}
        </div>
        {page === 'Adjust' ? <Adjust clip={clip} settings={settings} update={update} display={display}
          setDisplay={setDisplay} remove={() => confirm.current!.showModal()} /> :
          <Library items={items} active={active} choose={choose} likes={likes} toggle={toggle} />}
      </section>
    </main>
    <nav aria-label="Main">
      {(Object.keys(tabs) as Page[]).map(label => {
        const Icon = tabs[label]
        return <button key={label} aria-current={page === label ? 'page' : undefined} onClick={() => setPage(label)}><Icon />{label}</button>
      })}
    </nav>
    <dialog ref={confirm} aria-label="Remove animation">
      <h2>Remove animation?</h2>
      <p>This removes {clip.name} from animOS. The original file stays on your device.</p>
      <div className="filters">
        <button onClick={() => confirm.current!.close()}>Cancel</button>
        <button className="danger" onClick={remove}>Remove</button>
      </div>
    </dialog>
    {error && <button className="error" role="alert" onClick={() => setError('')}>{error}<X /></button>}
  </div>
}

async function launch() {
  let warning = ''
  const imports = await loadImports().catch(() => {
    warning = 'Saved imports are unavailable. Check storage permissions.'
    return []
  })
  const last = [...imports, ...builtins].find(item => item.id === saved.id) ?? builtins[0]
  const initial = await openClip(last).catch(() => {
    warning = `Could not reopen ${last.name}.`
    return effects[0]
  })
  createRoot(document.getElementById('root')!).render(<App initial={initial} imports={imports} warning={warning} />)
}

void launch()
