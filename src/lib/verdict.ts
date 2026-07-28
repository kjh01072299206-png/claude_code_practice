/**
 * 판결문 생성 순수 함수 모음.
 *
 * 실제 인공지능 분석을 수행하지 않는다. 무작위로 뽑힌 후보를
 * 가상의 "일상결정심의위원회" 형식 문서로 감싸 보여줄 뿐이다.
 *
 * 문체 원칙: 존댓말이 아니라 개조식 명사형 종결(~함, ~임, ~사료됨)을 쓴다.
 * 존댓말은 사람이 말을 거는 톤이고, 개조식은 문서가 스스로 존재하는 톤이다.
 */

import { SPIN_DURATION_MS } from './roulette'
import { displayWidth, spaced, wrapByWidth } from './text'
import { COMMON_REASONS, reasonsFor, topicInfo, type TopicCategory } from './topics'

export interface VerdictOptions {
  winner: string
  /** 선택되지 않은 나머지 후보들 */
  others: readonly string[]
  /** 결정문 회차 번호 */
  sessionNo: number
  /** 안건 유형. 심의 근거와 안건명이 이에 따라 달라진다 */
  category?: TopicCategory
  /** 동일 후보로 재심의를 요청한 횟수. 0이면 최초 심의 */
  retryCount?: number
  /** 문서 날짜. 테스트에서 고정할 수 있도록 주입받는다 */
  now?: Date
  /** 테스트 주입용 난수 생성기 */
  random?: () => number
}

export interface VerdictVote {
  quorum: number
  attendance: number
  votesFor: number
  votesAgainst: number
  votesAbstain: number
  unanimous: boolean
}

export interface VerdictMeta {
  /** 일상심의-2026-0728-제27호 */
  docNo: string
  /** 안건명 (예: 여가 활동 선정의 건) */
  agenda: string
  /** 2026. 07. 28. */
  dateText: string
  retentionText: string
  /** 실제 룰렛 회전 시간과 정확히 일치시킨다 */
  elapsedText: string
  /** 위원 체감 시간 */
  perceivedText: string
  vote: VerdictVote
  /** 반대표를 던진 위원. 만장일치면 null */
  dissenter: string | null
  chair: string
  secretary: string
  members: string[]
  absentReason: string | null
}

export interface Verdict {
  sessionNo: number
  title: string
  winner: string
  /** 판결 본문 (도입 템플릿 + 심의 근거) */
  body: string
  /** 소수의견/부록. 다른 후보가 없으면 null */
  appendix: string | null
  /** 후보와 무관하게 항상 붙는 정형 고지 문구 */
  standingClause: string
  /** 재심의 반복 시 위원회의 인내심이 떨어지는 문구. 최초 심의면 null */
  retryNotice: string | null
  meta: VerdictMeta
  /** 복사용 전체 텍스트 */
  fullText: string
}

/* ────────────────────────── 조사 처리 ────────────────────────── */

/**
 * 한글 음절의 종성 인덱스를 반환한다. 받침이 없으면 0, 한글이 아니면 null.
 * (한글 음절 = 0xAC00 + 초성*588 + 중성*28 + 종성)
 */
function finalConsonantIndex(word: string): number | null {
  const trimmed = word.trim()
  if (!trimmed) return null
  const last = trimmed.slice(-1)
  const code = last.charCodeAt(0)
  if (code < 0xac00 || code > 0xd7a3) return null
  return (code - 0xac00) % 28
}

/** 한글 마지막 글자에 받침이 있는지 판별한다. 한글이 아니면 null. */
export function hasFinalConsonant(word: string): boolean | null {
  const index = finalConsonantIndex(word)
  return index === null ? null : index !== 0
}

/**
 * 조사를 고른다. pair 는 "받침있음/받침없음" 순서로 적는다. (예: '을/를')
 * 한글이 아니면 '을(를)' 처럼 병기한다.
 */
export function josa(word: string, pair: string): string {
  const [withBatchim, withoutBatchim] = pair.split('/')
  if (withoutBatchim === undefined) return withBatchim
  const index = finalConsonantIndex(word)
  if (index === null) return `${withBatchim}(${withoutBatchim})`
  if (index === 0) return withoutBatchim
  // '으로/로' 는 ㄹ 받침(종성 8)일 때 '로' 를 쓴다.
  if (withBatchim === '으로' && index === 8) return withoutBatchim
  return withBatchim
}

/** 목적격 조사를 붙인 따옴표 표현 */
export function withObjectParticle(word: string): string {
  return `‘${word}’${josa(word, '을/를')}`
}

/**
 * 템플릿의 슬롯을 채운다.
 *
 * - `{reasons}`        → 값을 그대로 삽입
 * - `{winner:을/를}`   → ‘값’ + 알맞은 조사
 *
 * 치환값을 함수로 넘기는 것이 핵심이다. String.replace 에 문자열을 넘기면
 * 값 안의 `$&`, `` $` ``, `$'`, `$$` 가 특수 치환 시퀀스로 해석되어
 * 사용자가 후보명에 `$&` 를 넣는 것만으로 판결문이 통째로 깨진다.
 */
function fillSlots(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)(?::([^}]+))?\}/g, (match, key: string, pair?: string) => {
    const value = values[key]
    if (value === undefined) return match
    if (pair === undefined) return value
    return `‘${value}’${josa(value, pair)}`
  })
}

/* ────────────────────────── 템플릿 ────────────────────────── */

/** 판결문 도입 템플릿 14종 */
export const OPENING_TEMPLATES: readonly string[] = [
  '본 위원회는 재적위원 전원에게 소집을 통지하고 정족수를 확인한 가운데 회의를 개최하였으며, {reasons}을 종합 검토한 결과 {winner:을/를} 금일의 최종안으로 채택함이 타당하다고 사료됨.',
  '본 안건은 「일상결정에 관한 기본법」 제3조 제2항에 근거하여 상정되었으며, 심의 결과 {winner:을/를} 원안대로 가결하였음을 이에 통지함.',
  '위원회는 {reasons}을 각각 별개의 항목으로 계량하였고, 합산 배점 최상위인 {winner:을/를} 이견 없이 선정하였음.',
  '장시간의 토의에도 불구하고 합의에 이르지 못하여 표결에 부친 결과, {winner:이/가} 과반의 지지를 얻어 가결되었음을 공고함.',
  '신청인의 망설임이 사회통념상 허용되는 범위를 명백히 초과하였다고 인정되는바, 위원회는 직권으로 {winner:을/를} 지정하는 바임.',
  '{reasons}에 관하여 상당한 이견이 있었으나, 회의 시간의 유한성을 고려할 때 {winner:을/를} 단일안으로 정리함이 상당하다고 인정됨.',
  '본 위원회는 인공지능·통계·직관 등 어떠한 고급 기법도 사용하지 아니하였음을 먼저 밝히며, 그럼에도 불구하고 {winner:을/를} 결정하였음을 엄숙히 선언함.',
  '제출된 후보 전부를 별지 제1호 서식에 따라 대조·검토한 결과, {reasons} 항목에서 우위를 보인 {winner:을/를} 최종 채택함.',
  '위원장은 더 이상의 심의가 실익이 없다고 판단하여 토론을 종결하였고, 이에 {winner:을/를} 금일의 결정으로 확정함.',
  '본 건은 긴급을 요하는 사안으로서 서면심의로 갈음하였으며, {reasons}을 근거로 {winner:을/를} 의결하였음.',
  '위원회는 {reasons}을 성실히 심사하였으며, 그 결과가 {winner:을/를} 가리키고 있다는 사실을 끝내 부인할 수 없었음.',
  '표결 결과 가부동수에 이르러 위원장이 결정권을 행사하였고, 그에 따라 {winner:을/를} 금일의 결론으로 함.',
  '심의 도중 한 위원이 "아무거나 좋다"고 발언한 바 있으나, 이는 안건으로 성립하지 아니하므로 기각하고 {winner:을/를} 채택함.',
  '본 위원회는 신청인이 이미 마음속으로 {winner:을/를} 정해두었을 가능성을 배제하지 아니하나, 절차의 존엄을 위하여 이를 정식 안건으로 의결함.',
]

/**
 * 어떤 안건에나 쓸 수 있는 범용 근거.
 * 음식·여가·업무·구매별 근거는 topics.ts 의 reasonsFor 가 여기에 얹어 준다.
 */
export const REASON_PHRASES: readonly string[] = COMMON_REASONS

/** 부록·소수의견 문구 13종 */
export const APPENDIX_TEMPLATES: readonly string[] = [
  '부록 제1항: {other:에} 대한 이의 제기가 접수되었으나, 접수 시각이 의결 종료 이후인 관계로 이를 각하함.',
  '소수의견: 위원 1인은 {other:을/를} 끝까지 지지하였으며, 본인의 의견을 회의록에 남겨줄 것을 요구하였기에 이를 기록에 부기함.',
  '부록 제2항: {other:은/는} 금일 탈락하였으나 이는 후보의 자질 문제가 아니라 순번의 문제였음을 위원회 명의로 확인함.',
  '별지: 방청석에서 {other:을/를} 연호하는 소리가 있었으나, 방청인에게는 의결권이 없으므로 의사 진행에 영향을 주지 아니하였음.',
  '부록 제3항: {other:을/를} 차기 회차 우선 상정 대상으로 등재하였으며, 등재 사실 외에 그 어떠한 것도 보장하지 아니함.',
  '소수의견: {other:을/를} 지지한 위원은 표결 직후 "그럴 줄 알았다"고 발언하였으나, 이는 공식 발언으로 인정하지 아니함.',
  '부록 제4항: {other:에} 관한 자료는 폐기하지 아니하고 3년간 보존하되, 열람 청구에는 응하지 아니함.',
  '별지 제3호: {other:은/는} 심의 과정에서 세 차례 언급되었으나, 언급 횟수는 의결에 영향을 미치지 아니함을 밝힘.',
  '부록 제5항: 위원회는 {other:이/가} 더 나은 선택이었을 가능성을 부정하지 아니하나, 이미 의결이 종료되었으므로 논의의 실익이 없다고 판단함.',
  '소수의견: 위원 2인이 {other:을/를} 지지하며 퇴장하였으나, 정족수에 영향이 없어 회의는 정상 진행되었음.',
  '부록 제6항: {other:은/는} 오늘의 결정과 무관하게 여전히 훌륭한 후보였음을 위원 전원 명의로 부기함.',
  '별지: {other:에} 대하여는 심의 자체가 이루어지지 아니하였다는 지적이 있었으나, 위원회는 이를 심의하지 아니하기로 심의함.',
  '소수의견: 한 위원이 {other:과/와} 본 건을 함께 선택할 것을 제안하였으나, 이는 예산 및 물리적 시간의 제약으로 부결되었음.',
]

/** 후보와 무관하게 항상 붙는 고지 문구 */
export const STANDING_CLAUSES: readonly string[] = [
  '고지: 본 결정에 불복하는 경우 「재심의 요청」을 통하여 재심을 청구할 수 있음. 청구 횟수에는 제한이 없으나, 그 결과에 대한 책임은 전적으로 청구인이 부담함.',
  '고지: 본 결정문은 신청인의 후회를 방지하지 아니하며, 후회는 신청인의 고유 권한임을 안내함.',
  '고지: 본 위원회는 결정을 대행할 뿐 결과를 책임지지 아니하며, 이는 위원회 설립 취지에 명시된 사항임.',
  '고지: 본 문서는 전자적으로 생성되었으므로 서명 또는 날인이 없어도 유효함. 다만 아래에 날인되어 있음.',
]

/** 재심의 반복 횟수별 위원회의 인내심. 인덱스 = 재심의 횟수 */
export const RETRY_NOTICES: readonly (string | null)[] = [
  null,
  '비고: 본 건은 재심 청구에 따른 재심의 결과임. 위원회는 최초 결정과 다른 결론에 도달할 수 있으나, 그것이 최초 결정이 잘못되었다는 의미는 아님.',
  '비고: 신청인의 3회차 재심 청구를 확인함. 위원회는 이를 위원회에 대한 불신으로 해석할 소지가 있다고 보나, 청구권 자체는 존중함.',
  '경고: 4회차 재심 청구임. 위원회는 신청인이 원하는 답이 이미 정해져 있다고 판단하며, 그 답을 스스로 아실 것으로 사료됨.',
  '각하: 5회차 이상의 재심 청구는 심의 남용에 해당하므로 각하함. 다만 각하 사유를 설명하는 과정에서 부득이 결과를 산출하였기에 이를 위에 첨부함.',
]

/** 위원 성씨 (한자 병기) */
const SURNAMES: readonly string[] = [
  '김(金)',
  '이(李)',
  '박(朴)',
  '최(崔)',
  '정(鄭)',
  '강(姜)',
  '조(趙)',
  '윤(尹)',
  '임(林)',
  '한(韓)',
  '오(吳)',
  '서(徐)',
]

const ABSENT_REASONS: readonly string[] = [
  '사전 서면으로 위임장을 제출하였음',
  '타 위원회 중복 출석으로 불참하였음',
  '연락이 닿지 아니하였음',
]

/* ────────────────────────── 조립 ────────────────────────── */

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))]
}

/** 서로 다른 심의 근거 2~3개를 뽑아 문장으로 잇는다. */
function pickReasons(random: () => number, source: readonly string[]): string {
  const pool = [...source]
  const wanted = random() < 0.35 ? 3 : 2
  const chosen: string[] = []
  for (let i = 0; i < wanted; i += 1) {
    const at = Math.min(pool.length - 1, Math.floor(random() * pool.length))
    chosen.push(pool.splice(at, 1)[0])
  }
  if (chosen.length === 2) {
    const connector = pick(['그리고', '및', '아울러'], random)
    return `${chosen[0]}, ${connector} ${chosen[1]}`
  }
  return `${chosen[0]}, ${chosen[1]}, 및 ${chosen[2]}`
}

/** 위원 명단과 표결 결과를 만든다. 렌더링이 아니라 여기서 한 번만 뽑는다. */
function buildMeta(
  sessionNo: number,
  candidateCount: number,
  category: TopicCategory,
  now: Date,
  random: () => number,
): VerdictMeta {
  const quorum = 9
  const absent = Math.floor(random() * 3)
  const attendance = quorum - absent

  const abstain = random() < 0.4 ? 1 : 0
  const majority = Math.floor(attendance / 2) + 1
  const maxAgainst = Math.max(0, attendance - abstain - majority)
  const against = Math.min(maxAgainst, Math.floor(random() * 3))
  const votesFor = attendance - against - abstain
  const unanimous = against === 0 && abstain === 0

  const pool = [...SURNAMES]
  const takeName = (): string => {
    const at = Math.min(pool.length - 1, Math.floor(random() * pool.length))
    const surname = pool.splice(at, 1)[0]
    const [hangul, hanja] = surname.split('(')
    return `${hangul}모(${hanja.replace(')', '')}某)`
  }

  const chair = takeName()
  const secretary = takeName()
  const members: string[] = []
  for (let i = 0; i < Math.max(0, attendance - 2); i += 1) members.push(takeName())

  const dissenter = against > 0 ? (members[0] ?? chair) : null

  const pad = (value: number) => String(value).padStart(2, '0')
  const yyyy = now.getFullYear()
  const mm = pad(now.getMonth() + 1)
  const dd = pad(now.getDate())

  const perceivedMinutes = candidateCount * 41 + Math.floor(random() * 40)
  const perceivedText =
    perceivedMinutes >= 60
      ? `${Math.floor(perceivedMinutes / 60)}시간 ${perceivedMinutes % 60}분`
      : `${perceivedMinutes}분`

  return {
    docNo: `일상심의-${yyyy}-${mm}${dd}-제${sessionNo}호`,
    agenda: topicInfo(category).agenda,
    dateText: `${yyyy}. ${mm}. ${dd}.`,
    retentionText: '3년',
    elapsedText: `${(SPIN_DURATION_MS / 1000).toFixed(1)}초`,
    perceivedText,
    vote: { quorum, attendance, votesFor, votesAgainst: against, votesAbstain: abstain, unanimous },
    dissenter,
    chair,
    secretary,
    members,
    absentReason: absent > 0 ? pick(ABSENT_REASONS, random) : null,
  }
}

const RULE_WIDTH = 42

function centerLine(text: string, width = RULE_WIDTH): string {
  const pad = Math.max(0, Math.floor((width - displayWidth(text)) / 2))
  return ' '.repeat(pad) + text
}

/** 좌우를 정확히 채워 세로 괘선이 어긋나지 않게 한다. */
function boxLine(text: string, width = RULE_WIDTH): string {
  const used = displayWidth(text)
  const left = Math.max(0, Math.floor((width - used) / 2))
  const right = Math.max(0, width - used - left)
  return `║${' '.repeat(left)}${text}${' '.repeat(right)}║`
}

/** 메신저에 붙여넣어도 문서로 보이도록 괘선을 두른 복사용 텍스트 */
function buildFullText(verdict: Omit<Verdict, 'fullText'>): string {
  const { meta, vote } = { meta: verdict.meta, vote: verdict.meta.vote }
  const wrap = (text: string) => wrapByWidth(text, RULE_WIDTH - 4).map((line) => `  ${line}`)

  const lines: string[] = [
    `╔${'═'.repeat(RULE_WIDTH)}╗`,
    boxLine('일 상 결 정 심 의 위 원 회'),
    `╚${'═'.repeat(RULE_WIDTH)}╝`,
    `  문서번호  ${meta.docNo}`,
    `  안 건 명  ${meta.agenda}`,
    `  시행일자  ${meta.dateText}     보존기간  ${meta.retentionText}`,
    '─'.repeat(RULE_WIDTH + 2),
    '',
    centerLine(verdict.title),
    '',
    `  최종 선택 ▶  ${spaced(verdict.winner)}`,
    '',
    ...wrap(verdict.body),
    '',
    '  ─ 표 결 ─',
    vote.unanimous
      ? `  재적 ${vote.quorum} · 출석 ${vote.attendance} · 만장일치 가결`
      : `  재적 ${vote.quorum} · 출석 ${vote.attendance} · 찬성 ${vote.votesFor} · 반대 ${vote.votesAgainst} · 기권 ${vote.votesAbstain}`,
    `  심의 소요 ${meta.elapsedText} (위원 체감 ${meta.perceivedText})`,
  ]

  if (verdict.appendix) {
    lines.push('', ...wrap(verdict.appendix))
  }
  if (verdict.retryNotice) {
    lines.push('', ...wrap(verdict.retryNotice))
  }
  lines.push('', ...wrap(verdict.standingClause))
  lines.push(
    '─'.repeat(RULE_WIDTH + 2),
    centerLine('일상결정심의위원회  위원장  (인)'),
    '',
  )

  return lines.join('\n')
}

export function buildVerdict(options: VerdictOptions): Verdict {
  const { winner, others, sessionNo } = options
  const random = options.random ?? Math.random
  const now = options.now ?? new Date()
  const retryCount = options.retryCount ?? 0
  const category = options.category ?? 'general'

  const opening = pick(OPENING_TEMPLATES, random)
  const reasons = pickReasons(random, reasonsFor(category))
  const body = fillSlots(opening, { reasons, winner })

  let appendix: string | null = null
  if (others.length > 0) {
    const other = pick(others, random)
    appendix = fillSlots(pick(APPENDIX_TEMPLATES, random), { other })
  }

  const standingClause = pick(STANDING_CLAUSES, random)
  const retryNotice =
    RETRY_NOTICES[Math.min(retryCount, RETRY_NOTICES.length - 1)] ?? null

  const meta = buildMeta(sessionNo, others.length + 1, category, now, random)
  const title = `제${sessionNo}차 일상결정심의위원회 결정문`

  const partial: Omit<Verdict, 'fullText'> = {
    sessionNo,
    title,
    winner,
    body,
    appendix,
    standingClause,
    retryNotice,
    meta,
  }

  return { ...partial, fullText: buildFullText(partial) }
}
