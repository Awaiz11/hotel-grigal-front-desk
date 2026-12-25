# Hotel Grigal front desk

A booking dashboard for a 28-room hotel, built around the thing every old hotel desk has: a board with a hook for each key.

A key on its hook is a room you can give. An empty hook shows who has the key. When you check a guest in, their key leaves the board and lands in their row. When they check out, it flies back, swings on its hook, and the room turns blue because it needs cleaning.

Hotel Grigal is invented, and so are its guests. The demo has no server: it is placed around today's date each time it opens, and changes stay in your browser until the end of the day.

## What it does

**Today**
- The key board, with a filter for free, arriving, leaving and other rooms
- Arrivals and departures, with the one next step for each guest
- Three charts with a table behind each, and notes for the next shift

**Calendar**
- Drag a booking to another room or date, pull an end to change the nights, or drag across empty days to book
- Works with a mouse, with a finger (press and hold), and with the keyboard (space, arrows, enter)
- Refuses a room that is taken, and says who has it
- Knows hotel rules: a guest already in the house can change rooms from tonight, but cannot arrive on another day

**Rooms**
- A floor plan for each level, with lift buttons to move between them
- A cleaning round, sorted by who is waiting for a room
- A list with search, filters and sorting

**Guests**
- Everyone who has stayed or will stay, with their notes, stays and payments

Also: search with `Ctrl K` or `⌘ K`, undo for every change, a day and a night theme (press the brass lamp), and layouts for phone, tablet and desktop.

## Built with

- [Next.js 16](https://nextjs.org), React 19 and TypeScript
- Tailwind CSS 4
- Motion for panels and small transitions
- Three.js for the key on the sign-in page
- Zustand for state
- Special Gothic for every word and number

The key flights, the swinging keys, the calendar dragging, the charts and the floor plans are written by hand, without a component library.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. The sign-in is filled in for you.

```bash
npm test          # booking rules, money and dates
npm run lint
npm run typecheck
npm run build
```

## Where things are

```
app/                 routes and the design tokens (globals.css)
components/
  KeyBoard.tsx       the board and its pendulums
  Flights.tsx        keys on their way to a guest and back
  calendar/          the timeline, and dragging for mouse, touch and keyboard
  rooms/             floor plans, cleaning round, room list
  guests/            guest list
  panels/            booking, room and guest panels, and their forms
  today/             headline, arrivals, charts, notes
  login/             the 3D key and the sign-in form
lib/
  hotel.ts           the rules: clashes, room states, bills
  store.ts           every change, with its undo
  seed.ts            the invented hotel
tests/               tests for the rules and the demo hotel
```

## Accessibility

Checked with axe on every page in both themes, with no issues found. Everything that can be dragged can also be moved with the keyboard or with buttons in the booking panel. Animation is switched off for people who ask their system for less motion.

---

Designed and built by [Muhammad Aawaiz Ijaz](https://portfolio1-hazel-seven.vercel.app).
