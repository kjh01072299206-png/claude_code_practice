import { describe, expect, it } from 'vitest'
import {
  MAX_CANDIDATES,
  MAX_CANDIDATE_LENGTH,
  MIN_CANDIDATES,
  clampLineLengths,
  duplicateNotice,
  parseCandidates,
  validateCandidates,
} from './candidates'
import { graphemeLength } from './text'

describe('parseCandidates', () => {
  it('빈 줄과 앞뒤 공백을 후보 목록에서 제외한다', () => {
    const raw = '  김치찌개  \n\n\t\n   \n마라탕\n\n  제육볶음\n'
    const result = parseCandidates(raw)

    expect(result.candidates).toEqual(['김치찌개', '마라탕', '제육볶음'])
    expect(result.filledLineCount).toBe(3)
    expect(result.duplicateCount).toBe(0)
  })

  it('CRLF 줄바꿈도 동일하게 처리한다', () => {
    expect(parseCandidates('가\r\n나\r\n').candidates).toEqual(['가', '나'])
  })

  it('중복 후보는 처음 한 번만 남기고 개수를 보고한다', () => {
    const result = parseCandidates('마라탕\n김치찌개\n마라탕\n  마라탕  \n김치찌개')

    expect(result.candidates).toEqual(['마라탕', '김치찌개'])
    expect(result.duplicateCount).toBe(3)
    expect(duplicateNotice(result.duplicateCount)).toBe('중복 후보 3개는 제외되었습니다.')
  })

  it('중복이 없으면 안내 문구를 만들지 않는다', () => {
    expect(duplicateNotice(0)).toBeNull()
  })

  it('후보 길이를 30자로 제한한다', () => {
    const long = 'ㄱ'.repeat(45)
    const result = parseCandidates(long)

    expect(result.candidates[0]).toHaveLength(MAX_CANDIDATE_LENGTH)
  })

  it('입력 단계 clamp 는 줄 구조를 유지한 채 각 줄만 자른다', () => {
    const clamped = clampLineLengths(`${'가'.repeat(40)}\n짧음`)

    expect(clamped.split('\n')[0]).toHaveLength(MAX_CANDIDATE_LENGTH)
    expect(clamped.split('\n')[1]).toBe('짧음')
  })

  it('30자 이내면 후행 공백과 줄 구조를 건드리지 않는다', () => {
    // 타이핑 중 커서 위치와 조합 중인 글자를 흔들면 안 된다.
    const typing = '김치찌개 \n마라'
    expect(clampLineLengths(typing)).toBe(typing)
  })

  it('선행 공백이 길이 예산을 잡아먹지 않는다', () => {
    const clamped = clampLineLengths(`${' '.repeat(30)}김치찌개`)
    expect(parseCandidates(clamped).candidates).toEqual(['김치찌개'])
  })

  it('이모지를 반토막 내지 않는다', () => {
    const { candidates } = parseCandidates(`a${'😀'.repeat(40)}`)
    // 고아 서로게이트가 남으면 원판과 판결문에 깨진 글자가 그대로 나간다.
    expect(
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(
        candidates[0],
      ),
    ).toBe(false)
    expect(graphemeLength(candidates[0])).toBe(MAX_CANDIDATE_LENGTH)
  })

  it('제로폭 문자만 있는 줄은 후보로 세지 않는다', () => {
    const zwsp = '​'
    const result = parseCandidates(`${zwsp}\n마라탕\n${zwsp}${zwsp}\n김치찌개`)
    expect(result.candidates).toEqual(['마라탕', '김치찌개'])
  })
})

describe('validateCandidates', () => {
  it('2개 미만이면 심의를 시작할 수 없다', () => {
    for (const list of [[], ['혼자']]) {
      const validation = validateCandidates(list)
      expect(validation.status).toBe('too-few')
      expect(validation.canSpin).toBe(false)
      expect(validation.errorMessage).toContain(String(MIN_CANDIDATES))
    }
  })

  it('2개 이상 12개 이하이면 통과한다', () => {
    for (let n = MIN_CANDIDATES; n <= MAX_CANDIDATES; n += 1) {
      const list = Array.from({ length: n }, (_, i) => `후보${i}`)
      const validation = validateCandidates(list)

      expect(validation.status).toBe('ok')
      expect(validation.canSpin).toBe(true)
      expect(validation.errorMessage).toBeNull()
    }
  })

  it('12개를 초과하면 오류를 반환한다', () => {
    const list = Array.from({ length: MAX_CANDIDATES + 1 }, (_, i) => `후보${i}`)
    const validation = validateCandidates(list)

    expect(validation.status).toBe('too-many')
    expect(validation.canSpin).toBe(false)
    expect(validation.errorMessage).toContain('13개')
  })

  it('중복 제거 후 개수를 기준으로 검증한다', () => {
    const { candidates } = parseCandidates('짜장면\n짜장면\n짜장면')
    expect(validateCandidates(candidates).status).toBe('too-few')
  })
})
