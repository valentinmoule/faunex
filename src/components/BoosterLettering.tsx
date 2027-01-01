import { useEffect, useId, useRef } from 'react';

export const boosterTheme = (image: string) => image.match(/boosters-(?:modern|illustrated)(?:%2F|\/)([a-z]+)(?:-v\d+|-2027)?\./i)?.[1] ?? 'advent';

/** Matte printed lettering is separate from the illustration to keep FR/EN live. */
export default function BoosterLettering({ title, image }: { title: string; image: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const id = useId().replace(/:/g, '');
  const theme = boosterTheme(image);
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
  useEffect(() => {
    let cancelled = false;
    const fit = () => {
      if (cancelled) return;
      svgRef.current?.querySelectorAll('text').forEach(text => {
        text.removeAttribute('textLength');
        const max = Number(text.dataset.max ?? 264);
        if (text.getComputedTextLength() > max) {
          text.setAttribute('textLength', String(max));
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
    // Flat cream brush lettering with the illustration's own pencil grain,
    // and a darker-sky print shadow instead of an outline or gradient.
    const layer = (className: string, dx = 0, dy = 0) => (
      <g className={className} transform={`translate(${dx} ${dy})`}>
        <text x="12" y="30" className="garden-title-intro" data-max="150">{gardenLines[0]}</text>
        <text x="150" y="104" textAnchor="middle" className="garden-title-main" data-max="284">{gardenLines[1] ?? ''}</text>
      </g>
    );
    return (
      <svg ref={svgRef} className="booster-lettering booster-lettering--garden !h-auto !w-full" viewBox="0 0 300 118" role="img" aria-label={title}>
        <defs>
          <filter id={`${id}-crayon`} x="-5%" y="-10%" width="110%" height="125%">
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="4" result="wobble" />
            <feDisplacementMap in="SourceGraphic" in2="wobble" scale="2.4" result="rough" />
            <feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="1" seed="9" result="grain" />
            <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.2 2.75" result="stipple" />
            <feComposite in="rough" in2="stipple" operator="in" />
          </filter>
        </defs>
        <g filter={`url(#${id}-crayon)`}>
          {layer('garden-title-shade', 2.5, 3.5)}
          {layer('garden-title-ink')}
        </g>
      </svg>
    );
  }

  if (theme === 'advent') {
    const fontSize = Math.min(34, 260 / Math.max(...lines.map(line => line.length * .59), 1));
    return (
      <svg ref={svgRef} className="booster-lettering booster-lettering--printed !h-auto !w-full" viewBox="0 0 300 92" role="img" aria-label={title}>
        {lines.map((line, i) => <text key={i} x="150" y={lines.length === 1 ? 58 : 39 + i * 37} textAnchor="middle" fontSize={fontSize} className="booster-lettering-printed-line">{line}</text>)}
      </svg>
    );
  }

  // Give the final theme word the lead, rather than treating the title as a caption.
  const lead = words.at(-1) ?? title;
  const intro = words.slice(0, -1).join(' ');
  const curved = ['mares', 'papillons', 'rivages', 'canape'].includes(theme);
  const angular = ['bitume', 'sommets', 'ciel', 'polaire'].includes(theme);
  const layer = (className: string, dx = 0, dy = 0) => (
    <g className={className} transform={`translate(${dx} ${dy})`}>
      <text x="150" y="36" textAnchor="middle" className="themed-title-intro" data-max="272">{intro}</text>
      <text x={curved ? undefined : 150} y={curved ? undefined : 112} textAnchor="middle" className="themed-title-main" data-max="278">
        {curved ? <textPath href={`#${id}-arc`} startOffset="50%">{lead}</textPath> : lead}
      </text>
    </g>
  );
  return (
    <svg ref={svgRef} className={`booster-lettering booster-lettering--${theme} !h-auto !w-full`} viewBox="0 0 300 146" role="img" aria-label={title}>
      <defs>
        <path id={`${id}-arc`} d="M 4 116 Q 150 88 296 116" />
        <filter id={`${id}-print`} x="-8%" y="-10%" width="116%" height="130%">
          <feTurbulence type="fractalNoise" baseFrequency=".075" numOctaves="2" seed="7" result="paper" />
          <feDisplacementMap in="SourceGraphic" in2="paper" scale={angular ? .5 : 1.25} />
        </filter>
      </defs>
      <g filter={`url(#${id}-print)`}>
        {layer('themed-title-shadow', angular ? 2 : 1.5, angular ? 3 : 2)}
        {layer('themed-title-ink')}
      </g>
    </svg>
  );
}
