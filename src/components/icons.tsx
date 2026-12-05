import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
const S = ({ size = 22, children, ...p }: P & { children: React.ReactNode }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
    {...p}
  >
    {children}
  </svg>
);

export const IconHome = (p: P) => (
  <S {...p}>
    <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" />
  </S>
);
export const IconBook = (p: P) => (
  <S {...p}>
    <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" />
    <path d="M4 19V5" />
  </S>
);
export const IconSprout = (p: P) => (
  <S {...p}>
    <path d="M12 20v-8" />
    <path d="M12 12c0-4 3-6 7-6 0 4-3 6-7 6z" />
    <path d="M12 14c0-3-2-5-6-5 0 3 2 5 6 5z" />
  </S>
);
export const IconChat = (p: P) => (
  <S {...p}>
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z" />
  </S>
);
export const IconUser = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </S>
);
export const IconCart = (p: P) => (
  <S {...p}>
    <path d="M5 7h14l-1.5 11h-11z" />
    <path d="M9 7a3 3 0 0 1 6 0" />
  </S>
);
export const IconBell = (p: P) => (
  <S {...p}>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
    <path d="M10 21a2 2 0 0 0 4 0" />
  </S>
);
export const IconX = (p: P) => (
  <S {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </S>
);
export const IconCheck = (p: P) => (
  <S {...p}>
    <path d="M5 12l5 5 9-10" />
  </S>
);
export const IconExpand = (p: P) => (
  <S {...p}>
    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
  </S>
);
export const IconReply = (p: P) => (
  <S {...p}>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h11a5 5 0 0 1 5 5v6" />
  </S>
);
export const IconPin = (p: P) => (
  <S {...p}>
    <path d="M12 17v5" />
    <path d="M5 17h14l-2-5V5h1V3H6v2h1v7z" />
  </S>
);
export const IconTrash = (p: P) => (
  <S {...p}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </S>
);
export const IconFlag = (p: P) => (
  <S {...p}>
    <path d="M5 21V4h11l-2 4 2 4H5" />
  </S>
);
export const IconSeed = (p: P) => (
  <svg width={p.size ?? 22} height={p.size ?? 22} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="11" fill="#eef6e4" />
    <ellipse cx="12" cy="12" rx="3.5" ry="5" transform="rotate(-25 12 12)" fill="#9a6a2a" />
  </svg>
);
export const IconTree = (p: P) => (
  <svg width={p.size ?? 22} height={p.size ?? 22} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="11" fill="#e3f2d6" />
    <rect x="11" y="12" width="2" height="7" fill="#7a4e2a" />
    <circle cx="12" cy="10" r="5" fill="#4fa83a" />
  </svg>
);
export const IconFruit = (p: P) => (
  <svg width={p.size ?? 22} height={p.size ?? 22} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="11" fill="#fde3e5" />
    <circle cx="12" cy="14" r="5.5" fill="#d6323f" />
    <path d="M12 8.5c0-2 1-3 3-3.5" stroke="#4f9a3e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
  </svg>
);
export const IconThalib = (p: P) => (
  <svg width={p.size ?? 24} height={p.size ?? 24} viewBox="0 0 24 24" aria-hidden>
    <rect x="1" y="1" width="22" height="22" rx="6" fill="#f6c445" />
    <path d="M7 13c1.5 3 8.5 3 10 0" stroke="#0f2a36" strokeWidth="2" fill="none" strokeLinecap="round" />
    <circle cx="12" cy="8" r="1.6" fill="#0f2a36" />
  </svg>
);
export const IconCheckCircle = (p: P) => (
  <S {...p}>
    <path d="M21 11.1V12a9 9 0 1 1-5.3-8.2" />
    <path d="m21 4.5-9 9-3-3" />
  </S>
);
export const IconCircleDot = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
  </S>
);
export const IconCircle = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="12" r="9" />
  </S>
);
export const IconPlayCircle = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="m10 8.5 5 3.5-5 3.5z" />
  </S>
);
export const IconChevron = (p: P) => (
  <S {...p}>
    <path d="m6 9 6 6 6-6" />
  </S>
);
export const IconArrowRight = (p: P) => (
  <S {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </S>
);
export const IconGradCap = (p: P) => (
  <S {...p}>
    <path d="M2 9.5 12 5l10 4.5L12 14z" />
    <path d="M6 11.5V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.5" />
  </S>
);
export const IconLock = (p: P) => (
  <S {...p}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </S>
);
