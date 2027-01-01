import { useEffect, useRef } from 'react';

/** Matte printed lettering is separate from the illustration to keep FR/EN live. */
export default function BoosterLettering({ title, image }: { title: string; image: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const theme = image.match(/boosters-(?:modern|illustrated)(?:%2F|\/)([a-z]+)(?:-v\d+|-2027)?\./i)?.[1] ?? 'advent';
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

  return (
    <svg ref={svgRef} className={`booster-lettering booster-lettering--printed booster-lettering--${theme} !h-auto !w-full`} viewBox="0 0 300 92" role="img" aria-label={title}>
      {lines.map((line, i) => (
        <text key={i} x="150" y={lines.length === 1 ? 58 : 39 + i * 37} textAnchor="middle" fontSize={fontSize} className="booster-lettering-printed-line">{line}</text>
      ))}
    </svg>
  );
}
