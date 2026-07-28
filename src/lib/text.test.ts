import { describe, expect, it } from 'vitest'
import {
  displayWidth,
  graphemeLength,
  isBlank,
  spaced,
  stripZeroWidth,
  takeGraphemes,
  toGraphemes,
  wrapByWidth,
} from './text'

describe('grapheme 단위 처리', () => {
  it('이모지를 반토막 내지 않는다', () => {
    // slice(0, n) 은 UTF-16 코드 유닛 기준이라 서로게이트 페어를 쪼갠다.
    expect('🍕🍔🍟'.slice(0, 3)).not.toBe(takeGraphemes('🍕🍔🍟', 3))
    expect(takeGraphemes('🍕🍔🍟🌭', 2)).toBe('🍕🍔')
    expect(takeGraphemes('🍕🍔🍟🌭', 99)).toBe('🍕🍔🍟🌭')
  })

  it('잘라낸 결과에 고아 서로게이트가 남지 않는다', () => {
    for (let n = 1; n <= 6; n += 1) {
      const cut = takeGraphemes('a🍕🍔👍b', n)
      // 짝 없는 상위/하위 서로게이트가 있으면 U+FFFD 로 깨져 보인다.
      expect(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(cut)).toBe(
        false,
      )
    }
  })

  it('한글 음절을 한 글자로 센다', () => {
    expect(graphemeLength('김치찌개')).toBe(4)
    expect(toGraphemes('김치')).toEqual(['김', '치'])
  })

  it('빈 길이 요청은 빈 문자열을 준다', () => {
    expect(takeGraphemes('마라탕', 0)).toBe('')
  })
})

describe('제로폭 문자', () => {
  it('trim 이 지우지 못하는 제로폭 문자를 제거한다', () => {
    const zwsp = '​'
    expect(zwsp.trim()).toBe(zwsp)
    expect(stripZeroWidth(zwsp)).toBe('')
    expect(isBlank(zwsp)).toBe(true)
    expect(isBlank(`  ${zwsp}\t`)).toBe(true)
    expect(isBlank('마라탕')).toBe(false)
  })
})

describe('displayWidth', () => {
  it('한글과 한자는 2, 영숫자는 1로 센다', () => {
    expect(displayWidth('abc')).toBe(3)
    expect(displayWidth('김치')).toBe(4)
    expect(displayWidth('審議')).toBe(4)
    expect(displayWidth('')).toBe(0)
  })
})

describe('wrapByWidth', () => {
  it('지정한 표시 폭을 넘지 않게 줄을 나눈다', () => {
    const text = '본 위원회는 후보별 실현 가능성을 종합 검토한 결과 마라탕을 채택하기로 의결함.'
    const lines = wrapByWidth(text, 20)
    for (const line of lines) {
      expect(displayWidth(line)).toBeLessThanOrEqual(20)
    }
    expect(lines.join(' ')).toBe(text)
  })

  it('공백 없는 긴 토큰은 강제로 자르지 않는다', () => {
    const lines = wrapByWidth('가'.repeat(30), 10)
    expect(lines).toHaveLength(1)
  })

  it('빈 줄을 보존한다', () => {
    expect(wrapByWidth('가\n\n나', 10)).toEqual(['가', '', '나'])
  })
})

describe('spaced', () => {
  it('글자 사이에 공백을 넣어 제목처럼 만든다', () => {
    expect(spaced('마라탕')).toBe('마 라 탕')
    expect(spaced('')).toBe('')
  })
})
