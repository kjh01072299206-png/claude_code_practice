import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { TransitionEvent as ReactTransitionEvent } from 'react'
import Wheel from './components/Wheel'
import {
  MAX_CANDIDATES,
  MAX_CANDIDATE_LENGTH,
  MIN_CANDIDATES,
  SAMPLE_LUNCH_CANDIDATES,
  clampLineLengths,
  duplicateNotice,
  parseCandidates,
  validateCandidates,
} from './lib/candidates'
import {
  SPIN_FALLBACK_MS,
  computeTargetRotation,
  normalizeAngle,
  pickWinnerIndex,
} from './lib/roulette'
import {
  CANDIDATES_STORAGE_KEY,
  readStoredSessionNo,
  readStoredText,
  writeStoredSessionNo,
  writeStoredText,
} from './lib/storage'
import { buildVerdict, type Verdict } from './lib/verdict'

type CopyStatus = 'idle' | 'copied' | 'failed'

interface SpinResult {
  winner: string
  verdict: Verdict
}

/** 회전 중 확정된 정보. 완료 처리 중복을 막기 위해 ref 로만 관리한다. */
interface PendingSpin {
  id: number
  winner: string
  others: string[]
}

export default function App() {
  const [rawInput, setRawInput] = useState<string>(() => readStoredText(CANDIDATES_STORAGE_KEY) ?? '')
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState<SpinResult | null>(null)
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle')
  const [reducedMotion, setReducedMotion] = useState(false)

  const pendingRef = useRef<PendingSpin | null>(null)
  const spinIdRef = useRef(0)
  const fallbackTimerRef = useRef<number | null>(null)
  const copyTimerRef = useRef<number | null>(null)
  const sessionNoRef = useRef<number>(readStoredSessionNo())
  const resultRef = useRef<HTMLElement | null>(null)

  const { candidates, duplicateCount } = useMemo(() => parseCandidates(rawInput), [rawInput])
  const validation = useMemo(() => validateCandidates(candidates), [candidates])
  const canSpin = validation.canSpin && !spinning
  const duplicateMessage = duplicateNotice(duplicateCount)

  /* 마지막 입력값 보존 */
  useEffect(() => {
    writeStoredText(CANDIDATES_STORAGE_KEY, rawInput)
  }, [rawInput])

  /* prefers-reduced-motion 추적 */
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(query.matches)
    const handler = (event: MediaQueryListEvent) => setReducedMotion(event.matches)
    query.addEventListener('change', handler)
    return () => query.removeEventListener('change', handler)
  }, [])

  /* 언마운트 시 타이머 정리 */
  useEffect(
    () => () => {
      if (fallbackTimerRef.current !== null) window.clearTimeout(fallbackTimerRef.current)
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    },
    [],
  )

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current)
      fallbackTimerRef.current = null
    }
  }, [])

  /**
   * 회전 완료 처리. transitionend 와 fallback timer 양쪽에서 호출되지만
   * spinId 대조로 정확히 한 번만 실행된다.
   */
  const finishSpin = useCallback(
    (spinId: number) => {
      const pending = pendingRef.current
      if (!pending || pending.id !== spinId) return
      pendingRef.current = null
      clearFallbackTimer()

      const sessionNo = sessionNoRef.current
      sessionNoRef.current = sessionNo + 1
      writeStoredSessionNo(sessionNo + 1)

      setSpinning(false)
      setCopyStatus('idle')
      setResult({
        winner: pending.winner,
        verdict: buildVerdict({ winner: pending.winner, others: pending.others, sessionNo }),
      })
    },
    [clearFallbackTimer],
  )

  const startSpin = useCallback(() => {
    if (!validation.canSpin || spinning || pendingRef.current !== null) return

    // 당첨 후보는 회전 시작 전에 단 한 번만 뽑는다.
    const winnerIndex = pickWinnerIndex(candidates.length)
    const winner = candidates[winnerIndex]
    const others = candidates.filter((_, index) => index !== winnerIndex)

    spinIdRef.current += 1
    const spinId = spinIdRef.current
    pendingRef.current = { id: spinId, winner, others }

    setResult(null)
    setCopyStatus('idle')

    const target = computeTargetRotation(rotation, winnerIndex, candidates.length)

    if (reducedMotion) {
      // 애니메이션 없이 최종 각도로 즉시 이동한 뒤 결과를 표시한다.
      setRotation(normalizeAngle(target))
      finishSpin(spinId)
      return
    }

    setSpinning(true)
    setRotation(target)
    clearFallbackTimer()
    fallbackTimerRef.current = window.setTimeout(() => finishSpin(spinId), SPIN_FALLBACK_MS)
  }, [
    candidates,
    clearFallbackTimer,
    finishSpin,
    reducedMotion,
    rotation,
    spinning,
    validation.canSpin,
  ])

  const handleTransitionEnd = useCallback(
    (event: ReactTransitionEvent<HTMLDivElement>) => {
      if (event.propertyName !== 'transform') return
      if (event.target !== event.currentTarget) return
      const pending = pendingRef.current
      if (!pending) return
      finishSpin(pending.id)
    },
    [finishSpin],
  )

  const handleInputChange = useCallback((value: string) => {
    setRawInput(clampLineLengths(value))
  }, [])

  const loadSample = useCallback(() => {
    setRawInput(SAMPLE_LUNCH_CANDIDATES.join('\n'))
    setResult(null)
    setCopyStatus('idle')
  }, [])

  const clearInput = useCallback(() => {
    setRawInput('')
    setResult(null)
    setCopyStatus('idle')
  }, [])

  const handleCopy = useCallback(async () => {
    if (!result) return
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = null
    }

    const text = result.verdict.fullText
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      await navigator.clipboard.writeText(text)
      setCopyStatus('copied')
      copyTimerRef.current = window.setTimeout(() => setCopyStatus('idle'), 2200)
    } catch {
      setCopyStatus('failed')
    }
  }, [result])

  /* 결과가 나오면 과하지 않게 시야로 끌어온다 */
  useEffect(() => {
    if (!result) return
    const node = resultRef.current
    if (!node?.scrollIntoView) return
    node.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' })
  }, [result, reducedMotion])

  const inputsDisabled = spinning

  return (
    <div className="app">
      <header className="masthead">
        <p className="masthead-seal" aria-hidden="true">
          審
        </p>
        <h1 className="masthead-title">일상결정심의위원회</h1>
        <p className="masthead-subtitle">망설임을 엄숙하게 종결합니다.</p>
        <p className="masthead-note">
          본 위원회는 인공지능 분석을 수행하지 않습니다. 모든 결정은 무작위 추첨으로 이루어지며,
          형식만 엄숙합니다.
        </p>
      </header>

      <main className="layout">
        <section className="card" aria-labelledby="input-heading">
          <h2 className="card-title" id="input-heading">
            제1호 안건 · 후보 접수
          </h2>
          <p className="card-help">후보를 한 줄에 하나씩 입력하세요.</p>

          <label className="visually-hidden" htmlFor="candidate-input">
            후보 목록 입력 (한 줄에 하나씩)
          </label>
          <textarea
            id="candidate-input"
            className="candidate-input"
            value={rawInput}
            onChange={(event) => handleInputChange(event.target.value)}
            disabled={inputsDisabled}
            rows={9}
            spellCheck={false}
            placeholder={'김치찌개\n마라탕\n제육볶음'}
            aria-describedby="candidate-rules candidate-status"
          />

          <p className="card-fineprint" id="candidate-rules">
            후보 한 개당 최대 {MAX_CANDIDATE_LENGTH}자, 최소 {MIN_CANDIDATES}개부터 최대{' '}
            {MAX_CANDIDATES}개까지 접수합니다.
          </p>

          <div className="button-row">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={loadSample}
              disabled={inputsDisabled}
              aria-label="예시 후보인 점심 메뉴 다섯 가지를 입력창에 불러오기"
            >
              점심 메뉴 불러오기
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={clearInput}
              disabled={inputsDisabled}
              aria-label="입력한 후보를 모두 비우기"
            >
              비우기
            </button>
          </div>

          <div className="status-block" id="candidate-status">
            <p className="status-count">심의 대상 {candidates.length}건</p>
            <div className="status-messages" role="status" aria-live="polite">
              {duplicateMessage ? (
                <p className="status-line status-notice">{duplicateMessage}</p>
              ) : null}
              {validation.errorMessage ? (
                <p className="status-line status-error">오류 · {validation.errorMessage}</p>
              ) : (
                <p className="status-line status-ok">확인 · 심의 개시 요건을 충족했습니다.</p>
              )}
              {spinning ? <p className="status-line status-notice">심의 진행 중 · 입력이 잠시 잠깁니다.</p> : null}
            </div>
          </div>
        </section>

        <section className="card wheel-card" aria-labelledby="wheel-heading">
          <h2 className="card-title" id="wheel-heading">
            제2호 안건 · 추첨 심의
          </h2>

          <div className="wheel-stage">
            <div className="wheel-pointer" aria-hidden="true" />
            <Wheel
              candidates={candidates}
              rotation={rotation}
              reducedMotion={reducedMotion}
              onSpinTransitionEnd={handleTransitionEnd}
            />
            <button
              type="button"
              className="hub-button"
              onClick={startSpin}
              disabled={!canSpin}
              aria-label={
                spinning
                  ? '심의 진행 중입니다'
                  : validation.canSpin
                    ? '룰렛을 돌려 심의를 시작합니다'
                    : '후보 수 요건을 충족해야 심의를 시작할 수 있습니다'
              }
            >
              {spinning ? '심의 중…' : '심의 시작'}
            </button>
          </div>

          <p className="wheel-caption">
            {candidates.length === 0
              ? '후보를 입력하면 원판이 구성됩니다.'
              : `원판에는 고유 후보 ${candidates.length}건이 등재되어 있습니다.`}
          </p>
        </section>
      </main>

      {result ? (
        <section
          className="card verdict-card"
          aria-labelledby="verdict-heading"
          ref={resultRef}
          tabIndex={-1}
        >
          <p className="verdict-badge">의결 완료</p>
          <h2 className="card-title verdict-title" id="verdict-heading">
            {result.verdict.title}
          </h2>

          <p className="verdict-label">최종 선택</p>
          <p className="verdict-winner">{result.winner}</p>

          <p className="verdict-body">{result.verdict.body}</p>
          {result.verdict.appendix ? (
            <p className="verdict-appendix">{result.verdict.appendix}</p>
          ) : null}
          <p className="verdict-sign">— 일상결정심의위원회</p>

          <div className="button-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={startSpin}
              disabled={!canSpin}
              aria-label="같은 후보로 다시 추첨하여 재심의를 요청합니다"
            >
              재심의 요청
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleCopy}
              aria-label="판결문 전문을 클립보드에 복사합니다"
            >
              판결문 복사
            </button>
          </div>

          <div className="copy-status" role="status" aria-live="polite">
            {copyStatus === 'copied' ? <p className="status-line status-ok">복사되었습니다.</p> : null}
            {copyStatus === 'failed' ? (
              <p className="status-line status-error">
                복사에 실패했습니다. 직접 선택해 복사해 주세요.
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      <footer className="colophon">
        <p>결정은 무작위 추첨입니다. 책임도 무작위로 나눠 가집시다.</p>
      </footer>
    </div>
  )
}
