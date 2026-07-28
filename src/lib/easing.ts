/**
 * 3차 베지어 이징 계산.
 *
 * CSS transition 이 그리는 곡선과 완전히 같은 값을 자바스크립트에서도 구해야
 * 회전 중 티커가 "실제로 포인터 아래에 있는 후보"를 표시할 수 있다.
 * 두 곡선이 어긋나면 티커가 멈추는 후보와 당첨자가 달라 보인다.
 */

function bezierAxis(t: number, a: number, b: number): number {
  const inv = 1 - t
  return 3 * inv * inv * t * a + 3 * inv * t * t * b + t * t * t
}

/**
 * cubic-bezier(x1, y1, x2, y2) 와 동일한 진행률 함수를 만든다.
 * x(0~1)를 받아 y(0~1)를 돌려준다.
 */
export function cubicBezierEasing(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): (x: number) => number {
  return (x: number): number => {
    if (!Number.isFinite(x) || x <= 0) return 0
    if (x >= 1) return 1

    // x 는 t 에 대해 단조증가하므로 이분법으로 안전하게 역산한다.
    let low = 0
    let high = 1
    let t = x
    for (let i = 0; i < 40; i += 1) {
      const current = bezierAxis(t, x1, x2)
      const diff = current - x
      if (Math.abs(diff) < 1e-7) break
      if (diff < 0) low = t
      else high = t
      t = (low + high) / 2
    }
    return bezierAxis(t, y1, y2)
  }
}
