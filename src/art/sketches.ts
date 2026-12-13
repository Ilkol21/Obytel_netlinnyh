import type { ArtRef } from '../types';

/** Тимчасові SVG-ескізи сцен (16:9). Пізніше замінюються на картинки без зміни логіки. */

type Params = NonNullable<ArtRef['params']>;

const rng = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

const defs = `<defs><radialGradient id="glow"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070d"/><stop offset="1" stop-color="#1b2433"/></linearGradient><linearGradient id="morn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfd6dc"/><stop offset="1" stop-color="#7d8790"/></linearGradient></defs>`;

const wrap = (body: string): string =>
  `<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${defs}${body}</svg>`;

function snow(n: number): string {
  const r = rng(3);
  let s = '<g class="snow">';
  for (let i = 0; i < n; i++)
    s += `<circle cx="${r() * 800}" cy="${r() * 450}" r="${1 + r() * 2}" fill="#dfe7ef" opacity="${0.4 + r() * 0.5}"/>`;
  return s + '</g>';
}

const figure = (x: number, h: number, c: string): string =>
  `<circle cx="${x}" cy="${330 - h - 14}" r="14" fill="${c}"/><path d="M${x - 18} 330 Q${x} ${330 - h} ${x + 18} 330Z" fill="${c}"/>`;

const SKETCHES: Record<string, (p: Params) => string> = {
  building() {
    const r = rng(11);
    let w = '';
    for (let row = 0; row < 16; row++)
      for (let c = 0; c < 6; c++) {
        const lit = r() < 0.22;
        const me = row === 7 && c === 2;
        w += `<rect x="${318 + c * 28}" y="${52 + row * 21}" width="16" height="12" fill="${me ? '#3b4a63' : lit ? '#d9a75c' : '#11151d'}" opacity="${lit ? 0.85 : 1}"/>`;
      }
    return wrap(
      `<rect width="800" height="450" fill="url(#sky)"/><rect x="300" y="36" width="200" height="370" fill="#1a1f2a"/><rect x="300" y="36" width="14" height="370" fill="#232a38"/>${w}<rect x="380" y="372" width="40" height="34" fill="#0a0c10"/><path d="M0 405 Q400 385 800 405 V450 H0Z" fill="#cdd6df"/><path d="M0 418 Q300 408 800 422 V450 H0Z" fill="#aeb9c4"/><rect x="560" y="250" width="5" height="160" fill="#0d1016"/><rect x="545" y="246" width="34" height="8" rx="3" fill="#0d1016"/>${snow(70)}`,
    );
  },
  room(p) {
    const laptop = p.laptop
      ? '<rect x="150" y="235" width="110" height="68" rx="4" fill="#9fb4cc" opacity=".85"/><rect x="140" y="300" width="130" height="6" fill="#2a2f3b"/><circle cx="205" cy="270" r="140" fill="#9fb4cc" opacity=".07"/>'
      : '<rect x="150" y="235" width="110" height="68" rx="4" fill="#0f1117"/><rect x="140" y="300" width="130" height="6" fill="#161922"/>';
    return wrap(
      `<rect width="800" height="450" fill="#07080c"/><rect x="470" y="70" width="230" height="210" fill="${p.moon ? '#1a2433' : '#0d1118'}"/><path d="M585 70V280M470 175H700" stroke="#05060a" stroke-width="8"/><rect x="60" y="300" width="300" height="16" fill="#151821"/><rect x="80" y="316" width="10" height="110" fill="#11131a"/><rect x="330" y="316" width="10" height="110" fill="#11131a"/>${laptop}<rect x="300" y="285" width="34" height="14" rx="7" fill="#3a2b1e"/><rect x="740" y="120" width="60" height="330" fill="#0e1016"/><path d="M0 426H800V450H0Z" fill="#0c0d12"/>`,
    );
  },
  candle() {
    return wrap(
      `<rect width="800" height="450" fill="#050507"/><circle cx="400" cy="170" r="260" fill="url(#glow)" class="fl"/><rect x="383" y="150" width="34" height="140" rx="4" fill="#efe4cf"/><rect x="383" y="150" width="9" height="140" fill="#fff6e6"/><path d="M400 98 C385 125 388 140 400 150 C412 140 415 125 400 98Z" fill="#ffcf73" class="fl"/><path d="M400 118 C394 132 395 142 400 148 C405 142 406 132 400 118Z" fill="#fff4d6"/><path d="M330 285 H470 L455 345 H345Z" fill="#6b4d36"/><path d="M330 285 H470 L466 300 H334Z" fill="#8a6748"/><ellipse cx="400" cy="287" rx="66" ry="9" fill="#e9e1cf"/><rect x="0" y="345" width="800" height="105" fill="#140f0b"/>`,
    );
  },
  wardrobe() {
    const r = rng(5);
    let d = '';
    for (let i = 0; i < 40; i++)
      d += `<circle cx="${280 + r() * 240}" cy="${80 + r() * 300}" r="${1 + r() * 1.6}" fill="#e9dcc0" opacity="${0.15 + r() * 0.4}"/>`;
    return wrap(
      `<rect width="800" height="450" fill="#060608"/><circle cx="250" cy="330" r="230" fill="url(#glow)"/><rect x="270" y="40" width="260" height="390" fill="#2a1d14"/><rect x="285" y="55" width="230" height="360" fill="#120c08"/><path d="M285 175H515M285 295H515" stroke="#2a1d14" stroke-width="10"/><path d="M270 40 L190 70 V410 L270 430Z" fill="#3a281b"/><path d="M530 40 L600 66 V412 L530 430Z" fill="#33231a"/><rect x="380" y="240" width="64" height="50" fill="#e8e0cf" transform="rotate(-6 412 265)"/><rect x="380" y="240" width="7" height="50" fill="#cbbfa6" transform="rotate(-6 412 265)"/>${d}<rect x="232" y="330" width="22" height="60" rx="3" fill="#efe4cf"/><path d="M243 300 C236 315 237 323 243 330 C249 323 250 315 243 300Z" fill="#ffcf73" class="fl"/>`,
    );
  },
  curtain() {
    return wrap(
      `<rect width="800" height="450" fill="#07080c"/><rect x="470" y="70" width="230" height="210" fill="#141c28"/><path d="M450 40 L720 40" stroke="#6d5a2f" stroke-width="6" stroke-dasharray="18 26"/><path d="M190 140 C260 60 380 90 430 150 C470 200 440 300 520 360 C420 380 300 380 230 330 C160 280 230 220 190 140Z" fill="#b8913c"/><path d="M230 160 C300 120 360 150 400 200 C430 240 420 300 470 345" stroke="#e0bd66" stroke-width="5" fill="none" opacity=".7"/><path d="M60 410 Q200 380 330 420" stroke="#e9e1cf" stroke-width="10" fill="none" opacity=".2"/><g fill="#d9b860"><circle cx="520" cy="120" r="6"/><circle cx="610" cy="95" r="5"/><circle cx="660" cy="150" r="5"/><circle cx="560" cy="60" r="4"/></g>`,
    );
  },
  morning(p) {
    const paint = p.paint
      ? `<rect x="176" y="146" width="228" height="198" fill="#cbb89a"/>${figure(225, 120, '#3b3036')}${figure(275, 110, '#6e3940')}${figure(322, 78, '#45546b')}${figure(362, 66, '#8a6a3b')}`
      : '';
    return wrap(
      `<rect width="800" height="450" fill="url(#morn)"/><rect x="520" y="40" width="230" height="250" fill="#eef2f4"/><path d="M635 40V290M520 165H750" stroke="#a7b0b8" stroke-width="7"/><path d="M500 30 Q560 160 520 300 L470 300 Q510 160 470 30Z" fill="#c9a24c"/><path d="M200 420 L290 120 M380 420 L290 120 M290 120 L290 420" stroke="#5a4532" stroke-width="10"/><rect x="170" y="140" width="240" height="210" fill="#efe9dc" stroke="#5a4532" stroke-width="6"/>${paint}<rect x="0" y="420" width="800" height="30" fill="#5a5f66"/>`,
    );
  },
  flat() {
    const r = rng(9);
    let d = '';
    for (let i = 0; i < 30; i++)
      d += `<circle cx="${690 + r() * 80}" cy="${80 + r() * 300}" r="1.4" fill="#e9dcc0" opacity="${0.2 + r() * 0.4}"/>`;
    return wrap(
      `<rect width="800" height="450" fill="#0b0d13"/><rect x="40" y="60" width="230" height="360" fill="#10131a"/><rect x="60" y="90" width="190" height="70" fill="#2a2f3a"/><path d="M155 90V160" stroke="#0b0d13" stroke-width="4"/><rect x="52" y="262" width="206" height="12" fill="#3a3f4a"/><rect x="60" y="274" width="190" height="116" fill="#262b36"/><path d="M155 274V390" stroke="#0b0d13" stroke-width="4"/><circle cx="145" cy="330" r="3" fill="#8a8f99"/><circle cx="165" cy="330" r="3" fill="#8a8f99"/><rect x="330" y="80" width="170" height="175" fill="#121a27"/><path d="M415 80V255M330 168H500" stroke="#07080c" stroke-width="7"/><rect x="560" y="60" width="105" height="360" fill="#1d212b"/><path d="M612 60V420" stroke="#0b0d13" stroke-width="3"/><rect x="680" y="60" width="100" height="360" fill="#2a1d14"/><rect x="690" y="72" width="80" height="336" fill="#21170f"/><circle cx="698" cy="240" r="4" fill="#8a6a3b"/>${d}<rect x="300" y="300" width="230" height="14" fill="#1b1f29"/><rect x="360" y="255" width="90" height="46" rx="3" fill="#0f1117"/><rect x="0" y="420" width="800" height="30" fill="#0e1016"/>`,
    );
  },
  corridor() {
    return wrap(
      `<rect width="800" height="450" fill="#040406"/><path d="M0 0 L330 160 V300 L0 450Z" fill="#0e1016"/><path d="M800 0 L470 160 V300 L800 450Z" fill="#0b0d12"/><rect x="330" y="160" width="140" height="140" fill="#010102"/><path d="M0 450 L330 300 H470 L800 450Z" fill="#12141b"/><ellipse cx="400" cy="250" rx="22" ry="60" fill="#8fa3b8" opacity=".08"/>`,
    );
  },
  blackout() {
    return wrap('<rect width="800" height="450" fill="#000"/>');
  },
};

export const ART_IDS = Object.keys(SKETCHES);

export function artSvg(ref: ArtRef): string {
  const draw = SKETCHES[ref.id] ?? SKETCHES.blackout;
  return (draw as (p: Params) => string)(ref.params ?? {});
}

/** Стіл на обкладинці; написи беруться зі story.json. */
export function coverSvg(labels: Record<string, string>): string {
  const label = (k: string): string =>
    (labels[k] ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const lines = [60, 140, 230, 330, 420]
    .map((y) => `<path d="M0 ${y} Q400 ${y + 18} 800 ${y}"/>`)
    .join('');
  const windows = Array.from(
    { length: 8 },
    (_, r) =>
      `<rect x="124" y="${328 + r * 12}" width="6" height="5" fill="${r === 4 ? '#d9a75c' : '#2b3342'}"/><rect x="138" y="${328 + r * 12}" width="6" height="5" fill="#2b3342"/><rect x="152" y="${328 + r * 12}" width="6" height="5" fill="${r === 2 ? '#d9a75c' : '#2b3342'}"/>`,
  ).join('');
  return `<svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="cg"><stop offset="0" stop-color="#ffb347" stop-opacity=".45"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs><rect width="800" height="500" fill="#1a110c"/><g opacity=".25" stroke="#0d0805" stroke-width="3">${lines}</g><circle cx="610" cy="150" r="260" fill="url(#cg)"/><g transform="rotate(-8 330 280)"><rect x="200" y="150" width="270" height="210" fill="#e8e0cf"/><rect x="200" y="150" width="14" height="210" fill="#cbbfa6"/><path d="M230 200H440M230 225H430M230 250H445M230 275H420" stroke="#9b8f7b" stroke-width="3"/><text x="240" y="330" font-family="Caveat,cursive" font-size="30" fill="#c3141b">${label('bookCurse')}</text></g><rect x="595" y="120" width="30" height="120" rx="4" fill="#efe4cf"/><path d="M610 78 C598 100 600 112 610 120 C620 112 622 100 610 78Z" fill="#ffcf73" class="fl"/><path d="M560 240 H660 L648 280 H572Z" fill="#6b4d36"/><g transform="rotate(10 140 380)"><rect x="70" y="300" width="140" height="170" fill="#f3efe6"/><rect x="82" y="312" width="116" height="118" fill="#111723"/><rect x="118" y="322" width="44" height="108" fill="#1f2633"/>${windows}<text x="140" y="456" text-anchor="middle" font-family="Caveat,cursive" font-size="20" fill="#3a3028">${label('building')}</text></g><g transform="rotate(-20 640 400)"><circle cx="600" cy="400" r="18" fill="none" stroke="#b39a5a" stroke-width="6"/><rect x="616" y="396" width="70" height="8" fill="#b39a5a"/><rect x="676" y="404" width="6" height="12" fill="#b39a5a"/><rect x="560" y="420" width="70" height="40" rx="4" fill="#d8c9a6"/><text x="595" y="446" text-anchor="middle" font-family="Caveat,cursive" font-size="20" fill="#3a3028">${label('key')}</text></g></svg>`;
}

/** Мініатюра на картці справи (ключ — поле thumb у cases.json). */
export function caseThumb(key: string): string {
  const fig = (x: number, h: number, c: string): string =>
    `<circle cx="${x}" cy="${150 - h - 9}" r="9" fill="${c}"/><path d="M${x - 12} 150 Q${x} ${150 - h} ${x + 12} 150Z" fill="${c}"/>`;
  if (key === 'family')
    return `<svg viewBox="0 0 120 160"><rect width="120" height="160" fill="#cbb89a"/>${fig(25, 80, '#3b3036')}${fig(52, 72, '#6e3940')}${fig(78, 50, '#45546b')}${fig(100, 42, '#8a6a3b')}</svg>`;
  return `<svg viewBox="0 0 120 160"><rect width="120" height="160" fill="#b8bcc6"/><text x="60" y="88" text-anchor="middle" font-size="44" fill="#7c8190">?</text></svg>`;
}
