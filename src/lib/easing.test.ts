import { describe, expect, it } from 'vitest'
import { cubicBezierEasing } from './easing'
import {
  SPIN_DURATION_MS,
  SPIN_EASING,
  SPIN_EASING_POINTS,
  computeTargetRotation,
  indexAtPointer,
  spinEase,
} from './roulette'

describe('cubicBezierEasing', () => {
  it('선형 커브는 항등함수다', () => {
    const linear = cubicBezierEasing(1 / 3, 1 / 3, 2 / 3, 2 / 3)
    for (const x of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      expect(linear(x)).toBeCloseTo(x, 4)
    }
  })

  it('경계값과 범위를 지킨다', () => {
    expect(spinEase(0)).toBe(0)
    expect(spinEase(1)).toBe(1)
    expect(spinEase(-5)).toBe(0)
    expect(spinEase(9)).toBe(1)
    expect(spinEase(Number.NaN)).toBe(0)
  })

  it('단조증가한다', () => {
    let previous = -1
    for (let i = 0; i <= 200; i += 1) {
      const value = spinEase(i / 200)
      expect(value).toBeGreaterThanOrEqual(previous)
      previous = value
    }
  })
})

describe('SPIN_EASING', () => {
  it('CSS 문자열과 JS 이징 함수가 같은 제어점에서 나온다', () => {
    // 둘이 어긋나면 회전 중 티커가 가리키는 후보와 실제 정지 위치가 달라진다.
    expect(SPIN_EASING).toBe(`cubic-bezier(${SPIN_EASING_POINTS.join(', ')})`)
  })

  it('죽은 꼬리가 없다 — 마지막 구간에도 회전이 눈에 보인다', () => {
    const old = cubicBezierEasing(0.15, 0.85, 0.15, 1)
    const reach97 = (ease: (x: number) => number): number => {
      for (let i = 0; i <= 1000; i += 1) {
        if (ease(i / 1000) >= 0.97) return i / 1000
      }
      return 1
    }

    // 이전 커브는 t=0.54 에 이미 97% 를 소화해 남은 2.6초가 정지로 보였다.
    expect(reach97(old)).toBeLessThan(0.6)
    expect(reach97(spinEase)).toBeGreaterThan(0.78)

    // 실제로 중요한 건 "마지막 1초에 얼마나 움직이는가" 다.
    const lastSecond = 1 - spinEase((SPIN_DURATION_MS - 1000) / SPIN_DURATION_MS)
    const oldLastSecond = 1 - old((SPIN_DURATION_MS - 1000) / SPIN_DURATION_MS)

    expect(oldLastSecond).toBeLessThan(0.01) // 전체의 1% 미만 = 눈에는 정지
    expect(lastSecond).toBeGreaterThan(0.04) // 5바퀴 기준 약 88도
  })
})

describe('회전 중 티커', () => {
  it('회전이 끝나는 순간 티커가 가리키는 후보가 당첨자와 일치한다', () => {
    // 티커는 spinEase 로 매 프레임 각도를 재현해 indexAtPointer 로 조각을 찾는다.
    for (let n = 2; n <= 12; n += 1) {
      for (let winner = 0; winner < n; winner += 1) {
        const from = 137.5
        const to = computeTargetRotation(from, winner, n)

        const frames = Math.ceil(SPIN_DURATION_MS / 16)
        let last = -1
        for (let f = 0; f <= frames; f += 1) {
          const angle = from + (to - from) * spinEase(Math.min(1, f / frames))
          last = indexAtPointer(angle, n)
        }
        expect(last).toBe(winner)
      }
    }
  })
})
