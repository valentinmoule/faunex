import avatar1 from '@/assets/avatars/explorer-1.jpg';
import avatar2 from '@/assets/avatars/explorer-2.jpg';
import avatar3 from '@/assets/avatars/explorer-3.jpg';
import avatar4 from '@/assets/avatars/explorer-4.jpg';

interface SwirlAvatar {
  photo: string;
  name: string;
  level: number;
  angle: number;
  tilt: number;
  tone: string;
}

const EXPLORERS = [
  { photo: avatar1, name: '@lucie', level: 12 },
  { photo: avatar2, name: '@theo', level: 7 },
  { photo: avatar3, name: '@marc', level: 21 },
  { photo: avatar4, name: '@sofia', level: 5 },
  { photo: avatar2, name: '@noah', level: 16 },
  { photo: avatar1, name: '@emma', level: 9 },
];

const TONES = ['--rarity-rare', '--rarity-illustration-rare', '--primary', '--rarity-very-rare'];

const buildRing = (count: number, offset = 0): SwirlAvatar[] =>
  Array.from({ length: count }, (_, i) => {
    const explorer = EXPLORERS[(i + offset) % EXPLORERS.length];
    return {
      ...explorer,
      angle: (360 / count) * i + offset * 13,
      tilt: (i % 2 === 0 ? -1 : 1) * (5 + ((i * 5) % 9)),
      tone: TONES[(i + offset) % TONES.length],
    };
  });

const OUTER = buildRing(9, 0);
const INNER = buildRing(6, 1);

const Avatar = ({
  avatar,
  size,
  radius,
  blur,
  opacity,
  showName,
}: {
  avatar: SwirlAvatar;
  size: string;
  radius: string;
  blur: string;
  opacity: number;
  showName: boolean;
}) => (
  <div
    className="absolute left-1/2 top-1/2"
    style={{
      transform: `rotate(${avatar.angle}deg) translateY(calc(-1 * ${radius})) rotate(${-avatar.angle + avatar.tilt}deg)`,
    }}
  >
    <div
      className="relative flex flex-col items-center"
      style={{
        width: size,
        marginLeft: `calc(-1 * ${size} / 2)`,
        marginTop: `calc(-1 * ${size} / 2)`,
        filter: blur === '0px' ? undefined : `blur(${blur})`,
        opacity,
      }}
    >
      <div
        className="relative rounded-full flex items-center justify-center bg-card"
        style={{
          width: size,
          height: size,
          boxShadow: `inset 0 0 0 2px hsl(var(${avatar.tone}) / 0.5), 0 18px 38px -20px hsl(var(--foreground) / 0.45)`,
          background: `linear-gradient(150deg, hsl(var(${avatar.tone}) / 0.28), hsl(var(--card)) 62%)`,
        }}
      >
        <img
          src={avatar.photo}
          alt=""
          aria-hidden="true"
          loading="lazy"
          width={816}
          height={816}
          className="absolute inset-[3px] w-[calc(100%-6px)] h-[calc(100%-6px)] rounded-full object-cover"
        />
        {showName && (
          <span
            className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full px-1.5 py-[2px] font-display text-[0.5rem] font-bold leading-none text-white"
            style={{ background: `hsl(var(${avatar.tone}))` }}
          >
            {avatar.level}
          </span>
        )}
      </div>
      {showName && (
        <span className="mt-2 font-body text-[0.55rem] font-semibold text-muted-foreground truncate max-w-full">
          {avatar.name}
        </span>
      )}
    </div>
  </div>
);

/** Orbites infinies de faux explorateurs — décor de l'état vide du fil Explorateurs. */
export const SwirlAvatarsBackdrop = () => (
  <div
    className="swirl-stage pointer-events-none absolute inset-0 z-0 overflow-hidden"
    style={{
      maskImage: 'linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)',
      WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)',
    }}
    aria-hidden="true"
  >
    <div className="absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2">
      <div className="swirl-ring" style={{ ['--swirl-duration' as string]: '74s' }}>
        {OUTER.map((avatar, i) => (
          <Avatar key={`o-${i}`} avatar={avatar} size="4rem" radius="clamp(165px, 44vw, 215px)" blur="0px" opacity={0.8} showName />
        ))}
      </div>
      <div className="swirl-ring swirl-ring-rev" style={{ ['--swirl-duration' as string]: '50s' }}>
        {INNER.map((avatar, i) => (
          <Avatar key={`i-${i}`} avatar={avatar} size="2.8rem" radius="clamp(115px, 30vw, 150px)" blur="3px" opacity={0.35} showName={false} />
        ))}
      </div>
    </div>
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_64%_at_center,hsl(var(--background))_42%,hsl(var(--background)/0.88)_64%,hsl(var(--background)/0.2)_100%)]" />
  </div>
);

export default SwirlAvatarsBackdrop;
