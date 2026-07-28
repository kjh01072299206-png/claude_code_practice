/**
 * 판결문 생성 순수 함수 모음.
 *
 * 실제 인공지능 분석을 수행하지 않는다. 무작위로 뽑힌 후보를
 * 가상의 "일상결정심의위원회" 형식 문서로 감싸 보여줄 뿐이다.
 */

export interface VerdictOptions {
  winner: string
  /** 선택되지 않은 나머지 후보들 */
  others: readonly string[]
  /** 결정문 회차 번호 */
  sessionNo: number
  /** 테스트 주입용 난수 생성기 */
  random?: () => number
}

export interface Verdict {
  sessionNo: number
  title: string
  winner: string
  /** 판결 본문 (도입 템플릿 + 심의 근거) */
  body: string
  /** 소수의견/부록. 다른 후보가 없으면 null */
  appendix: string | null
  /** 복사용 전체 텍스트 */
  fullText: string
}

/** 도입 템플릿 6종. {reasons} 와 {winner} 를 치환한다. */
export const OPENING_TEMPLATES: readonly string[] = [
  '본 위원회는 {reasons}을 종합적으로 검토한 결과, 오늘의 최종 선택으로 {winner} 채택하기로 의결했습니다.',
  '위원회는 제출된 후보 전부를 대상으로 {reasons}을 심사하였으며, 심의 끝에 {winner} 최종안으로 확정합니다.',
  '심의위원 전원이 출석한 가운데 {reasons}에 관한 논의가 있었고, 표결 결과 {winner} 오늘의 결정으로 가결하였습니다.',
  '위원회는 더 이상의 망설임이 공익을 해친다고 판단하여, {reasons}을 근거로 {winner} 즉시 시행하기로 결정합니다.',
  '{reasons}을 둘러싼 장시간의 토의가 있었으나 위원회는 결국 {winner} 오늘의 결론으로 선택하였습니다.',
  '본 안건에 대하여 위원회는 {reasons}을 성실히 대조·검토하였고, 그 결과 {winner} 단일안으로 의결합니다.',
]

/** 심의 근거 문구 8종 */
export const REASON_PHRASES: readonly string[] = [
  '후보별 실현 가능성',
  '현재의 심리적 여력',
  '미각적 정의(正義)',
  '잔여 예산의 현실',
  '오늘 날씨와의 정합성',
  '이동 거리 대비 만족도',
  '지난 결정과의 형평성',
  '결정 지연으로 인한 사회적 비용',
]

/** 부록/소수의견 문구 5종. {other} 를 치환한다. */
export const APPENDIX_TEMPLATES: readonly string[] = [
  '부록: {other} 측의 이의 제기는 다음 심의에서 성실히 검토하기로 했습니다.',
  '소수의견: 위원 1인은 {other} 강력히 지지하였으나, 다수의 뜻을 존중해 의견을 접었습니다.',
  '부록: {other} 대하여는 차기 회차 우선 상정 대상으로 기록해 두었습니다.',
  '소수의견: {other} 오늘 탈락한 것은 실력 부족이 아니라 순번의 문제였음을 명시합니다.',
  '부록: 방청석에서 {other} 연호하는 목소리가 있었으나 의사 진행에는 영향을 주지 않았습니다.',
]

/** 한글 마지막 글자에 받침이 있는지 판별한다. 한글이 아니면 null. */
function hasFinalConsonant(word: string): boolean | null {
  const last = word.trim().slice(-1)
  if (!last) return null
  const code = last.charCodeAt(0)
  if (code < 0xac00 || code > 0xd7a3) return null
  return (code - 0xac00) % 28 !== 0
}

/** 목적격 조사 (을/를) 를 붙인 따옴표 표현 */
export function withObjectParticle(word: string): string {
  const final = hasFinalConsonant(word)
  const particle = final === null ? '을(를)' : final ? '을' : '를'
  return `‘${word}’${particle}`
}

/** 부사격 조사 (에/에게 대신 '에') 처럼 쓰이는 '에 대하여' 대응용 따옴표 표현 */
export function quoted(word: string): string {
  return `‘${word}’`
}

/** 부록 템플릿마다 필요한 조사가 달라 템플릿별로 알맞게 조립한다. */
function buildAppendix(template: string, other: string): string {
  const final = hasFinalConsonant(other)
  const objectForm = withObjectParticle(other)
  const subjectForm = `${quoted(other)}${final === null ? '이(가)' : final ? '이' : '가'}`
  const topicForm = `${quoted(other)}${final === null ? '은(는)' : final ? '은' : '는'}`

  return template
    .replace('{other} 측의', `${quoted(other)} 측의`)
    .replace('{other} 강력히', `${objectForm} 강력히`)
    .replace('{other} 대하여는', `${quoted(other)}에 대하여는`)
    .replace('{other} 오늘 탈락한', `${subjectForm} 오늘 탈락한`)
    .replace('{other} 연호하는', `${objectForm} 연호하는`)
    .replace('{other}', topicForm)
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)]
}

/** 서로 다른 심의 근거 두 개를 뽑아 문장으로 잇는다. */
function pickReasons(random: () => number): string {
  const pool = [...REASON_PHRASES]
  const first = Math.floor(random() * pool.length)
  const [a] = pool.splice(first, 1)
  const second = Math.floor(random() * pool.length)
  const b = pool[second]
  return `${a}, 그리고 ${b}`
}

export function buildVerdict(options: VerdictOptions): Verdict {
  const { winner, others, sessionNo } = options
  const random = options.random ?? Math.random

  const opening = pick(OPENING_TEMPLATES, random)
  const reasons = pickReasons(random)
  const body = opening
    .replace('{reasons}', reasons)
    .replace('{winner}', withObjectParticle(winner))

  let appendix: string | null = null
  if (others.length > 0) {
    const other = pick(others, random)
    appendix = buildAppendix(pick(APPENDIX_TEMPLATES, random), other)
  }

  const title = `제${sessionNo}차 일상결정심의위원회 결정문`
  const fullText = [
    title,
    '',
    `최종 선택: ${winner}`,
    '',
    body,
    ...(appendix ? ['', appendix] : []),
    '',
    '— 일상결정심의위원회',
  ].join('\n')

  return { sessionNo, title, winner, body, appendix, fullText }
}
