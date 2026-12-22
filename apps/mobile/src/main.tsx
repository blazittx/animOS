import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft, Expand, LayoutGrid, Pause, Play, Plus, Repeat, RotateCcw, Settings2, SkipBack, SkipForward, X,
} from 'lucide-react'
import { effects, Player, type Clip, type Settings } from '@animos/engine'
import { addImport, builtins, defaults, loadImports, openClip, release, removeImport, type Item } from './media'
import { Adjust, displayDefaults, DisplaySettings, Favorite, Library, timestamp } from './controls'
import PageTemplate from './grid/PageTemplate'
import '@fontsource-variable/jetbrains-mono'
import './style.css'

const saved = JSON.parse(localStorage.getItem('studio') ?? '{}')
const designId = (path: string) => path.match(/^\/library\/([^/]+)$/)?.[1]

function App({ initial, imports, warning }: { initial: Clip; imports: Item[]; warning: string }) {
  const [items, setItems] = useState([...imports, ...builtins])
  const [clip, setClip] = useState(initial)
  const [likes, setLikes] = useState<string[]>(() => JSON.parse(localStorage.getItem('likes') ?? '[]'))
  const [presets, setPresets] = useState<Record<string, Settings>>(saved.presets ?? {})
  const [display, setDisplay] = useState<typeof displayDefaults>(saved.display ?? displayDefaults)
  const [playing, play] = useState(true)
  const [path, setPath] = useState(location.pathname)
  const output = path === '/display'
  const editing = designId(path)
  const page = editing ? 'design' : path === '/library' ? 'library' : path === '/settings' ? 'settings' : 'home'
  const hasPlayer = page !== 'library'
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

  function navigate(next: string, replace = false) {
    if (replace) history.replaceState(null, '', next)
    else history.pushState({ from: path }, '', next)
    setPath(next)
  }

  function back() {
    const parent = editing ? '/library' : '/'
    if (history.state?.from === parent || (output && history.state?.from)) history.back()
    else navigate(parent, true)
  }

  function update(change: Partial<Settings>) {
    setPresets({ ...presets, [clip.id]: { ...settings, ...change } })
  }

  function toggle(id: string) {
    setLikes(likes.includes(id) ? likes.filter(key => key !== id) : [...likes, id])
  }

  function start(next: Clip) {
    if (next === clip) player.current?.seek(0)
    setClip(next)
    play(true)
  }

  async function choose(item: Item, edit = false) {
    if (busy) return
    setBusy(true)
    try {
      start(item === active ? clip : await openClip(item))
      if (edit) navigate(`/library/${item.id}`)
      else canvas.current?.closest('article')!.scrollIntoView({ block: 'nearest' })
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
      navigate(`/library/${clip.id}`)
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
      navigate('/library', true)
    } catch {
      setError('Could not remove this file.')
    }
    confirm.current!.close()
  }

  function expand() {
    if (output) back()
    else navigate('/display')
  }

  useEffect(() => {
    const route = () => setPath(location.pathname)
    window.addEventListener('popstate', route)
    return () => window.removeEventListener('popstate', route)
  }, [])

  // Browser history can reopen a different design than the one playing on Home.
  useEffect(() => {
    if (!editing || clip.id === editing) return
    const item = items.find(item => item.id === editing)
    if (!item) return navigate('/library', true)
    let cancelled = false
    openClip(item).then(next => cancelled ? release(next) : start(next)).catch(() => {
      if (cancelled) return
      setError(`Could not play ${item.name}.`)
      navigate('/library', true)
    })
    return () => { cancelled = true }
  }, [editing, items, clip.id])

  useLayoutEffect(() => {
    if (!hasPlayer) return
    player.current = new Player(canvas.current!, (time, _, running) => {
      const slider = position.current!
      slider.value = String(time)
      slider.style.backgroundSize = `${100 * time / Number(slider.max)}% 100%`
      elapsed.current!.textContent = timestamp(time, Number(slider.max))
      if (!running) play(false)
    })
    return () => {
      player.current!.dispose()
      player.current = null
    }
  }, [hasPlayer])

  useEffect(() => () => release(clip), [clip])
  useLayoutEffect(() => {
    player.current?.update(clip, settings, playing, display.size)
  }, [hasPlayer, clip, presets, playing, display.size])

  useEffect(() => {
    localStorage.setItem('studio', JSON.stringify({ id: clip.id, presets, display }))
    localStorage.setItem('likes', JSON.stringify(likes))
  }, [clip, presets, display, likes])

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open],.context-menu')) return
      if (event.key === 'Escape' && path !== '/') back()
      if (!hasPlayer) return
      if (event.target instanceof Element && event.target.closest('input,select,textarea')) return
      if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault()
        play(!playing)
      }
      if (page === 'home' && event.key === 'ArrowLeft') step(-1)
      if (page === 'home' && event.key === 'ArrowRight') step(1)
      if (event.code === 'KeyF') expand()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const Playback = playing ? Pause : Play
  const actions = {
    importLink: { disabled: busy, 'aria-label': 'Import video or GIF', onClick: () => file.current!.click() },
    backLink: { 'aria-label': editing ? 'Back to library' : 'Back to home', onClick: back },
    doneLink: { onClick: () => navigate('/', true) },
    libraryLink: { onClick: () => navigate('/library') },
    settingsLink: { onClick: () => navigate('/settings') },
    quick: <small>{items.length} clips</small>,
    animation: <button className="text" onClick={() => update(defaults(clip))}><RotateCcw /> Reset</button>,
    display: <>
      <button className="text" onClick={() => setDisplay(displayDefaults)}><RotateCcw /> Reset</button>
      <button className="icon" aria-label="Display mode" onClick={expand}><Expand /></button>
    </>,
  }
  const panels = {
    brand: <img src="/mark.svg" alt="" />,
    importLink: <Plus />,
    backLink: <ArrowLeft />,
    player: <>
      <button className="dial" aria-label={output ? 'Exit display mode' : 'Toggle playback'}
        onClick={() => output ? expand() : play(!playing)}>
        <canvas ref={canvas} aria-label={`${clip.name} preview`} style={{ filter: `brightness(${display.brightness}%)` }} />
      </button>
      <div className="line title">
        <div className="widget-heading"><strong>{clip.name}</strong><small>{active.kind} · {settings.speed}×</small></div>
        <Favorite item={active} liked={likes.includes(clip.id)} toggle={() => toggle(clip.id)} />
      </div>
      <div className="timeline">
        <time ref={elapsed}>00:00</time>
        <input ref={position} type="range" aria-label="Playback position" min="0" max={clip.duration} step="any"
          defaultValue="0" onInput={e => player.current!.seek(e.currentTarget.valueAsNumber)} />
        <time>{timestamp(clip.duration)}</time>
      </div>
      <div className="transport">
        {page === 'home'
          ? <button className="icon" aria-label="Previous animation" onClick={() => step(-1)}><SkipBack fill="currentColor" /></button>
          : <button className="icon" aria-label="Restart" onClick={() => player.current!.seek(0)}><RotateCcw /></button>}
        <button className="play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => play(!playing)}><Playback fill="currentColor" /></button>
        {page === 'home'
          ? <button className="icon" aria-label="Next animation" onClick={() => step(1)}><SkipForward fill="currentColor" /></button>
          : <button className="icon" aria-label="Loop" aria-pressed={settings.loop} onClick={() => update({ loop: !settings.loop })}><Repeat /></button>}
      </div>
    </>,
    quick: <div className="strip">
      {items.map(item => <button key={item.id} aria-label={item.name} aria-pressed={item === active} onClick={() => choose(item)}>
        <img src={item.poster} alt="" />
      </button>)}
    </div>,
    libraryLink: <LayoutGrid />,
    settingsLink: <Settings2 />,
    animation: <Adjust clip={clip} settings={settings} update={update} remove={() => confirm.current!.showModal()} />,
    display: <DisplaySettings display={display} setDisplay={setDisplay} />,
    library: <Library items={items} active={active} choose={item => choose(item, true)} likes={likes} toggle={toggle} />,
  }
  return <div className={output ? 'output' : 'app'} data-page={page}>
    <input ref={file} type="file" accept="video/*,image/gif,.gif" hidden onChange={e => {
      const source = e.target.files?.[0]
      e.target.value = ''
      if (source) void importFile(source)
    }} />
    <PageTemplate page={page} panels={panels} actions={actions} output={output} notify={setError} />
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
  const id = designId(location.pathname) ?? saved.id
  const last = [...imports, ...builtins].find(item => item.id === id) ?? builtins[0]
  const initial = await openClip(last).catch(() => {
    warning = `Could not reopen ${last.name}.`
    return effects[0]
  })
  createRoot(document.getElementById('root')!).render(<App initial={initial} imports={imports} warning={warning} />)
}

void launch()
