type Context = CanvasRenderingContext2D
type Draw = (ctx: Context, phase: number, color: string, intensity: number) => void

export type Effect = {
  id: string
  name: string
  duration: number
  color: string
  draw: Draw
}

const { PI, sin, cos } = Math
const tau = PI * 2
const noise = (n: number) => Math.abs(sin(n * 153.17) * 4913) % 1

function circle(ctx: Context, radius: number, width = 1, from = 0, to = tau) {
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.arc(0, 0, radius, from, to)
  ctx.stroke()
}

function glow(ctx: Context, color: string, size: number, center = 0) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size)
  const clear = color.slice(0, 7) + '00'
  if (center) g.addColorStop(Math.max(0, center * 2 - 1), clear)
  g.addColorStop(center, color)
  g.addColorStop(1, clear)
  ctx.fillStyle = g
  ctx.fillRect(-size, -size, size * 2, size * 2)
}

function particles(ctx: Context, t: number, color: string, radius: number) {
  ctx.fillStyle = color
  for (let i = 1; i <= 650; i++) {
    const a = i * 2.4 + t * (i % 3 - 1)
    const r = radius + (noise(i) - 0.5) * 170 + 8 * sin(i + t)
    const size = 0.6 + 1.5 * noise(i + 11)
    ctx.globalAlpha = 0.12 + 0.7 * sin(3 * t + i) ** 4
    ctx.fillRect(r * cos(a), r * sin(a), size, size)
  }
  ctx.globalAlpha = 1
}

const eclipse: Draw = (ctx, t, color, intensity) => {
  ctx.globalCompositeOperation = 'lighter'
  const radius = 159 + 5 * sin(2 * t)
  const shade = color.slice(0, 3) + Math.round(parseInt(color.slice(3, 5), 16) / 3).toString(16).padStart(2, '0') + color.slice(5)
  glow(ctx, shade + '66', 236, radius / 236)
  glow(ctx, color + '33', 205, radius / 205)
  particles(ctx, t, color, radius)
  ctx.rotate(t)
  // Layer broad translucent ribbons and fine strands along the same orbit.
  for (let i = 0; i < 60; i++) {
    const p = i / 60
    const offset = p * tau
    ctx.lineWidth = i % 6 === 0 ? 11 : 0.55 + noise(i)
    ctx.strokeStyle = i % 6 === 0 ? shade + '10' : (i < 22 ? shade : color) + '3c'
    ctx.beginPath()
    for (let j = 0; j <= 200; j++) {
      const a = j * tau / 200
      const wave = 15 * sin(3 * a + t + offset) + 11 * cos(5 * a - t + offset)
        + 5 * sin(7 * a + offset * 2) + 3 * sin(11 * a - 2 * t + i)
      const r = radius + (wave + 9 * sin(a * 2 - t) + 22 * (0.5 - p)) * intensity
      ctx.lineTo(r * cos(a), r * sin(a))
    }
    ctx.stroke()
  }
  ctx.strokeStyle = '#d6ffffba'
  for (let i = 0; i < 85; i++) {
    const a = i * 2.4 + t * (i % 3)
    const r = radius + (noise(i) - 0.5) * 54 * intensity
    ctx.globalAlpha = noise(i + 1) * 0.7
    circle(ctx, r, 0.9, a, a + noise(i + 2) * 0.5)
  }
  ctx.globalAlpha = 1
  for (let i = 0; i < 3; i++) {
    const a = i * tau / 3 - t * 2
    const r = radius + 12 * sin(a * 2 - t) * intensity
    ctx.save()
    ctx.translate(r * cos(a), r * sin(a))
    glow(ctx, color + '88', 36)
    glow(ctx, '#ffffff', 6)
    ctx.scale(1, 0.04)
    glow(ctx, '#ffffffb0', 58)
    ctx.restore()
  }
}

const aurora: Draw = (ctx, t, color, intensity) => {
  ctx.globalCompositeOperation = 'lighter'
  ctx.rotate(-0.36)
  glow(ctx, color + '46', 240)
  for (let i = 0; i < 100; i++) {
    const p = i / 100
    ctx.strokeStyle = i < 50 ? color + '4a' : color + '26'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (let x = -260; x <= 260; x += 4) {
      const y = 64 * sin(x / 72 + t + p * 5) + 33 * cos(x / 44 - 2 * t + p * 3)
      ctx.lineTo(x, (p - 0.5) * 130 + y * intensity)
    }
    ctx.stroke()
  }
}

const reactor: Draw = (ctx, t, color, intensity) => {
  ctx.globalCompositeOperation = 'lighter'
  glow(ctx, color, 104 + intensity * 28 * sin(4 * t))
  glow(ctx, '#ffffff', 43)
  glow(ctx, color + '48', 220, 0.64)
  ctx.strokeStyle = color
  for (let i = 0; i < 9; i++) {
    const n = [12, 1, 3, 48, 6, 6, 1, 90, 3][i]
    ctx.rotate(t * (i % 2 ? -2 : 1) + i)
    for (let j = 0; j < n; j++) {
      const a = j * tau / n
      circle(ctx, 63 + i * 17, [8, 2, 5, 9, 13, 3, 2, 5, 2][i], a, a + tau * 0.82 / n)
    }
  }
}

const chrome: Draw = (ctx, t, color, intensity) => {
  ctx.rotate(t)
  const g = ctx.createConicGradient(0, 0, 0)
  const stops = [color, '#171a22', '#727b86', color, '#131720', color, '#323543', '#08090a', color]
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s))
  ctx.fillStyle = g
  for (let i = 0; i < 9; i++) {
    ctx.rotate(0.46 + 0.18 * sin(i + t))
    ctx.beginPath()
    for (let j = 0; j <= 120; j++) {
      const a = j * tau / 120
      const r = (199 - i * 21) * (1 + intensity * 0.12 * cos(3 * a + t))
      ctx.lineTo(r * cos(a), r * sin(a))
    }
    ctx.fill()
  }
}

const radar: Draw = (ctx, t, color, intensity) => {
  ctx.strokeStyle = color + '70'
  for (let r = 40; r <= 200; r += 40) circle(ctx, r)
  for (let i = 0; i < 36; i++) {
    ctx.rotate(tau / 36)
    ctx.fillStyle = color + '60'
    ctx.fillRect(0, i % 3 ? 191 : 0, 1, i % 3 ? 9 : 200)
  }
  for (let i = 1; i < 10; i++) {
    ctx.save()
    ctx.rotate(i * 2.4)
    ctx.translate(50 + noise(i) * 135, 0)
    ctx.globalAlpha = 1 - ((t - i * 2.4 + tau * 4) % tau) / tau
    glow(ctx, color, 12 * intensity)
    ctx.restore()
  }
  const sweep = ctx.createConicGradient(t, 0, 0)
  sweep.addColorStop(0.75, color + '00')
  sweep.addColorStop(1, color + 'cf')
  ctx.fillStyle = sweep
  ctx.beginPath()
  ctx.arc(0, 0, 200, 0, tau)
  ctx.fill()
}

const pulse: Draw = (ctx, t, color, intensity) => {
  ctx.globalCompositeOperation = 'lighter'
  glow(ctx, color, 80 * intensity)
  for (let i = 0; i < 4; i++) {
    const p = (i / 4 + t / tau) % 1
    ctx.globalAlpha = sin(PI * p)
    glow(ctx, color + '85', 236 * p, 0.86)
    ctx.strokeStyle = color
    circle(ctx, 203 * p, 5 * (1 - p))
  }
}

const singularity: Draw = (ctx, t, color, intensity) => {
  ctx.globalCompositeOperation = 'lighter'
  glow(ctx, color + '7f', 222, 0.22)
  ctx.rotate(t)
  ctx.strokeStyle = color
  for (let i = 0; i < 440; i++) {
    const r = 46 + noise(i) ** 2 * 182
    const a = i % 5 * tau / 5 + intensity * 8 / (r / 46) + noise(i + 3)
    ctx.globalAlpha = (1 - r / 230) * noise(i + 1)
    circle(ctx, r, 2, a, a + 0.4)
  }
}

const chronos: Draw = (ctx, t, color, intensity) => {
  glow(ctx, color + '45', 230, 0.81)
  ctx.fillStyle = color
  for (let i = 0; i < 60; i++) {
    ctx.rotate(tau / 60)
    ctx.fillRect(-1.5, -199, 3, i % 5 ? 8 : 25)
  }
  ctx.lineCap = 'round'
  for (const [angle, length, width] of [[-1, 95, 10], [1, 141, 7], [t, 165, 3]]) {
    ctx.save()
    ctx.rotate(angle)
    ctx.strokeStyle = width === 3 ? color : '#ffffff'
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(0, 21)
    ctx.lineTo(0, -length)
    ctx.stroke()
    ctx.restore()
  }
  glow(ctx, color, 18 * intensity)
}

export const effects: Effect[] = [
  { id: 'eclipse', name: 'Eclipse', duration: 8, color: '#00d9ff', draw: eclipse },
  { id: 'aurora', name: 'Aurora', duration: 12, color: '#a469ff', draw: aurora },
  { id: 'reactor', name: 'Reactor', duration: 6, color: '#ff7633', draw: reactor },
  { id: 'chrome', name: 'Liquid Chrome', duration: 10, color: '#e3f1ff', draw: chrome },
  { id: 'radar', name: 'Radar', duration: 4, color: '#43f89e', draw: radar },
  { id: 'pulse', name: 'Pulse', duration: 8, color: '#ff459f', draw: pulse },
  { id: 'singularity', name: 'Singularity', duration: 12, color: '#ffb445', draw: singularity },
  { id: 'chronos', name: 'Chronos', duration: 60, color: '#669aff', draw: chronos },
]
