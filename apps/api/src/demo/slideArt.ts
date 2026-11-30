import sharp from 'sharp';

const width = 1920;
const height = 1080;
const fontFamily = 'DejaVu Sans, Liberation Sans, Arial, sans-serif';

export interface Palette {
  from: string;
  to: string;
  accent: string;
}

export const palettes = {
  violet: { from: '#1b1036', to: '#3b1d6e', accent: '#c4a7ff' },
  ocean: { from: '#0b1e3a', to: '#14527a', accent: '#8fd3ff' },
  ember: { from: '#2a0f12', to: '#7a2e1f', accent: '#ffc38f' },
  forest: { from: '#0d2219', to: '#1f5a3d', accent: '#9ff0c4' },
  dusk: { from: '#1c1838', to: '#4a2f5e', accent: '#ffb4d6' },
  slate: { from: '#111827', to: '#334155', accent: '#e2e8f0' },
} satisfies Record<string, Palette>;

const escapeXml = (text: string) => text.replace(/[&<>"']/g, char => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char] ?? char
));

const background = ({ from, to, accent }: Palette) => `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${from}"/>
      <stop offset="1" stop-color="${to}"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)"/>
  <circle cx="1650" cy="160" r="420" fill="${accent}" opacity="0.06"/>
  <circle cx="220" cy="980" r="320" fill="${accent}" opacity="0.05"/>`;

const toJpeg = (svg: string) => sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer();

/** Slide de letra: título do cântico no topo e versos centralizados. */
export const renderLyricSlide = (title: string, lines: string[], palette: Palette) => {
  const lineHeight = 108;
  const firstLine = height / 2 - ((lines.length - 1) * lineHeight) / 2 + 28;
  const verses = lines.map((line, index) =>
    `<text x="${width / 2}" y="${firstLine + index * lineHeight}" text-anchor="middle" font-size="78" font-weight="bold" fill="#ffffff">${escapeXml(line)}</text>`
  ).join('');
  return toJpeg(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="${fontFamily}">
    ${background(palette)}
    <text x="${width / 2}" y="120" text-anchor="middle" font-size="40" letter-spacing="6" fill="${palette.accent}" opacity="0.85">${escapeXml(title.toLocaleUpperCase('pt-BR'))}</text>
    ${verses}
  </svg>`);
};

/** Slide de título grande com subtítulo opcional, usado em avisos e modelos fixos. */
export const renderTitleSlide = (title: string, subtitle: string, palette: Palette, align: 'center' | 'left' = 'center') => {
  const x = align === 'center' ? width / 2 : 150;
  const anchor = align === 'center' ? 'middle' : 'start';
  const titleY = align === 'center' ? (subtitle ? 540 : 600) : 300;
  return toJpeg(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="${fontFamily}">
    ${background(palette)}
    <rect x="${align === 'center' ? width / 2 - 60 : 150}" y="${titleY - 170}" width="120" height="10" rx="5" fill="${palette.accent}"/>
    <text x="${x}" y="${titleY}" text-anchor="${anchor}" font-size="128" font-weight="bold" fill="#ffffff">${escapeXml(title)}</text>
    ${subtitle ? `<text x="${x}" y="${titleY + 110}" text-anchor="${anchor}" font-size="56" fill="${palette.accent}">${escapeXml(subtitle)}</text>` : ''}
  </svg>`);
};
