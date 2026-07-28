import { describe, expect, it } from 'vitest'
import {
  EXTRA_TURNS,
  POINTER_ANGLE,
  computeTargetRotation,
  indexAtPointer,
  labelFontSize,
  normalizeAngle,
  pickWinnerIndex,
  sliceCenterAngle,
  truncateLabel,
} from './roulette'

describe('computeTargetRotation', () => {
  it('후보 2~12개의 모든 인덱스에서 조각 중심이 상단 포인터에 정렬된다', () => {
    for (let n = 2; n <= 12; n += 1) {
      for (let i = 0; i < n; i += 1) {
        for (const current of [0, 37.5, 180, 359.9, 1234.56, -420]) {
          const target = computeTargetRotation(current, i, n)

          // 회전 후 당첨 조각의 중심 각도가 포인터 각도(-90도)와 같아야 한다.
          const centerAfterSpin = normalizeAngle(sliceCenterAngle(i, n) + target)
          expect(centerAfterSpin).toBeCloseTo(normalizeAngle(POINTER_ANGLE), 6)

          // 포인터 아래에 놓인 조각 인덱스도 당첨 인덱스와 일치해야 한다.
          expect(indexAtPointer(target, n)).toBe(i)
        }
      }
    }
  })

  it('항상 시계 방향으로 최소 5바퀴 이상 회전한다', () => {
    for (let n = 2; n <= 12; n += 1) {
      for (let i = 0; i < n; i += 1) {
        const current = 123.4
        const target = computeTargetRotation(current, i, n)
        const delta = target - current

        expect(delta).toBeGreaterThanOrEqual(EXTRA_TURNS * 360)
        expect(delta).toBeLessThan((EXTRA_TURNS + 1) * 360)
      }
    }
  })

  it('연속 회전 시에도 정렬이 유지된다', () => {
    let rotation = 0
    const n = 7
    for (const i of [3, 0, 6, 1, 5]) {
      rotation = computeTargetRotation(rotation, i, n)
      expect(indexAtPointer(rotation, n)).toBe(i)
    }
  })
})

describe('pickWinnerIndex', () => {
  it('0 이상 count 미만의 인덱스를 반환한다', () => {
    expect(pickWinnerIndex(5, () => 0)).toBe(0)
    expect(pickWinnerIndex(5, () => 0.999999)).toBe(4)
    expect(pickWinnerIndex(5, () => 0.5)).toBe(2)
  })

  it('기본 난수로도 항상 유효 범위 안에 있다', () => {
    for (let trial = 0; trial < 500; trial += 1) {
      const index = pickWinnerIndex(12)
      expect(index).toBeGreaterThanOrEqual(0)
      expect(index).toBeLessThan(12)
    }
  })
})

describe('라벨 표시', () => {
  it('후보가 8개를 넘으면 글자 크기를 줄인다', () => {
    expect(labelFontSize(9)).toBeLessThan(labelFontSize(8))
    expect(labelFontSize(12)).toBeLessThan(labelFontSize(6))
  })

  it('긴 후보명은 말줄임표로 자른다', () => {
    expect(truncateLabel('짧음', 6)).toBe('짧음')
    expect(truncateLabel('아주아주긴후보이름입니다', 6)).toBe('아주아주긴…')
  })
})

describe('normalizeAngle', () => {
  it('음수와 큰 각도를 0~360 범위로 정규화한다', () => {
    expect(normalizeAngle(-90)).toBe(270)
    expect(normalizeAngle(720)).toBe(0)
    expect(normalizeAngle(450)).toBe(90)
  })
})
