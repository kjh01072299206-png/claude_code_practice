import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CANDIDATES_STORAGE_KEY,
  DEFAULT_SESSION_NO,
  readStoredSessionNo,
  readStoredText,
  writeStoredSessionNo,
  writeStoredText,
} from './storage'

interface StorageStub {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

const THROWING: StorageStub = {
  getItem: () => {
    throw new Error('storage blocked')
  },
  setItem: () => {
    throw new Error('quota exceeded')
  },
}

function installStorage(stub: StorageStub | 'throwing'): void {
  vi.stubGlobal('window', { localStorage: stub === 'throwing' ? THROWING : stub })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('readStoredText / writeStoredText', () => {
  it('정상 환경에서는 읽고 쓴다', () => {
    const store = new Map<string, string>()
    installStorage({
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => void store.set(k, v),
    })

    writeStoredText(CANDIDATES_STORAGE_KEY, '마라탕\n김치찌개')
    expect(readStoredText(CANDIDATES_STORAGE_KEY)).toBe('마라탕\n김치찌개')
  })

  it('localStorage 가 예외를 던져도 앱 오류로 이어지지 않는다', () => {
    installStorage('throwing')

    expect(() => writeStoredText(CANDIDATES_STORAGE_KEY, '마라탕')).not.toThrow()
    expect(readStoredText(CANDIDATES_STORAGE_KEY)).toBeNull()
  })

  it('window 자체가 없어도 안전하다 (SSR/워커)', () => {
    vi.stubGlobal('window', undefined)

    expect(readStoredText(CANDIDATES_STORAGE_KEY)).toBeNull()
    expect(() => writeStoredText(CANDIDATES_STORAGE_KEY, 'x')).not.toThrow()
  })
})

describe('readStoredSessionNo', () => {
  const cases: [string | null, number][] = [
    [null, DEFAULT_SESSION_NO],
    ['', DEFAULT_SESSION_NO],
    ['abc', DEFAULT_SESSION_NO],
    ['0', DEFAULT_SESSION_NO],
    ['-5', DEFAULT_SESSION_NO],
    ['NaN', DEFAULT_SESSION_NO],
    ['42', 42],
    ['42.9', 42],
    ['1e3', 1],
  ]

  it.each(cases)('저장값 %s → %i', (stored, expected) => {
    installStorage({
      getItem: () => stored,
      setItem: () => undefined,
    })
    expect(readStoredSessionNo()).toBe(expected)
  })

  it('쓰기 실패가 예외로 새어 나오지 않는다', () => {
    installStorage('throwing')
    expect(() => writeStoredSessionNo(31)).not.toThrow()
  })
})
