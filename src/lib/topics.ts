/**
 * 안건 유형 판별과 유형별 문구.
 *
 * 이 앱은 점심 메뉴 전용이 아니다. "공부할까 게임할까", "살까 말까",
 * "지금 할까 내일 할까" 같은 결정도 같은 무게로 다뤄야 한다.
 * 후보 목록에서 유형을 추정해 심의 근거를 갈아 끼운다.
 */

export type TopicCategory = 'food' | 'leisure' | 'work' | 'purchase' | 'general'

export interface TopicInfo {
  category: TopicCategory
  /** UI에 노출할 짧은 분류명 */
  label: string
  /** 결정문에 실릴 안건명 */
  agenda: string
}

const KEYWORDS: Record<Exclude<TopicCategory, 'general'>, readonly string[]> = {
  food: [
    '밥', '면', '국', '탕', '찌개', '볶음', '구이', '조림', '튀김', '전골',
    '치킨', '피자', '버거', '햄버거', '샌드위치', '파스타', '스테이크', '초밥',
    '회', '고기', '삼겹', '족발', '보쌈', '곱창', '분식', '김밥', '떡볶이',
    '라면', '국수', '쌀국수', '마라', '짜장', '짬뽕', '돈까스', '카레', '덮밥',
    '샐러드', '빵', '디저트', '케이크', '커피', '음료', '먹', '식사', '식당',
    '메뉴', '배달', '포장', '안주', '술', '맥주', '소주', '한식', '중식', '일식', '양식',
  ],
  leisure: [
    '게임', '롤', '배그', '영화', '드라마', '넷플', '왓챠', '유튜브', '웹툰',
    '만화', '애니', '산책', '운동', '헬스', '러닝', '조깅', '수영', '등산',
    '낮잠', '잠', '자기', '자자', '쉬', '눕', '휴식', '여행', '나들이', '전시',
    '공연', '콘서트', '노래방', '피시방', '쇼핑', '독서', '책', '음악', '악기',
    '놀', '취미', '뒹굴',
  ],
  work: [
    '공부', '과제', '숙제', '시험', '복습', '예습', '문제집', '인강', '강의',
    '코딩', '개발', '프로젝트', '논문', '보고서', '레포트', '리포트', '발표',
    '정리', '청소', '빨래', '설거지', '정돈', '일하', '업무', '회의', '메일',
    '이력서', '자소서', '지원', '취준', '자격증', '토익', '면접', '마감',
  ],
  purchase: [
    '사기', '살까', '구매', '구입', '지르', '결제', '주문', '장바구니', '환불',
    '중고', '할부', '가격', '원짜리', '지출', '소비', '참기', '아끼',
  ],
}

const AGENDA: Record<TopicCategory, { label: string; agenda: string }> = {
  food: { label: '식사', agenda: '식사 메뉴 선정의 건' },
  leisure: { label: '여가', agenda: '여가 활동 선정의 건' },
  work: { label: '업무·학업', agenda: '업무·학업 우선순위 결정의 건' },
  purchase: { label: '구매', agenda: '구매 여부 및 대상 결정의 건' },
  general: { label: '일반', agenda: '일상 선택지 결정의 건' },
}

/**
 * 후보 목록에서 안건 유형을 추정한다.
 * 어느 유형에도 걸리지 않으면 general 로 두고 범용 근거만 쓴다.
 */
export function detectCategory(candidates: readonly string[]): TopicCategory {
  if (candidates.length === 0) return 'general'

  const haystack = candidates.join(' ')
  const scores = new Map<TopicCategory, number>()

  for (const [category, keywords] of Object.entries(KEYWORDS) as [
    Exclude<TopicCategory, 'general'>,
    readonly string[],
  ][]) {
    let score = 0
    for (const keyword of keywords) {
      if (haystack.includes(keyword)) score += 1
    }
    if (score > 0) scores.set(category, score)
  }

  let best: TopicCategory = 'general'
  let bestScore = 0
  let tied = false
  for (const [category, score] of scores) {
    if (score > bestScore) {
      best = category
      bestScore = score
      tied = false
    } else if (score === bestScore) {
      tied = true
    }
  }

  // 동점이면 어느 쪽으로도 단정하지 않는다.
  return tied ? 'general' : best
}

export function topicInfo(category: TopicCategory): TopicInfo {
  return { category, ...AGENDA[category] }
}

/* ────────────────────── 심의 근거 ────────────────────── */

/** 어떤 결정에나 쓸 수 있는 범용 근거 14종 */
export const COMMON_REASONS: readonly string[] = [
  '후보별 실현 가능성에 관한 사항',
  '신청인의 잔여 심리적 여력',
  '금월 잔여 예산의 냉정한 현실',
  '금일 기상 조건과의 정합성',
  '직전 3회차 결정과의 형평성',
  '결정 지연에 따른 사회적 비용의 누적분',
  '동석자 전원의 암묵적 기대치',
  '별지 제2호 서식상의 가중치 배점',
  '재난 수준의 우유부단함에 대한 긴급 대응 필요성',
  '해당 후보를 선택하지 아니하였을 경우 예상되는 후회의 총량',
  '오늘따라 유난히 끌린다는 신청인 진술의 신빙성',
  '신청인이 이미 답을 정해놓았을 개연성',
  '내일의 신청인에게 전가될 부담의 규모',
  '선택 이후 예상되는 자기합리화의 난이도',
]

const CATEGORY_REASONS: Record<Exclude<TopicCategory, 'general'>, readonly string[]> = {
  food: [
    '미각적 정의(正義)의 실현 정도',
    '식후 졸음 유발 지수',
    '해당 후보의 최근 섭취 이력 및 그에 따른 피로도',
    '위원 1인이 어제 같은 것을 먹었다는 사실',
    '식사 시간의 물리적 잔여량',
    '국물의 유무에 관한 위원 간 견해차',
    '도보 이동 소요 시간 대비 기대 만족도',
    '금월 식비 지출의 가파른 추세',
  ],
  leisure: [
    '잔여 체력과 예상 소모량의 수지 균형',
    '해당 활동 종료 후 밀려올 허무감의 예상 강도',
    '내일 아침 기상 시각에 미칠 파급 효과',
    '이미 상당 시간 무엇을 할지 고르고만 있었다는 사실',
    '재미와 죄책감의 상충 관계',
    '혼자서도 성립 가능한 활동인지 여부',
    '침대와의 물리적 거리',
    '금주 중 동일 활동을 반복한 횟수',
  ],
  work: [
    '마감까지 남은 시간의 냉정한 계산',
    '착수 지연이 초래할 야간 노동의 규모',
    '집중력의 잔여 지분',
    '해당 과업을 이미 세 차례 미룬 전력',
    '완료 시 얻게 될 심리적 해방감의 크기',
    '지금 시작하지 아니할 경우 예상되는 자기혐오의 수준',
    '책상 정리를 먼저 하고 싶다는 충동의 진위 여부',
    '난이도 대비 성취감의 비율',
  ],
  purchase: [
    '통장 잔액과 희망 사항 사이의 격차',
    '해당 물품을 이미 보유하고 있을 가능성',
    '구매 후 사용 빈도에 관한 낙관적 추정의 신빙성',
    '장바구니 체류 기간',
    '"이건 소비가 아니라 투자"라는 신청인 주장의 타당성',
    '반품 절차의 번거로움',
    '동일 물품의 다음 세일 시점',
  ],
}

/** 해당 유형에서 쓸 수 있는 근거 전체 (범용 + 유형별) */
export function reasonsFor(category: TopicCategory): readonly string[] {
  if (category === 'general') return COMMON_REASONS
  return [...COMMON_REASONS, ...CATEGORY_REASONS[category]]
}

/** 심의 로그 중 유형별로 갈아 끼우는 한 줄 */
export function objectionLine(category: TopicCategory): string {
  switch (category) {
    case 'food':
      return '한 위원이 "아무거나"라고 발언하여 주의를 받음.'
    case 'leisure':
      return '한 위원이 "그냥 자자"고 발언하였으나 안건으로 성립하지 아니함.'
    case 'work':
      return '한 위원이 "내일 하자"고 발언하여 즉시 제지됨.'
    case 'purchase':
      return '한 위원이 "이건 사야 한다"고 발언하여 이해충돌 여부를 확인함.'
    default:
      return '한 위원이 "아무거나"라고 발언하여 주의를 받음.'
  }
}

/* ────────────────────── 예시 후보 ────────────────────── */

export interface SamplePreset {
  id: string
  /** 버튼에 표시할 이름 */
  label: string
  candidates: readonly string[]
}

export const SAMPLE_PRESETS: readonly SamplePreset[] = [
  {
    id: 'lunch',
    label: '점심 메뉴 불러오기',
    candidates: ['김치찌개', '마라탕', '제육볶음', '샐러드', '쌀국수'],
  },
  {
    id: 'evening',
    label: '오늘 저녁 뭐하지',
    candidates: ['공부하기', '게임하기', '운동하기', '영화 보기', '그냥 눕기'],
  },
  {
    id: 'weekend',
    label: '주말 계획',
    candidates: ['집에서 쉬기', '카페 가기', '등산', '전시회', '친구 만나기'],
  },
  {
    id: 'procrastinate',
    label: '미루기 심의',
    candidates: ['지금 당장 하기', '30분 뒤에 하기', '내일의 나에게 넘기기', '영원히 미루기'],
  },
]
