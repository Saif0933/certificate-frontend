import type { ReactNode } from "react";

function Illustration({ children }: { children: ReactNode }) {
  return (
    <svg
      width="66"
      height="60"
      viewBox="0 0 66 60"
      fill="none"
      aria-hidden
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <ellipse cx="32" cy="55" rx="26" ry="3" fill="#4e2686" opacity=".09" />
      {children}
    </svg>
  );
}

export function NewDocument() {
  return (
    <Illustration>
      <g transform="rotate(-8 28 30)">
        <rect x="8" y="6" width="37" height="46" rx="5" fill="#5626ae" />
        <path
          d="M18 4H40L51 15V45Q51 49 47 49H18Q14 49 14 45V8Q14 4 18 4"
          fill="#e2d5ff"
          stroke="#7141d4"
          strokeWidth="2"
        />
        <path
          d="M40 4V12Q40 15 43 15H51"
          fill="#a88af4"
          stroke="#7141d4"
          strokeWidth="2"
        />
        <path
          d="M22 18H33M22 25H42M22 32H35"
          stroke="#7651cf"
          strokeWidth="3"
        />
      </g>
      <circle
        cx="48"
        cy="41"
        r="13"
        fill="#ffca27"
        stroke="white"
        strokeWidth="2"
      />
      <path d="M48 35V47M42 41H54" stroke="#482184" strokeWidth="3" />
    </Illustration>
  );
}

export function Migration() {
  return (
    <Illustration>
      <path
        d="M5 17Q5 11 11 11H23L29 17H53Q59 17 59 23V45Q59 51 53 51H10Q5 51 5 46Z"
        fill="#53249f"
      />
      <rect
        x="14"
        y="8"
        width="37"
        height="33"
        rx="4"
        fill="#ffcd37"
        transform="rotate(7 32 24)"
      />
      <rect x="12" y="16" width="42" height="25" rx="3" fill="#fff3bd" />
      <path
        d="M6 27Q6 22 11 22H57Q63 22 62 28L58 47Q57 52 52 52H11Q6 52 6 47Z"
        fill="#8657e9"
      />
      <path d="M24 32H44L39 27M43 42H23L28 47" stroke="white" strokeWidth="3" />
    </Illustration>
  );
}

export function Assistance() {
  return (
    <Illustration>
      <path d="M8 52Q9 36 29 36T51 52Z" fill="#875be9" />
      <path d="M22 37L30 48L38 37" fill="#e5d5ff" />
      <circle cx="30" cy="23" r="13" fill="#ffcc37" />
      <path
        d="M16 22A14 14 0 0 1 44 22Q37 21 32 14Q27 21 16 22"
        fill="#6131b7"
      />
      <path
        d="M11 26V23a19 19 0 1 1 38 0V29Q49 36 36 36"
        stroke="#54269d"
        strokeWidth="3"
      />
      <path d="M11 23V30M49 23V30" stroke="#9462f3" strokeWidth="8" />
      <path d="M33 36H37" stroke="#54269d" strokeWidth="4" />
      <circle
        cx="52"
        cy="44"
        r="11"
        fill="#ffcf38"
        stroke="white"
        strokeWidth="2"
      />
      <path d="M47 44L51 48L57 40" stroke="#54269d" strokeWidth="2.7" />
    </Illustration>
  );
}

export function Enterprise() {
  return (
    <Illustration>
      <rect x="9" y="17" width="48" height="36" rx="3" fill="#6835c8" />
      <rect x="15" y="31" width="17" height="15" rx="2" fill="#dacbff" />
      <path d="M38 53V34Q38 31 41 31H48Q51 31 51 34V53" fill="#f5efff" />
      <path
        d="M6 19L13 7H53L60 19V21A6 6 0 0 1 48 21H18A6 6 0 0 1 6 21Z"
        fill="#ffc42b"
      />
      <path
        d="M18 19L23 7H30L28 20V22A5 5 0 0 1 18 22ZM38 19L36 7H43L48 19V22A5 5 0 0 1 38 22Z"
        fill="#fff3c9"
      />
      <path d="M28 19H38V22A5 5 0 0 1 28 22Z" fill="#ffcb30" />
      <path d="M6 19H60" stroke="#d99104" strokeOpacity=".35" />
    </Illustration>
  );
}
