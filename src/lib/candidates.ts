/**
 * 후보 입력 문자열을 다루는 순수 함수 모음.
 * DOM/브라우저 API에 의존하지 않으므로 그대로 단위 테스트할 수 있다.
 */

import { graphemeLength, isBlank, stripZeroWidth, takeGraphemes } from './text'

export const MIN_CANDIDATES = 2
export const MAX_CANDIDATES = 12
export const MAX_CANDIDATE_LENGTH = 30

export interface CandidateParseResult {
  /** 공백 제거 + 빈 줄 제거 + 중복 제거를 마친 최종 후보 목록 (입력 순서 유지) */
  candidates: string[]
  /** 중복이라 제외된 항목 수 */
  duplicateCount: number
  /** 중복 제거 전, 내용이 있던 줄의 수 */
  filledLineCount: number
}

export type CandidateStatus = 'ok' | 'too-few' | 'too-many'

export interface CandidateValidation {
  status: CandidateStatus
  /** 사용자에게 보여줄 오류 문구. 정상이면 null */
  errorMessage: string | null
  /** 룰렛 시작 가능 여부 */
  canSpin: boolean
}

/** 한 줄을 후보 한 건으로 정규화한다. 파싱과 clamp가 같은 규칙을 쓰도록 공유한다. */
function normalizeLine(line: string, maxLength: number): string {
  return takeGraphemes(stripZeroWidth(line).trim(), maxLength)
}

/**
 * 각 줄을 최대 길이로 잘라낸다. textarea onChange 단계에서 호출해
 * 지나치게 긴 후보가 애초에 입력되지 않도록 막는다.
 *
 * 파싱과 달리 줄 구조와 후행 공백은 보존한다. 사용자가 타이핑하는 도중의
 * 커서 위치와 조합 중인 글자를 건드리면 안 되기 때문이다.
 */
export function clampLineLengths(raw: string, maxLength = MAX_CANDIDATE_LENGTH): string {
  return raw
    .split('\n')
    .map((line) => {
      // 선행 공백이 길이 예산을 잡아먹지 않도록 파싱과 동일하게 앞을 먼저 턴다.
      const lead = line.length - line.trimStart().length
      const body = line.slice(lead)
      if (graphemeLength(body) <= maxLength) return line
      return line.slice(0, lead) + takeGraphemes(body, maxLength)
    })
    .join('\n')
}

/** 줄바꿈 기준 파싱 → 공백/제로폭 제거 → 길이 제한 → 중복 제거 */
export function parseCandidates(raw: string): CandidateParseResult {
  const filled = raw
    .split(/\r\n|\r|\n/)
    .filter((line) => !isBlank(line))
    .map((line) => normalizeLine(line, MAX_CANDIDATE_LENGTH))
    .filter((line) => line.length > 0)

  const seen = new Set<string>()
  const candidates: string[] = []
  for (const item of filled) {
    if (seen.has(item)) continue
    seen.add(item)
    candidates.push(item)
  }

  return {
    candidates,
    duplicateCount: filled.length - candidates.length,
    filledLineCount: filled.length,
  }
}

/** 고유 후보 개수가 심의 가능한 범위인지 검증한다. */
export function validateCandidates(candidates: readonly string[]): CandidateValidation {
  if (candidates.length > MAX_CANDIDATES) {
    return {
      status: 'too-many',
      errorMessage: `후보는 최대 ${MAX_CANDIDATES}개까지 심의할 수 있습니다. 현재 ${candidates.length}개입니다.`,
      canSpin: false,
    }
  }
  if (candidates.length < MIN_CANDIDATES) {
    return {
      status: 'too-few',
      errorMessage: `심의를 개시하려면 후보가 최소 ${MIN_CANDIDATES}개 필요합니다. 현재 ${candidates.length}개입니다.`,
      canSpin: false,
    }
  }
  return { status: 'ok', errorMessage: null, canSpin: true }
}

/** "중복 후보 N개는 제외되었습니다." 안내 문구 */
export function duplicateNotice(duplicateCount: number): string | null {
  if (duplicateCount <= 0) return null
  return `중복 후보 ${duplicateCount}개는 제외되었습니다.`
}

export const SAMPLE_LUNCH_CANDIDATES: readonly string[] = [
  '김치찌개',
  '마라탕',
  '제육볶음',
  '샐러드',
  '쌀국수',
]
