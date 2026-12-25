/** Whole days since 1 January 1970. Date maths is then plain addition. */
export type Day = number;

export type Floor = 1 | 2 | 3 | 4;

export type RoomKind = "Single" | "Double" | "Sea view" | "Family" | "Suite";

export interface Room {
  /** The number on the door and on the key tag, such as "204". */
  id: string;
  floor: Floor;
  kind: RoomKind;
  beds: string;
  sleeps: number;
  side: "Sea" | "Street";
  /** Price for one night, in euro. */
  rate: number;
  clean: boolean;
  closed?: { reason: string; from: Day; until: Day };
}

export interface Guest {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  note: string;
}

export type StayStatus = "hold" | "booked" | "in" | "left" | "cancelled";

export type Source = "Website" | "Phone" | "Agency" | "Email" | "Walk-in";

export interface Extra {
  label: string;
  amount: number;
}

export interface Stay {
  id: string;
  guestId: string;
  roomId: string;
  /** Arrival day. The room is taken from the afternoon of this day. */
  start: Day;
  /** Departure day. The room is free again from the morning of this day. */
  end: Day;
  status: StayStatus;
  adults: number;
  children: number;
  source: Source;
  rate: number;
  extras: Extra[];
  paid: number;
  arrives?: string;
  note?: string;
}

export interface HandoverNote {
  id: string;
  text: string;
  done: boolean;
}

/** What the front desk sees when it looks at a room today. */
export type RoomState =
  | "free"
  | "arriving"
  | "in"
  | "leaving"
  | "dirty"
  | "closed";

/** Colours a key tag can take. Room states plus the states only a booking has. */
export type Tone = RoomState | "booked" | "left" | "hold";

export interface HotelData {
  rooms: Room[];
  guests: Guest[];
  stays: Stay[];
  notes: HandoverNote[];
}
