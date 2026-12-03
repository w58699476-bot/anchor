import React, { useEffect, useRef, useState } from 'react'
import type { FireEvent } from '../types'
import { useApp } from '../store'

interface Particle {
  fireId: string
  fromX: number
  fromY: number
  toX: number
  toY: number
  start: number
  dur: number
  rgb: string
  size: number
  arc: number
  leader: boolean
}

const DUR = 1150

function draw(ctx: CanvasRenderingContext2D, particles: Particle[], now: number) {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
  for (const p of particles) {
    const t = Math.min(1, (now - p.start) / p.dur)
    if (t >= 1) continue
    const ease = 1 - Math.pow(1 - t, 3)
    const px = p.fromX + (p.toX - p.fromX) * ease + Math.sin(t * Math.PI) * p.arc
    const py = p.fromY + (p.toY - p.fromY) * ease - Math.sin(t * Math.PI) * 46 - (1 - t) * 28
    const alpha = 1 - t
    if (p.leader) {
      ctx.beginPath()
      ctx.arc(px, py, 4.5 + 2 * (1 - t), 0, Math.PI * 2)
      ctx.fillStyle = `rgba(255,244,214,${alpha})`
      ctx.fill()
      ctx.beginPath()
      ctx.arc(px, py, 13, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(255,176,32,${alpha * 0.22})`
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.arc(px, py, p.size, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(${p.rgb},${alpha * 0.9})`
      ctx.fill()
    }
  }
}

export function FireLayer() {
  const { fires } = useApp()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const particlesRef = useRef<Particle[]>([])
  const seenRef = useRef<Set<string>>(new Set())
  const runningRef = useRef(false)
  const rafRef = useRef(0)
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
  const [active, setActive] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctxRef.current = ctx
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = window.innerWidth * dpr
      canvas.height = window.innerHeight * dpr
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(rafRef.current)
      window.removeEventListener('resize', resize)
    }
  }, [])

  useEffect(() => {
    let spawned = false
    fires.forEach((f) => {
      if (seenRef.current.has(f.id)) return
      seenRef.current.add(f.id)
      const now = performance.now()
      const rgb = hexToRgb(f.color)
      const count = 24
      for (let i = 0; i < count; i++) {
        particlesRef.current.push({
          fireId: f.id,
          fromX: f.from.x,
          fromY: f.from.y,
          toX: f.to.x,
          toY: f.to.y,
          start: now + Math.random() * 140,
          dur: DUR + Math.random() * 260,
          rgb,
          size: 1.4 + Math.random() * 2.6,
          arc: (Math.random() - 0.5) * 90,
          leader: i === 0,
        })
      }
      spawned = true
    })

    if (spawned && !runningRef.current) {
      runningRef.current = true
      setActive(true)
      const loop = (t: number) => {
        const ctx = ctxRef.current
        if (!ctx) {
          runningRef.current = false
          setActive(false)
          return
        }
        particlesRef.current = particlesRef.current.filter((p) => t - p.start < p.dur)
        if (particlesRef.current.length === 0) {
          ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
          runningRef.current = false
          setActive(false)
          return
        }
        draw(ctx, particlesRef.current, t)
        rafRef.current = requestAnimationFrame(loop)
      }
      rafRef.current = requestAnimationFrame(loop)
    }
  }, [fires])

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-[70]" style={{ display: active ? 'block' : 'none' }} />
}

function hexToRgb(hex: string): string {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`
}
