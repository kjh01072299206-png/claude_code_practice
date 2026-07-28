/**
 * 의결 순간의 의사봉 3타.
 *
 * 화면 중앙에 "탕"이 세 번 어긋난 위치로 찍히고 화면이 짧게 번쩍인다.
 * 소리를 켜지 않은 사용자도 3타를 눈으로 본다.
 */
export default function GavelBurst() {
  return (
    <div className="gavel" aria-hidden="true">
      <span className="gavel-flash" />
      <span className="gavel-strike">탕</span>
      <span className="gavel-strike">탕</span>
      <span className="gavel-strike">탕</span>
    </div>
  )
}
