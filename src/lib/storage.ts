/**
 * localStorage 접근 래퍼.
 * 사생활 보호 모드, 용량 초과, 차단된 스토리지 등에서 예외가 발생해도
 * 앱 전체가 죽지 않도록 모든 접근을 try/catch 로 감싼다.
 */

export const CANDIDATES_STORAGE_KEY = 'ddc:candidates:v1'
export const SESSION_STORAGE_KEY = 'ddc:session-no:v1'

/** 결정문 회차 시작 번호 */
export const DEFAULT_SESSION_NO = 27

export function readStoredText(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStoredText(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // 저장 실패는 조용히 무시한다. 저장은 편의 기능일 뿐이다.
  }
}

export function readStoredSessionNo(): number {
  const raw = readStoredText(SESSION_STORAGE_KEY)
  if (raw === null) return DEFAULT_SESSION_NO
  const parsed = Number.parseInt(raw, 10)
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_SESSION_NO
  return parsed
}

export function writeStoredSessionNo(value: number): void {
  writeStoredText(SESSION_STORAGE_KEY, String(value))
}
