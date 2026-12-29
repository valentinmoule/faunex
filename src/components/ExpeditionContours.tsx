/** Courbes de niveau décoratives : la signature « expédition » des grands panneaux Faunex. */
export default function ExpeditionContours({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={`xp-contours ${className}`} viewBox="0 0 500 320" fill="none" preserveAspectRatio="xMidYMid slice">
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <path key={i} d="M-80 240C30 100 90 330 220 200S310-50 470 90 620 60 650-40" transform={`translate(${i * -14} ${i * 20 - 30})`} stroke="currentColor" />
      ))}
    </svg>
  );
}
