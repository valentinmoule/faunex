import { useEffect, useId, useRef } from 'react';

/** Matte printed lettering is separate from the illustration to keep FR/EN live. */
export default function BoosterLettering({ title, image }: { title: string; image: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const id = useId().replace(/:/g, '');
  const theme = image.match(/boosters-(?:modern|illustrated)(?:%2F|\/)([a-z]+)(?:-v\d+|-2027)?\./i)?.[1] ?? 'advent';
  const garden = theme === 'jardin';
  const words = title.trim().split(/\s+/);
  // Balance two lines by character length; avoid an oversized last word.
  let split = 1;
  let difference = Infinity;
  for (let i = 1; i < words.length; i++) {
    const delta = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (delta < difference) { difference = delta; split = i; }
  }
  const lines = words.length > 1 ? [words.slice(0, split).join(' '), words.slice(split).join(' ')] : [title];
  const fontSize = Math.min(34, 260 / Math.max(...lines.map(line => line.length * .59), 1));
  useEffect(() => {
    let cancelled = false;
    const fit = () => {
      if (cancelled) return;
      svgRef.current?.querySelectorAll('text').forEach(text => {
        text.removeAttribute('textLength');
        if (text.getComputedTextLength() > 264) {
          text.setAttribute('textLength', '264');
          text.setAttribute('lengthAdjust', 'spacingAndGlyphs');
        }
      });
    };
    fit();
    void document.fonts.ready.then(fit);
    return () => { cancelled = true; };
  }, [title]);

  if (garden) {
    const gardenLines = title === 'Hôtes du Jardin' ? ['Hôtes du', 'Jardin'] : title === 'Garden Guests' ? ['Garden', 'Guests'] : lines;
    return (
      <svg ref={svgRef} className="booster-lettering booster-lettering--garden !h-auto !w-full" viewBox="0 0 300 110" role="img" aria-label={title}>
        <defs>
          <linearGradient id={`${id}-ink`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="garden-ink-light" />
            <stop offset=".3" className="garden-ink-warm" />
            <stop offset=".46" className="garden-ink-light" />
            <stop offset=".54" className="garden-ink-light" />
            <stop offset=".7" className="garden-ink-warm" />
            <stop offset="1" className="garden-ink-warm" />
          </linearGradient>
          <path id={`${id}-curve`} d="M 18,96 Q 150,79 282,96" />
        </defs>
        <g className="garden-title-relief">
          <text x="143" y="22" textAnchor="middle" className="garden-title-intro" fill={`url(#${id}-ink)`}>{gardenLines[0].toLocaleUpperCase()}</text>
          <text className="garden-title-main" fill={`url(#${id}-ink)`} textAnchor="middle">
            <textPath href={`#${id}-curve`} startOffset="50%">{gardenLines[1]}</textPath>
          </text>
        </g>
      </svg>
    );
  }

  return (
    <svg ref={svgRef} className={`booster-lettering booster-lettering--printed booster-lettering--${theme} !h-auto !w-full`} viewBox="0 0 300 92" role="img" aria-label={title}>
      {lines.map((line, i) => (
        <text key={i} x="150" y={lines.length === 1 ? 58 : 39 + i * 37} textAnchor="middle" fontSize={fontSize} className="booster-lettering-printed-line">{line}</text>
      ))}
    </svg>
  );
}
