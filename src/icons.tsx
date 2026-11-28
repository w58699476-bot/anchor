import React from 'react'

const LETTERS = [
  { ch: 'A', c: '#4285F4' },
  { ch: 'n', c: '#EA4335' },
  { ch: 'c', c: '#FBBC05' },
  { ch: 'h', c: '#4285F4' },
  { ch: 'o', c: '#34A853' },
  { ch: 'r', c: '#EA4335' },
]

export function Brand() {
  return (
    <span className="t-brand">
      {LETTERS.map((l, i) => (
        <span key={i} style={{ color: l.c }}>{l.ch}</span>
      ))}
    </span>
  )
}
