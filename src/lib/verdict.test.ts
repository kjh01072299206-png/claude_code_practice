import { describe, expect, it } from 'vitest'
import {
  APPENDIX_TEMPLATES,
  OPENING_TEMPLATES,
  REASON_PHRASES,
  RETRY_NOTICES,
  STANDING_CLAUSES,
  buildVerdict,
  josa,
  withObjectParticle,
} from './verdict'
import { spaced } from './text'

/** 결정적 난수 생성기 (선형 합동법) */
function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

const FIXED_NOW = new Date(2026, 6, 28)

describe('템플릿 개수', () => {
  it('요구된 최소 개수를 만족한다', () => {
    expect(OPENING_TEMPLATES.length).toBeGreaterThanOrEqual(6)
    expect(REASON_PHRASES.length).toBeGreaterThanOrEqual(8)
    expect(APPENDIX_TEMPLATES.length).toBeGreaterThanOrEqual(5)
    expect(STANDING_CLAUSES.length).toBeGreaterThanOrEqual(3)
  })

  it('모든 도입 템플릿이 후보 자리표시자를 갖는다', () => {
    // 근거({reasons})는 선택이다. 법조문 인용형처럼 근거를 나열하지 않는
    // 문장도 있어야 6종이 "어순만 다른 한 문장"으로 보이지 않는다.
    for (const template of OPENING_TEMPLATES) {
      expect(template).toContain('{winner')
    }
    const withReasons = OPENING_TEMPLATES.filter((t) => t.includes('{reasons}'))
    expect(withReasons.length).toBeGreaterThanOrEqual(6)
  })

  it('모든 부록 템플릿이 탈락 후보 자리표시자를 갖는다', () => {
    for (const template of APPENDIX_TEMPLATES) {
      expect(template).toContain('{other')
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
      const verdict = buildVerdict({ winner, others, sessionNo: 27, random, now: FIXED_NOW })

      expect(verdict.body).toContain(winner)
      expect(verdict.fullText).toContain(spaced(winner))
      expect(verdict.winner).toBe(winner)
      expect(verdict.title).toBe('제27차 일상결정심의위원회 결정문')
      // 자리표시자가 남아 있으면 안 된다.
      expect(verdict.fullText).not.toContain('{')
    }
  })

  it('후보명의 $ 치환 시퀀스를 문자 그대로 보존한다', () => {
    // String.replace 에 문자열을 넘기면 $& $` $' $$ 가 특수 해석되어
    // 판결문이 깨지고 {winner} 자리표시자가 그대로 노출된다.
    const evil = "$&$`$'$$b"
    for (let seed = 1; seed <= 60; seed += 1) {
      const verdict = buildVerdict({
        winner: evil,
        others: [evil],
        sessionNo: 3,
        random: seededRandom(seed),
        now: FIXED_NOW,
      })
      expect(verdict.body).toContain(evil)
      expect(verdict.body).not.toContain('{winner')
      expect(verdict.fullText).not.toContain('{')
      if (verdict.appendix) expect(verdict.appendix).toContain(evil)
    }
  })

  it('다른 후보가 있으면 부록에 탈락 후보 중 하나를 언급한다', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const verdict = buildVerdict({
        winner: '마라탕',
        others: ['김치찌개', '샐러드'],
        sessionNo: 12,
        random: seededRandom(seed),
        now: FIXED_NOW,
      })

      expect(verdict.appendix).not.toBeNull()
      const mentionsOther = ['김치찌개', '샐러드'].some((o) =>
        (verdict.appendix as string).includes(o),
      )
      expect(mentionsOther).toBe(true)
    }
  })

  it('다른 후보가 없으면 부록을 만들지 않되 고지 문구는 항상 붙는다', () => {
    const verdict = buildVerdict({ winner: '혼밥', others: [], sessionNo: 1, now: FIXED_NOW })
    expect(verdict.appendix).toBeNull()
    expect(verdict.standingClause).not.toBe('')
    expect(verdict.fullText).toContain('고지')
  })

  it('특수문자만으로 이루어진 후보도 안전하게 처리한다', () => {
    const verdict = buildVerdict({
      winner: '<b>?</b>',
      others: ['A'],
      sessionNo: 3,
      now: FIXED_NOW,
    })
    expect(verdict.body).toContain('<b>?</b>')
  })

  it('표결 수치가 서로 모순되지 않는다', () => {
    for (let seed = 1; seed <= 400; seed += 1) {
      const { meta } = buildVerdict({
        winner: '마라탕',
        others: ['김치찌개', '샐러드'],
        sessionNo: 9,
        random: seededRandom(seed),
        now: FIXED_NOW,
      })
      const { quorum, attendance, votesFor, votesAgainst, votesAbstain } = meta.vote

      expect(attendance).toBeLessThanOrEqual(quorum)
      expect(votesFor + votesAgainst + votesAbstain).toBe(attendance)
      // 가결된 안건이므로 찬성은 출석 과반이어야 한다.
      expect(votesFor).toBeGreaterThan(attendance / 2)
      // 반대표가 있을 때만 반대 위원을 명시한다.
      expect(meta.dissenter === null).toBe(votesAgainst === 0)
      expect(meta.vote.unanimous).toBe(votesAgainst === 0 && votesAbstain === 0)
    }
  })

  it('문서번호와 시행일자가 주입된 날짜를 따른다', () => {
    const { meta } = buildVerdict({
      winner: '마라탕',
      others: [],
      sessionNo: 27,
      now: new Date(2026, 6, 28),
    })
    expect(meta.docNo).toBe('일상심의-2026-0728-제27호')
    expect(meta.dateText).toBe('2026. 07. 28.')
  })

  it('재심의 횟수에 따라 위원회의 인내심이 떨어진다', () => {
    const base = { winner: '마라탕', others: ['샐러드'], sessionNo: 5, now: FIXED_NOW }
    expect(buildVerdict({ ...base, retryCount: 0 }).retryNotice).toBeNull()
    expect(buildVerdict({ ...base, retryCount: 3 }).retryNotice).toContain('4회차')
    // 범위를 넘어가도 마지막 문구로 고정되고 undefined 가 새어 나오지 않는다.
    expect(buildVerdict({ ...base, retryCount: 99 }).retryNotice).toBe(
      RETRY_NOTICES[RETRY_NOTICES.length - 1],
    )
  })

  it('복사용 텍스트에 표결과 서명이 포함된다', () => {
    const verdict = buildVerdict({
      winner: '마라탕',
      others: ['샐러드'],
      sessionNo: 27,
      random: seededRandom(7),
      now: FIXED_NOW,
    })
    expect(verdict.fullText).toContain('일 상 결 정 심 의 위 원 회')
    expect(verdict.fullText).toContain('표 결')
    expect(verdict.fullText).toContain('일상심의-2026-0728-제27호')
    expect(verdict.fullText).toContain('(인)')
  })
})

describe('josa', () => {
  it('받침 유무에 따라 조사를 고른다', () => {
    expect(josa('김치찌개', '을/를')).toBe('를')
    expect(josa('제육볶음', '을/를')).toBe('을')
    expect(josa('마라탕', '이/가')).toBe('이')
    expect(josa('샐러드', '이/가')).toBe('가')
    expect(josa('쌀국수', '은/는')).toBe('는')
    expect(josa('짜장면', '은/는')).toBe('은')
    expect(josa('국수', '과/와')).toBe('와')
    expect(josa('밥', '과/와')).toBe('과')
  })

  it("'으로/로' 는 ㄹ 받침에서 '로' 를 쓴다", () => {
    expect(josa('서울', '으로/로')).toBe('로')
    expect(josa('부산', '으로/로')).toBe('으로')
    expect(josa('버스', '으로/로')).toBe('로')
  })

  it('한글이 아니면 두 형태를 병기한다', () => {
    expect(josa('pizza', '을/를')).toBe('을(를)')
    expect(josa('🍕', '이/가')).toBe('이(가)')
  })

  it('변형이 없는 조사는 그대로 돌려준다', () => {
    expect(josa('마라탕', '에')).toBe('에')
  })
})

describe('withObjectParticle', () => {
  it('따옴표와 목적격 조사를 함께 붙인다', () => {
    expect(withObjectParticle('김치찌개')).toBe('‘김치찌개’를')
    expect(withObjectParticle('제육볶음')).toBe('‘제육볶음’을')
    expect(withObjectParticle('pizza')).toBe('‘pizza’을(를)')
  })
})
