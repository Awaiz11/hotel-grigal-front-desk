import type { SVGProps } from "react";

function Icon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

type Props = SVGProps<SVGSVGElement>;

export const SearchIcon = (p: Props) => (
  <Icon {...p}>
    <circle cx="8.8" cy="8.8" r="5.3" />
    <path d="m12.8 12.8 4 4" />
  </Icon>
);
export const PlusIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M10 4v12M4 10h12" />
  </Icon>
);
export const CloseIcon = (p: Props) => (
  <Icon {...p}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Icon>
);
export const BackIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M12 4.5 6.5 10l5.5 5.5" />
  </Icon>
);
export const ForwardIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M8 4.5 13.5 10 8 15.5" />
  </Icon>
);
export const DownIcon = (p: Props) => (
  <Icon {...p}>
    <path d="m5.5 8 4.5 4.5L14.5 8" />
  </Icon>
);
export const CheckIcon = (p: Props) => (
  <Icon {...p}>
    <path d="m4.5 10.5 3.6 3.6 7.4-8" />
  </Icon>
);

export const SunIcon = (p: Props) => (
  <Icon {...p}>
    <circle cx="10" cy="10" r="3.4" />
    <path d="M10 2.4v1.8M10 15.8v1.8M2.4 10h1.8M15.8 10h1.8M4.6 4.6l1.3 1.3M14.1 14.1l1.3 1.3M4.6 15.4l1.3-1.3M14.1 5.9l1.3-1.3" />
  </Icon>
);
export const MoonIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M16.6 11.9A7 7 0 0 1 8.1 3.4a7 7 0 1 0 8.5 8.5Z" />
  </Icon>
);

/* Navigation */
export const BoardIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M3 4.5h14" />
    <path d="m6 7 2 2.4v4L6 15.8l-2-2.4v-4ZM14 7l2 2.4v4l-2 2.4-2-2.4v-4Z" />
  </Icon>
);
export const CalendarIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M3 5h14M3 10h14M3 15h14" strokeOpacity="0.45" />
    <path d="m3.8 7.5 1.7-1.7h5l1.7 1.7-1.7 1.7h-5ZM8 12.5l1.7-1.7h5l1.7 1.7-1.7 1.7h-5Z" fill="var(--page)" />
  </Icon>
);
export const RoomsIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M3 3.5h14v13H3ZM10 3.5v5M10 12v4.5M3 10h4M12 10h5" />
  </Icon>
);
export const GuestsIcon = (p: Props) => (
  <Icon {...p}>
    <circle cx="7.6" cy="7" r="2.9" />
    <path d="M2.5 16.4c.4-3 2.3-4.7 5.1-4.7s4.7 1.7 5.1 4.7M12.6 4.4a2.9 2.9 0 0 1 0 5.2M14.9 12.3c1.5.7 2.4 2.1 2.6 4.1" />
  </Icon>
);
