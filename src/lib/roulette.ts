/**
 * 룰렛 기하 계산 순수 함수 모음.
 *
 * 좌표 규약
 * - SVG 조각의 첫 시작 각도는 화면 상단, 즉 -90도이다.
 * - 후보 인덱스 i, 후보 수 n, 조각 각도 s = 360 / n 일 때
 *   해당 조각의 중앙 각도는 -90 + (i + 0.5) * s 이다.
 * - 고정 포인터는 상단(-90도)에 있다.
 */

import { cubicBezierEasing } from './easing'
import { takeGraphemes, toGraphemes } from './text'

/** 회전 시 추가로 도는 바퀴 수 */
export const EXTRA_TURNS = 5

/** 회전 애니메이션 길이(ms). CSS transition 시간과 반드시 일치시킨다. */
export const SPIN_DURATION_MS = 4800

/**
 * 감속 커브의 제어점.
 *
 * 이전 커브 cubic-bezier(.15,.85,.15,1) 은 2.6초 지점에서 이미 97% 를 소화해
 * 마지막 1초 동안 전체의 0.4%(약 8도)밖에 움직이지 않았다. 눈에는 정지로
 * 보여 "고장 났나" 싶은 침묵이 2초 넘게 이어졌다.
 *
 * 아래 커브는 같은 4.8초에서 97% 도달을 4.0초로 밀어, 마지막 1초에 4.9%
 * (약 88도), 마지막 2초에 19.9%(약 한 바퀴)가 남는다. 끝까지 감속이 보인다.
 * y1 < x1 이라 출발에 아주 짧은 힘주기가 생기는데, 원판을 손으로 밀어
 * 돌리는 느낌에 가깝다.
 *
 * CSS 문자열과 자바스크립트 이징 함수가 이 배열 하나에서 파생되어야 한다.
 * 둘이 어긋나면 회전 중 티커가 가리키는 후보와 실제 정지 위치가 달라진다.
 */
export const SPIN_EASING_POINTS = [0.2, 0.18, 0.5, 1] as const

export const SPIN_EASING = `cubic-bezier(${SPIN_EASING_POINTS.join(', ')})`

/** SPIN_EASING 과 같은 곡선을 그리는 진행률 함수 */
export const spinEase = cubicBezierEasing(...SPIN_EASING_POINTS)

/** 착지 후 반동 애니메이션 길이(ms) */
export const SETTLE_DURATION_MS = 280

/** transitionend 누락 대비 fallback 타이머 여유 시간(ms) */
export const SPIN_FALLBACK_MS = SPIN_DURATION_MS + 600

/** 포인터가 놓인 각도(화면 상단) */
export const POINTER_ANGLE = -90

export function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360
}

/** 후보 한 조각이 차지하는 각도 */
export function sliceAngle(count: number): number {
  return 360 / count
}

/** 회전 0도 기준, 인덱스 i 조각의 중앙 각도 */
export function sliceCenterAngle(index: number, count: number): number {
  return POINTER_ANGLE + (index + 0.5) * sliceAngle(count)
}

/** 조각의 시작 각도 */
export function sliceStartAngle(index: number, count: number): number {
  return POINTER_ANGLE + index * sliceAngle(count)
}

/**
 * 당첨 인덱스를 회전 시작 전에 단 한 번 뽑는다.
 * random 인자는 테스트 주입용이며 기본값은 Math.random 이다.
 */
export function pickWinnerIndex(count: number, random: () => number = Math.random): number {
  if (!Number.isFinite(count) || count < 1) {
    throw new RangeError(`후보 수는 1 이상이어야 합니다. 받은 값: ${count}`)
  }
  return Math.min(count - 1, Math.floor(random() * count))
}

/**
 * 당첨 인덱스 조각의 중앙이 상단 포인터 아래에 오도록 하는 목표 회전각.
 * 항상 currentRotation 보다 커지므로 회전 방향은 언제나 시계 방향이다.
 */
export function computeTargetRotation(
  currentRotation: number,
  index: number,
  count: number,
): number {
  const s = sliceAngle(count)
  const targetBase = (((360 - (index + 0.5) * s) % 360) + 360) % 360
  const currentNormalized = ((currentRotation % 360) + 360) % 360
  const extraTurn = EXTRA_TURNS * 360
  return currentRotation + extraTurn + ((targetBase - currentNormalized + 360) % 360)
}

/**
 * 주어진 회전각에서 상단 포인터가 가리키는 후보 인덱스.
 * 계산 검증용(테스트)에서 사용한다.
 */
export function indexAtPointer(rotation: number, count: number): number {
  const s = sliceAngle(count)
  // 회전을 되돌리면 포인터는 상단 기준 relative 각도에 놓인다.
  const relative = normalizeAngle(-rotation)
  return Math.floor(relative / s) % count
}

/** 극좌표 → SVG 직교좌표 */
export function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180
  return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) }
}

/** 인덱스 i 조각의 부채꼴 path d 속성 */
export function slicePath(
  index: number,
  count: number,
  cx: number,
  cy: number,
  radius: number,
): string {
  if (count === 1) {
    // 단일 후보는 부채꼴로 표현할 수 없으므로 원 전체를 그린다.
    return [
      `M ${cx} ${cy - radius}`,
      `A ${radius} ${radius} 0 1 1 ${cx - 0.01} ${cy - radius}`,
      'Z',
    ].join(' ')
  }
  const start = sliceStartAngle(index, count)
  const end = start + sliceAngle(count)
  const p1 = polarToCartesian(cx, cy, radius, start)
  const p2 = polarToCartesian(cx, cy, radius, end)
  const largeArc = sliceAngle(count) > 180 ? 1 : 0
  return [
    `M ${cx} ${cy}`,
    `L ${p1.x.toFixed(3)} ${p1.y.toFixed(3)}`,
    `A ${radius} ${radius} 0 ${largeArc} 1 ${p2.x.toFixed(3)} ${p2.y.toFixed(3)}`,
    'Z',
  ].join(' ')
}

/** 후보 수에 따라 조각 안 글자 크기를 줄인다. */
export function labelFontSize(count: number): number {
  if (count <= 6) return 17
  if (count <= 8) return 15
  return 12
}

/** 후보 수에 따라 조각 안에 표시할 최대 글자 수 */
export function labelMaxChars(count: number): number {
  if (count <= 4) return 11
  if (count <= 6) return 10
  if (count <= 8) return 8
  return 6
}

/**
 * 긴 후보명을 말줄임표로 자른다. 전체 이름은 결과 카드에서 확인할 수 있다.
 * 이모지가 반토막 나지 않도록 grapheme 단위로 센다.
 */
export function truncateLabel(label: string, maxChars: number): string {
  if (toGraphemes(label).length <= maxChars) return label
  return `${takeGraphemes(label, Math.max(1, maxChars - 1))}…`
}

/**
 * 12색 팔레트.
 *
 * 이전 팔레트는 12색 전부 상대휘도 0.04~0.10 구간에 몰려 인접 조각 대비가
 * 1.35:1 에 그쳤다. 색으로는 조각이 구분되지 않아 "어두운 원 하나"로 보였다.
 * 아래는 밝은 네이비와 어두운 네이비를 교대 배치해 인접 대비를 1.95:1 이상으로
 * 올리고, 4번째마다 브랜드 골드를 넣어 원판 안에도 금색이 존재하게 한 것이다.
 * 모든 색이 아이보리(#f1e9d6) 텍스트 대비 4.5:1 이상을 유지한다.
 */
export const SLICE_COLORS: readonly string[] = [
  '#132741',
  '#3d6091',
  '#1a3550',
  '#7f6220',
  '#1e3d5e',
  '#33547f',
  '#16304c',
  '#75591a',
  '#25476b',
  '#12253c',
  '#2b4a72',
  '#6b5117',
]

export function sliceColor(index: number): string {
  return SLICE_COLORS[index % SLICE_COLORS.length]
}
