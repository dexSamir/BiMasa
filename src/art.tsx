const ink = "#192542";
const colors = ["#ff986b", "#82dabe", "#ffcf49", "#a99afb", "#8dcaff"];
function Face({ x = 0, y = 0, s = 1, wink = false }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={ink} stroke="none">
      <ellipse cx="-19" cy="0" rx="4.5" ry="8" />
      {wink ? (
        <path d="M13 1q6-9 13 0" fill="none" stroke={ink} strokeWidth="4" />
      ) : (
        <ellipse cx="19" rx="4.5" ry="8" />
      )}
      <path
        d="M-9 9Q0 23 10 9"
        fill="none"
        stroke={ink}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      {[-30, 30].map((v) => (
        <ellipse
          key={v}
          cx={v}
          cy="10"
          rx="8"
          ry="4"
          fill="#fa6d65"
          opacity=".72"
        />
      ))}
    </g>
  );
}
function Star({ x = 0, y = 0, s = 1, angle = 0 }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${s})`}>
      <path
        fill="#ffd044"
        d="M-17 -42Q0 -91 17 -42L24 -28 54 -23Q82 -20 57 5L41 21 46 49Q50 78 20 61L0 50 -23 63Q-52 76 -45 45L-41 21 -60 2Q-83 -23 -51 -25L-24 -28Z"
      />
      <Face y={6} wink />
    </g>
  );
}
function Cat() {
  return (
    <>
      <path
        fill="#ff9264"
        d="M-63 38Q-72 20 -59 -46Q-56 -68 -22 -39Q0 -44 20 -39Q55 -70 58 -46Q68 10 62 38Q0 80 -63 38Z"
      />
      <Face />
      <path
        d="M-46 1l-20 -5m20 15-20 4M46 1l20 -5m-20 15 20 4"
        strokeWidth={3}
      />
    </>
  );
}
export function Avatar({ n = 0, size = 44 }: { n?: number; size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="-76 -76 152 152"
      style={{
        borderRadius: "50%",
        background: ["#ffe2c9", "#d1f3eb", "#fff0be", "#e2dcff", "#d7ecff"][n],
      }}
      stroke={ink}
      strokeWidth={4}
      strokeLinejoin="round"
    >
      <g transform="translate(0 14)">
        {n === 0 ? (
          <Cat />
        ) : n === 2 ? (
          <Star />
        ) : (
          <>
            <rect
              x="-53"
              y="-55"
              width="106"
              height="130"
              rx={n === 3 ? 30 : 55}
              fill={colors[n]}
            />
            <Face wink={n === 1} />
          </>
        )}
      </g>
    </svg>
  );
}
function Spark({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      fill="#fff9db"
      strokeWidth="2.4"
      d="M0 -17Q3 -3 14 0Q3 3 0 17Q-3 3 -14 0Q-3 -3 0 -17Z"
    />
  );
}
export function Hero() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 560 260"
      stroke={ink}
      strokeWidth={4.3}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path
        stroke="none"
        fill="#fff"
        opacity=".66"
        d="M1 260Q1 229 22 230Q26 151 93 171L427 166Q455 83 511 136Q543 124 555 186Q560 209 560 260Z"
      />
      <Spark x={61} y={83} />
      <Spark x={487} y={52} s={0.8} />
      <Spark x={194} y={38} s={0.69} />
      <g transform="translate(275 116) rotate(-6)">
        <rect x="-69" y="-84" width="138" height="186" rx="67" fill="#68d6ac" />
        <path
          d="M-32 -74q-1 -29 28 -20q21 8 29 -9q4 23 -14 26"
          fill="#68d6ac"
        />
        <Face s={1.2} y={-20} />
        <path d="M-38 25q10 -17 21 2l20 36h-60Z" fill="#68d6ac" />
      </g>
      <g transform="translate(148 153) rotate(10) scale(1.25)">
        <Cat />
      </g>
      <g transform="translate(416 151) rotate(12)">
        <Star s={1.35} />
      </g>
      <path d="M25 265Q31 181 274 181T530 265Z" fill="#5676f3" />
      {["#ff826a", "#ffcf49", "#71dbb7"].map((color, i) => (
        <g
          key={i}
          transform={
            "translate(" + (215 + i * 52) + " 220) rotate(" + (i - 1) * 13 + ")"
          }
        >
          <rect
            x="-24"
            y="-18"
            width="47"
            height="34"
            rx="5"
            fill={color}
            strokeWidth="3"
          />
          <path d="M-9 0L0 -10 9 0 0 10Z" fill="#fff" strokeWidth="2" />
        </g>
      ))}
      <path d="M111 205q10 -26 36 -18t9 26q-34 17 -45 -8Z" fill="#ff9264" />
      <path d="M349 180q12 -25 33 -7t-2 27q-39 4 -31 -20Z" fill="#ffcf49" />
      <g transform="translate(331 42) rotate(9)">
        <path
          d="M0 0q0 -26 37 -26t37 26q0 30-47 24L10 34l2 -14Q0 15 0 0Z"
          fill="white"
        />
        <path
          d="M37 12C-1 -12 34 -20 37 -7C45 -21 72 -9 37 12Z"
          fill="#ff765f"
          strokeWidth={2.5}
        />
      </g>
      <path
        d="M78 113l-16 -9m28 -5-7 -18m401 77 15 -10m-9 24 17 -1"
        fill="none"
      />
    </svg>
  );
}
export function Art({ g }: { g: number }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 240 150"
      stroke={ink}
      strokeWidth={4}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <Spark x={34} y={48} s={0.62} />
      <Spark x={207} y={98} s={0.54} />
      <Spark x={181} y={24} s={0.43} />
      {g === 4 ? (
        <g transform="translate(117 78) rotate(-14)">
          <circle r="58" fill="#80caff" />
          <ellipse rx="32" ry="58" fill="none" />
          <path
            d="M-57 0H57M-50 -29Q0 -15 50 -29M-50 29Q0 15 50 29"
            fill="none"
          />
          <path
            d="M-43 -40l22 -13 16 4 5 18 -19 10 -6 15 -16 -12Z M-17 1l25 4 7 12 -26 32 -6 -23 -12 -12Z"
            fill="#88e3bc"
          />
          <path d="M16 -21L92 -44 58 19 46 -9Z" fill="#fffaf0" />
          <path d="M46 -9L92 -44 51 2 39 14Z" fill="#ffcb53" />
          <g transform="translate(-55 23) rotate(30)">
            <rect
              x="-19"
              y="-27"
              width="42"
              height="55"
              rx="6"
              fill="#ff9776"
            />
            <circle cy="-4" r="10" fill="#ffd565" />
            <path d="M-9 15H10" />
          </g>
        </g>
      ) : g === 0 ? (
        ["#6f99fc", "#ffcd48", "#ff8569"].map((c, i) => (
          <g
            key={i}
            transform={`translate(${84 + 36 * i} ${i === 1 ? 66 : 82}) rotate(${i * 23 - 23})`}
          >
            <rect x="-32" y="-44" width="64" height="94" rx="10" fill={ink} />
            <rect x="-32" y="-47" width="64" height="92" rx="10" fill={c} />
            <path d="M-22 -31l5 -7 5 7 -5 7Z" strokeWidth={2} fill="white" />
            <path d="M-19 1Q0 -34 19 1Q0 36 -19 1Z" fill="#fff9ec" />
            <circle r="6" fill={c} strokeWidth={2} />
            {i === 2 && (
              <text
                x="0"
                y="36"
                stroke="none"
                fill={ink}
                fontSize="12"
                fontWeight="800"
                textAnchor="middle"
              >
                UNO
              </text>
            )}
          </g>
        ))
      ) : g === 1 ? (
        <g transform="rotate(-8 120 75)">
          {[5, 6, 7].map((n, i) => (
            <g
              transform={`translate(${46 + i * 49} ${i === 1 ? 23 : 32})`}
              key={n}
            >
              <rect width="47" height="79" y="5" rx="8" fill="#c79366" />
              <rect width="47" height="79" rx="8" fill="#fff6df" />
              <text
                x="23"
                y="45"
                fontSize="39"
                fontWeight="900"
                fill="#cb4534"
                textAnchor="middle"
                stroke="none"
              >
                {n}
              </text>
              <circle cx="24" cy="60" r="5" stroke="none" fill="#cb4534" />
            </g>
          ))}
          <rect x="34" y="102" rx="7" width="170" height="19" fill="#e6a76a" />
        </g>
      ) : g === 2 ? (
        <g transform="rotate(-8 120 76)">
          <rect x="53" y="23" width="91" height="116" rx="12" fill="#8878ec" />
          <rect x="90" y="17" width="95" height="119" rx="12" fill="#29284c" />
          <path d="M145 30a19 19 0 1 0 16 27q-29 4-16-27" fill="#ffda80" />
          <path
            d="M100 81q21-15 38-2 17-13 37 2-6 47-37 24-32 23-38-24Z"
            fill="#fff0ca"
          />
          <path
            d="M111 88q9-3 18 7-14 5-18-7M164 88q-9-3-18 7 14 5 18-7"
            fill="#25203a"
          />
        </g>
      ) : (
        <g transform="rotate(-9 120 75)">
          <rect x="60" y="20" rx="8" width="112" height="116" fill="#61b194" />
          <rect x="60" y="15" rx="8" width="112" height="116" fill="#fff9ee" />
          {[80, 104, 128, 152].map((x) => (
            <path key={x} d={`M${x} 9v14`} />
          ))}
          <path
            d="M79 95Q66 61 91 79Q84 36 110 65Q131 36 131 74Q166 64 138 98Q109 124 79 95Z"
            stroke="#345ee4"
            fill="none"
          />
          <Face x={109} y={84} s={0.52} />
          <g transform="translate(169 82) rotate(32)">
            <rect
              x="-11"
              y="-51"
              width="22"
              height="83"
              rx="3"
              fill="#ffce42"
            />
            <path d="M-11 32L0 54 11 32Z" fill="#ffc39a" />
            <path d="M-11 -36H11" />
          </g>
        </g>
      )}
    </svg>
  );
}
