const tones = [
  'from-rose-400 to-pink-500',
  'from-fuchsia-400 to-purple-500',
  'from-amber-400 to-orange-500',
  'from-teal-400 to-emerald-500',
  'from-sky-400 to-indigo-500',
]

/** Nail polish bottle on a colour that stays the same for each master. */
export function MasterAvatar({ masterId }: { masterId: number }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-sm ${tones[masterId % tones.length]}`}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
        <path d="M10.2 2h3.6a.8.8 0 0 1 .8.7l.7 6.3H8.7l.7-6.3a.8.8 0 0 1 .8-.7Z" />
        <path
          fillRule="evenodd"
          d="M8.5 10.5h7c2 1 3 2.700 3 5V19a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3v-3.500c0-2.300 1-4 3-5Zm.3 4.200a.8.8 0 0 0-.8.8v2.700a.8.8 0 0 0 1.600 0v-2.700a.8.8 0 0 0-.8-.8Z"
        />
      </svg>
    </span>
  )
}
