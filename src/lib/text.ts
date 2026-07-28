/**
 * 문자열 처리 순수 함수 모음.
 *
 * 자바스크립트의 String.length / slice 는 UTF-16 코드 유닛 단위라
 * 이모지(서로게이트 페어)나 ZWJ 결합 문자를 반토막 낸다.
 * 사용자 입력을 다루는 모든 자르기는 여기 있는 grapheme 단위 함수를 쓴다.
 */

type Segmenter = { segment(input: string): Iterable<{ segment: string }> }

const segmenter: Segmenter | null = (() => {
  const ctor = (Intl as unknown as { Segmenter?: new (
    locale: string,
    options: { granularity: 'grapheme' },
  ) => Segmenter }).Segmenter
  if (!ctor) return null
  try {
    return new ctor('ko', { granularity: 'grapheme' })
  } catch {
    return null
  }
})()

/** 문자열을 사람이 인식하는 글자(grapheme) 배열로 쪼갠다. */
export function toGraphemes(input: string): string[] {
  if (segmenter) {
    const out: string[] = []
    for (const { segment } of segmenter.segment(input)) out.push(segment)
    return out
  }
  // Intl.Segmenter 미지원 환경 폴백: 최소한 서로게이트 페어는 보존한다.
  return [...input]
}

export function graphemeLength(input: string): number {
  return toGraphemes(input).length
}

/** 앞에서부터 max 글자만 남긴다. 글자를 쪼개지 않는다. */
export function takeGraphemes(input: string, max: number): string {
  if (max <= 0) return ''
  const graphemes = toGraphemes(input)
  if (graphemes.length <= max) return input
  return graphemes.slice(0, max).join('')
}

/** 제로폭 문자 제거. trim() 은 ZWSP(​) 를 지우지 못한다. */
export function stripZeroWidth(input: string): string {
  return input.replace(/[​-‍⁠﻿]/g, '')
}

/** 눈에 보이는 내용이 없는 줄인지 판정한다. */
export function isBlank(input: string): boolean {
  return stripZeroWidth(input).trim().length === 0
}

/** 한글·한자·전각은 폭 2, 그 외는 1로 센다. 고정폭 문서 정렬용. */
export function displayWidth(input: string): number {
  let width = 0
  for (const ch of toGraphemes(input)) {
    const code = ch.codePointAt(0) ?? 0
    const wide =
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0xa4cf) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe30 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6)
    width += wide ? 2 : 1
  }
  return width
}

/**
 * 지정한 표시 폭으로 수동 줄바꿈한다.
 * 메신저에 붙여넣었을 때 자동 줄바꿈이 괘선 정렬을 깨뜨리는 것을 막는다.
 */
export function wrapByWidth(text: string, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    if (paragraph === '') {
      lines.push('')
      continue
    }
    let current = ''
    for (const word of paragraph.split(' ')) {
      const candidate = current === '' ? word : `${current} ${word}`
      if (displayWidth(candidate) > maxWidth && current !== '') {
        lines.push(current)
        current = word
      } else {
        current = candidate
      }
    }
    if (current !== '') lines.push(current)
  }
  return lines
}

/** '마라탕' → '마 라 탕'. 제목처럼 보이게 자간을 벌린다. */
export function spaced(input: string): string {
  return toGraphemes(input).join(' ')
}
