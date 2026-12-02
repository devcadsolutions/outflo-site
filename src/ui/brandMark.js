/**
 * OutFlo® Custom Architectural Wordmark & Geometric Emblem
 * Condensed industrial grotesk vector construction with intentional
 * crossbar shift and asymmetrical negative space for garment tags, nav, and footer.
 */

export function createOutfloWordmarkSvg({ className = '', decorative = false } = {}) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 460 88');
  svg.setAttribute('fill', 'currentColor');
  if (className) svg.setAttribute('class', className);

  if (decorative) {
    svg.setAttribute('aria-hidden', 'true');
  } else {
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'OutFlo');
  }

  // Sculpted condensed OUTFLO letterforms with architectural cutouts & offset F-bar
  const paths = [
    // O (split chamfered rectangle ring)
    'M8 8 H68 V80 H8 Z M24 22 V66 H52 V22 Z',
    // U
    'M80 8 H96 V64 H122 V8 H138 V80 H80 Z',
    // T (wide asymmetrical top bar)
    'M146 8 H210 V22 H186 V80 H170 V22 H146 Z',
    // F (signature stepped/dropped crossbar breaking the flow)
    'M220 8 H278 V22 H236 V42 H270 V56 H236 V80 H220 Z',
    // L (tight architectural elbow)
    'M288 8 H304 V66 H340 V80 H288 Z',
    // O (matching terminal ring)
    'M350 8 H410 V80 H350 Z M366 22 V66 H394 V22 Z',
  ];

  paths.forEach((d) => {
    const p = document.createElementNS(svgNS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill-rule', 'evenodd');
    svg.appendChild(p);
  });

  // Registered ® mark in top right
  const regCircle = document.createElementNS(svgNS, 'circle');
  regCircle.setAttribute('cx', '434');
  regCircle.setAttribute('cy', '20');
  regCircle.setAttribute('r', '11');
  regCircle.setAttribute('fill', 'none');
  regCircle.setAttribute('stroke', 'currentColor');
  regCircle.setAttribute('stroke-width', '2.5');
  svg.appendChild(regCircle);

  const regText = document.createElementNS(svgNS, 'text');
  regText.setAttribute('x', '434');
  regText.setAttribute('y', '24.5');
  regText.setAttribute('text-anchor', 'middle');
  regText.setAttribute('font-family', 'IBM Plex Mono, monospace');
  regText.setAttribute('font-size', '13');
  regText.setAttribute('font-weight', '700');
  regText.textContent = 'R';
  svg.appendChild(regText);

  return svg;
}

/**
 * Brutalist segmented crosshair emblem used for the monumental
 * monochrome scroll interlude (OutFlo counterpart to Supply's Spark emblem).
 */
export function createOutfloEmblemSvg({ className = '' } = {}) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 240 240');
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);

  const paths = [
    // Outer broken architectural frame
    'M20 20 H110 V44 H44 V110 H20 Z',
    'M130 20 H220 V110 H196 V44 H130 Z',
    'M20 130 H44 V196 H110 V220 H20 Z',
    'M196 130 H220 V220 H130 V196 H196 Z',
    // Inner directional stepped block (unaligned axis)
    'M76 76 H164 V100 H100 V116 H148 V140 H100 V164 H76 Z',
    // Precision diagonal notch bar
    'M136 136 H164 V164 H136 Z',
  ];

  paths.forEach((d) => {
    const p = document.createElementNS(svgNS, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  });

  return svg;
}
