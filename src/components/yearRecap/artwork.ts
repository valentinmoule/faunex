import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { foxCompass, foxPhoto, foxBinoculars, foxJump } from '@/assets/mascot';
import { getBadgeArt } from '@/lib/badgeArt';
import { categoryLineIcon } from '@/components/icons/CategoryIcons';

/** One art selection for live stories and their static share posters. */
export const recapMascot = (id: string) => ({ intro: foxCompass, totals: foxPhoto, categories: foxBinoculars, month: foxPhoto, outro: foxJump }[id]);
export const pioneerArt = getBadgeArt('rank1_default');
export const recapColor = (value: string) => {
  const token = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
  return token ? getComputedStyle(document.documentElement).getPropertyValue(token).trim() : value;
};
export const categorySvgUrl = (category: string, color: string) => {
  const svg = renderToStaticMarkup(createElement(categoryLineIcon(category), { xmlns: 'http://www.w3.org/2000/svg', width: 96, height: 96, color, strokeWidth: 2 }));
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};
