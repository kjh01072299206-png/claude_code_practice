/**
 * 룰렛 기하 계산 순수 함수 모음.
 *
 * 좌표 규약
 * - SVG 조각의 첫 시작 각도는 화면 상단, 즉 -90도이다.
 * - 후보 인덱스 i, 후보 수 n, 조각 각도 s = 360 / n 일 때
 *   해당 조각의 중앙 각도는 -90 + (i + 0.5) * s 이다.
 * - 고정 포인터는 상단(-90도)에 있다.
 */

/** 회전 시 추가로 도는 바퀴 수 */
export const EXTRA_TURNS = 5

/** 회전 애니메이션 길이(ms). CSS transition 시간과 반드시 일치시킨다. */
export const SPIN_DURATION_MS = 4800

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
  return Math.floor(random() * count)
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
  if (count <= 6) return 14
  if (count <= 8) return 12.5
  return 10
}

/** 후보 수에 따라 조각 안에 표시할 최대 글자 수 */
export function labelMaxChars(count: number): number {
  if (count <= 4) return 11
  if (count <= 6) return 10
  if (count <= 8) return 8
  return 6
}

/** 긴 후보명을 말줄임표로 자른다. 전체 이름은 결과 카드에서 확인할 수 있다. */
export function truncateLabel(label: string, maxChars: number): string {
  if (label.length <= maxChars) return label
  return `${label.slice(0, Math.max(1, maxChars - 1))}…`
}

/** 12색 팔레트. 후보 수가 팔레트보다 많아지지 않도록 최대 12개로 제한되어 있다. */
export const SLICE_COLORS: readonly string[] = [
  '#1f3a5f',
  '#3d5a80',
  '#2c4a52',
  '#4a5568',
  '#5c4033',
  '#3f4a3c',
  '#524063',
  '#2f4858',
  '#6b4a3a',
  '#40566b',
  '#4b3f5e',
  '#35524a',
]

export function sliceColor(index: number): string {
  return SLICE_COLORS[index % SLICE_COLORS.length]
}
