/**
 * 회전하는 4.8초 동안 옆에서 흐르는 심의 진행 로그.
 *
 * 자바스크립트 타이머를 쓰지 않는다. 회전 시작 시 목록을 한 번 마운트하고
 * 각 항목에 animation-delay 를 다르게 주면 CSS 가 알아서 순차 재생한다.
 * 마지막 항목("의사봉 3타")이 룰렛 정지와 같은 순간에 도착하도록 맞췄다.
 */

import { objectionLine, type TopicCategory } from './topics'

export interface DeliberationStep {
  /** 회전 시작 기준 경과 초 */
  at: number
  text: string
}

/** 유형과 무관한 기본 진행 순서. index 4 만 안건 유형에 따라 교체된다. */
const BASE_LOG: readonly DeliberationStep[] = [
  { at: 0.0, text: '개회를 선언함.' },
  { at: 0.5, text: '정족수 확인 — 재적 9인 중 7인 출석, 성립.' },
  { at: 1.1, text: '제출된 후보의 자격 요건을 심사 중…' },
  { at: 1.7, text: '위원 간 이견 발생. 위원장이 발언권을 조정함.' },
  { at: 2.3, text: '' },
  { at: 2.9, text: '정회(整會) — 위원장이 물을 마심.' },
  { at: 3.4, text: '속개. 토론 종결이 동의·재청됨.' },
  { at: 3.9, text: '거수로 표결에 들어감.' },
  { at: 4.4, text: '개표 중…' },
  { at: 4.7, text: '의결 성립. 의사봉 3타.' },
]

export function deliberationLogFor(category: TopicCategory): DeliberationStep[] {
  return BASE_LOG.map((step, index) =>
    index === 4 ? { at: step.at, text: objectionLine(category) } : step,
  )
}

export function formatTimecode(seconds: number): string {
  return `${seconds.toFixed(1)}s`
}
