import { describe, expect, it } from 'vitest'
import {
  APPENDIX_TEMPLATES,
  OPENING_TEMPLATES,
  REASON_PHRASES,
  buildVerdict,
  withObjectParticle,
} from './verdict'

/** 0부터 1 직전까지 균등하게 훑는 결정적 난수 생성기 */
function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

describe('템플릿 개수', () => {
  it('요구된 최소 개수를 만족한다', () => {
    expect(OPENING_TEMPLATES.length).toBeGreaterThanOrEqual(6)
    expect(REASON_PHRASES.length).toBeGreaterThanOrEqual(8)
    expect(APPENDIX_TEMPLATES.length).toBeGreaterThanOrEqual(5)
  })

  it('모든 도입 템플릿이 후보와 근거 자리표시자를 갖는다', () => {
    for (const template of OPENING_TEMPLATES) {
      expect(template).toContain('{winner}')
      expect(template).toContain('{reasons}')
    }
  })

  it('모든 부록 템플릿이 탈락 후보 자리표시자를 갖는다', () => {
    for (const template of APPENDIX_TEMPLATES) {
      expect(template).toContain('{other}')
    }
  })
})

describe('buildVerdict', () => {
  const candidates = ['김치찌개', '마라탕', '제육볶음', '샐러드', '쌀국수']

  it('판결문에는 항상 선택된 후보명이 포함된다', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const random = seededRandom(seed)
      const winner = candidates[seed % candidates.length]
      const others = candidates.filter((c) => c !== winner)
      const verdict = buildVerdict({ winner, others, sessionNo: 27, random })

      expect(verdict.body).toContain(winner)
      expect(verdict.fullText).toContain(winner)
      expect(verdict.winner).toBe(winner)
      expect(verdict.title).toBe('제27차 일상결정심의위원회 결정문')
      // 자리표시자가 남아 있으면 안 된다.
      expect(verdict.fullText).not.toContain('{')
    }
  })

  it('다른 후보가 있으면 부록에 탈락 후보 중 하나를 언급한다', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const random = seededRandom(seed)
      const verdict = buildVerdict({
        winner: '마라탕',
        others: ['김치찌개', '샐러드'],
        sessionNo: 12,
        random,
      })

      expect(verdict.appendix).not.toBeNull()
      const mentionsOther = ['김치찌개', '샐러드'].some((o) =>
        (verdict.appendix as string).includes(o),
      )
      expect(mentionsOther).toBe(true)
      expect(verdict.fullText).toContain(verdict.appendix as string)
    }
  })

  it('다른 후보가 없으면 부록을 만들지 않는다', () => {
    const verdict = buildVerdict({ winner: '혼밥', others: [], sessionNo: 1 })
    expect(verdict.appendix).toBeNull()
  })

  it('특수문자만으로 이루어진 후보도 안전하게 처리한다', () => {
    const verdict = buildVerdict({ winner: '<b>?</b>', others: ['A'], sessionNo: 3 })
    expect(verdict.body).toContain('<b>?</b>')
    expect(verdict.body).toContain('을(를)')
  })
})

describe('withObjectParticle', () => {
  it('받침 유무에 따라 을/를 을 붙인다', () => {
    expect(withObjectParticle('김치찌개')).toBe('‘김치찌개’를')
    expect(withObjectParticle('쌀국수')).toBe('‘쌀국수’를')
    expect(withObjectParticle('제육볶음')).toBe('‘제육볶음’을')
    expect(withObjectParticle('pizza')).toBe('‘pizza’을(를)')
  })
})
