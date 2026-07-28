import type { CSSProperties, TransitionEventHandler } from 'react'
import {
  SPIN_DURATION_MS,
  labelFontSize,
  labelMaxChars,
  normalizeAngle,
  sliceCenterAngle,
  sliceColor,
  slicePath,
  truncateLabel,
} from '../lib/roulette'

const SIZE = 320
const CX = SIZE / 2
const CY = SIZE / 2
const RADIUS = 150
const TEXT_RADIUS = RADIUS * 0.63

export interface WheelProps {
  candidates: readonly string[]
  rotation: number
  reducedMotion: boolean
  onSpinTransitionEnd: TransitionEventHandler<HTMLDivElement>
}

export default function Wheel({
  candidates,
  rotation,
  reducedMotion,
  onSpinTransitionEnd,
}: WheelProps) {
  const count = candidates.length
  const fontSize = labelFontSize(Math.max(count, 1))
  const maxChars = labelMaxChars(Math.max(count, 1))

  const rotorStyle: CSSProperties = {
    transform: `rotate(${rotation}deg)`,
    transition: reducedMotion
      ? 'none'
      : `transform ${SPIN_DURATION_MS}ms cubic-bezier(0.15, 0.85, 0.15, 1)`,
  }

  return (
    <div
      className="wheel-rotor"
      style={rotorStyle}
      onTransitionEnd={onSpinTransitionEnd}
      aria-hidden="true"
    >
      <svg
        className="wheel-svg"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="presentation"
        focusable="false"
      >
        <circle cx={CX} cy={CY} r={RADIUS + 6} className="wheel-rim" />

        {count === 0 ? (
          <circle cx={CX} cy={CY} r={RADIUS} className="wheel-empty" />
        ) : (
          candidates.map((label, index) => {
            const center = sliceCenterAngle(index, count)
            const normalized = normalizeAngle(center)
            const flip = normalized > 90 && normalized < 270
            const transform =
              `rotate(${center} ${CX} ${CY}) translate(${CX + TEXT_RADIUS} ${CY})` +
              (flip ? ' rotate(180)' : '')

            return (
              <g key={`${label}-${index}`}>
                <path d={slicePath(index, count, CX, CY, RADIUS)} fill={sliceColor(index)} />
                <path
                  d={slicePath(index, count, CX, CY, RADIUS)}
                  fill="none"
                  className="wheel-slice-edge"
                />
                <text
                  className="wheel-label"
                  transform={transform}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={fontSize}
                >
                  {truncateLabel(label, maxChars)}
                </text>
              </g>
            )
          })
        )}

        <circle cx={CX} cy={CY} r={RADIUS} className="wheel-outline" />
      </svg>
    </div>
  )
}
