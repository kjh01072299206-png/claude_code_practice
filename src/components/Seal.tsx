/**
 * 붉은 원형 직인(審議完了).
 *
 * 네이비와 골드로만 이루어진 화면에서 유일하게 등장하는 붉은색이라
 * 판결문이 확정되는 순간의 시각적 정점 역할을 한다.
 * 이미지 파일 없이 SVG 도형과 글자만으로 그린다.
 */

export interface SealProps {
  /** 화면에 읽히는 설명. 장식용이면 비워 둔다 */
  label?: string
}

export default function Seal({ label }: SealProps) {
  return (
    <svg
      className="seal"
      viewBox="0 0 100 100"
      role={label ? 'img' : 'presentation'}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <circle cx="50" cy="50" r="46" className="seal-ring-outer" />
      <circle cx="50" cy="50" r="38" className="seal-ring-inner" />
      <text className="seal-glyph" x="31" y="38">
        審
      </text>
      <text className="seal-glyph" x="69" y="38">
        議
      </text>
      <text className="seal-glyph" x="31" y="72">
        完
      </text>
      <text className="seal-glyph" x="69" y="72">
        了
      </text>
    </svg>
  )
}
