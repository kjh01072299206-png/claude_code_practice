import type { CSSProperties, TransitionEventHandler } from 'react'
import {
  SPIN_DURATION_MS,
  SPIN_EASING,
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
  /** 의결이 끝난 뒤 강조할 조각. 회전 중이거나 결과 전이면 null */
  winnerIndex: number | null
  /** 착지 반동 애니메이션 적용 여부 */
  settling: boolean
  onSpinTransitionEnd: TransitionEventHandler<HTMLDivElement>
  onSpinTransitionCancel: TransitionEventHandler<HTMLDivElement>
}

export default function Wheel({
  candidates,
  rotation,
  reducedMotion,
  winnerIndex,
  settling,
  onSpinTransitionEnd,
  onSpinTransitionCancel,
}: WheelProps) {
  const count = candidates.length
  const fontSize = labelFontSize(Math.max(count, 1))
  const maxChars = labelMaxChars(Math.max(count, 1))

  const rotorStyle: CSSProperties = {
    transform: `rotate(${rotation}deg)`,
    transition: reducedMotion ? 'none' : `transform ${SPIN_DURATION_MS}ms ${SPIN_EASING}`,
  }

  return (
    <div
      className={`wheel-rotor${settling ? ' is-settling' : ''}`}
      style={rotorStyle}
      onTransitionEnd={onSpinTransitionEnd}
      onTransitionCancel={onSpinTransitionCancel}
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
            const path = slicePath(index, count, CX, CY, RADIUS)
            const center = sliceCenterAngle(index, count)
            const normalized = normalizeAngle(center)
            // 왼쪽 반원의 라벨은 뒤집어야 바로 읽힌다. 후보 1개일 때 중앙각이
            // 정확히 90도가 되므로 경계를 포함시킨다.
            const flip = normalized >= 90 && normalized < 270
            const transform =
              `rotate(${center} ${CX} ${CY}) translate(${CX + TEXT_RADIUS} ${CY})` +
              (flip ? ' rotate(180)' : '')
            const isWinner = winnerIndex === index
            const dimmed = winnerIndex !== null && !isWinner

            return (
              <g
                key={`${label}-${index}`}
                className={`wheel-slice${isWinner ? ' is-winner' : ''}${
                  dimmed ? ' is-dimmed' : ''
                }`}
              >
                <path d={path} fill={isWinner ? '#e0bd63' : sliceColor(index)} />
                <path d={path} fill="none" className="wheel-slice-edge" />
                <text
                  className="wheel-label"
                  transform={transform}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={isWinner ? fontSize * 1.2 : fontSize}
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
