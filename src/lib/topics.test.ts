import { describe, expect, it } from 'vitest'
import {
  COMMON_REASONS,
  SAMPLE_PRESETS,
  detectCategory,
  objectionLine,
  reasonsFor,
  topicInfo,
  type TopicCategory,
} from './topics'
import { parseCandidates, validateCandidates } from './candidates'

describe('detectCategory', () => {
  const cases: [string, readonly string[], TopicCategory][] = [
    ['점심 메뉴', ['김치찌개', '마라탕', '제육볶음', '쌀국수'], 'food'],
    ['저녁 활동', ['게임하기', '영화 보기', '산책', '그냥 눕기'], 'leisure'],
    ['해야 할 일', ['과제하기', '시험 공부', '보고서 정리', '방 청소'], 'work'],
    ['지름 심의', ['지금 사기', '장바구니에 두기', '중고로 사기'], 'purchase'],
    ['분류 불가', ['A', 'B', 'C'], 'general'],
    ['빈 목록', [], 'general'],
  ]

  it.each(cases)('%s → %s', (_name, candidates, expected) => {
    expect(detectCategory(candidates)).toBe(expected)
  })

  it('"공부할까 게임할까" 처럼 유형이 섞이면 단정하지 않는다', () => {
    // 동점이면 어느 한쪽으로 몰아가지 않고 범용 근거만 쓴다.
    expect(detectCategory(['공부하기', '게임하기'])).toBe('general')
  })

  it('음식이 아닌 안건에는 음식 관련 근거가 섞이지 않는다', () => {
    const foodOnly = reasonsFor('food').filter((r) => !COMMON_REASONS.includes(r))
    for (const category of ['leisure', 'work', 'purchase', 'general'] as const) {
      for (const reason of reasonsFor(category)) {
        expect(foodOnly).not.toContain(reason)
      }
    }
  })
})

describe('reasonsFor', () => {
  it('모든 유형이 근거를 충분히 갖는다', () => {
    for (const category of ['food', 'leisure', 'work', 'purchase', 'general'] as const) {
      // pickReasons 가 최대 3개를 중복 없이 뽑으므로 여유가 있어야 한다.
      expect(reasonsFor(category).length).toBeGreaterThanOrEqual(8)
      expect(new Set(reasonsFor(category)).size).toBe(reasonsFor(category).length)
    }
  })

  it('범용 근거는 모든 유형에 포함된다', () => {
    for (const category of ['food', 'leisure', 'work', 'purchase'] as const) {
      for (const reason of COMMON_REASONS) {
        expect(reasonsFor(category)).toContain(reason)
      }
    }
  })
})

describe('topicInfo / objectionLine', () => {
  it('모든 유형이 안건명과 이의 문구를 갖는다', () => {
    for (const category of ['food', 'leisure', 'work', 'purchase', 'general'] as const) {
      expect(topicInfo(category).agenda).toMatch(/의 건$/)
      expect(topicInfo(category).label.length).toBeGreaterThan(0)
      expect(objectionLine(category).length).toBeGreaterThan(0)
    }
  })
})

describe('SAMPLE_PRESETS', () => {
  it('요구된 "점심 메뉴 불러오기" 프리셋이 그대로 있다', () => {
    const lunch = SAMPLE_PRESETS.find((p) => p.label === '점심 메뉴 불러오기')
    expect(lunch?.candidates).toEqual(['김치찌개', '마라탕', '제육볶음', '샐러드', '쌀국수'])
  })

  it('음식 외 안건 프리셋도 제공한다', () => {
    const categories = SAMPLE_PRESETS.map((p) => detectCategory([...p.candidates]))
    expect(new Set(categories).size).toBeGreaterThan(1)
  })

  it('모든 프리셋이 그대로 심의 가능한 후보 목록이다', () => {
    for (const preset of SAMPLE_PRESETS) {
      const { candidates, duplicateCount } = parseCandidates(preset.candidates.join('\n'))
      expect(duplicateCount).toBe(0)
      expect(candidates).toEqual([...preset.candidates])
      expect(validateCandidates(candidates).canSpin).toBe(true)
    }
  })

  it('프리셋 id 와 라벨이 중복되지 않는다', () => {
    expect(new Set(SAMPLE_PRESETS.map((p) => p.id)).size).toBe(SAMPLE_PRESETS.length)
    expect(new Set(SAMPLE_PRESETS.map((p) => p.label)).size).toBe(SAMPLE_PRESETS.length)
  })
})
