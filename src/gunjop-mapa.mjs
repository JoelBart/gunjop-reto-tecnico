import { readFileSync } from 'node:fs';

const input = process.argv[2];
if (!input) throw new Error('Uso: node src/gunjop-mapa.mjs <resultado-espacial.json>');
const { spatial: data } = JSON.parse(readFileSync(input, 'utf8').replace(/^\uFEFF/, ''));
if (!data) throw new Error('Genera el resultado con gunjop-telemetry.mjs --spatial');

const allCells = [...data.long.grid, ...data.rest.grid];
const xValues = allCells.map(cell => cell[0]);
const yValues = allCells.map(cell => cell[1]);
const minX = Math.min(...xValues) - 270;
const maxX = Math.max(...xValues) + 270;
const minY = Math.min(...yValues) - 270;
const maxY = Math.max(...yValues) + 270;
const scale = Math.min(800 / (maxX - minX), 550 / (maxY - minY));
const x = value => 480 + (value - (minX + maxX) / 2) * scale;
const y = value => 367 - (value - (minY + maxY) / 2) * scale;
const fixed = value => value.toFixed(2);
const size = 50 * scale;

function track(cells, color, opacity) {
  return cells.filter(cell => cell[3] >= 0.1).map(([cx, cy]) =>
    `<rect x="${fixed(x(cx) - size / 2)}" y="${fixed(y(cy) - size / 2)}" width="${fixed(size)}" height="${fixed(size)}"/>`,
  ).join('\n').replace(/^/, `<g fill="${color}" opacity="${opacity}">\n`) + '\n</g>';
}

function anchor(point, label, dx, dy) {
  const px = x(point.x);
  const py = y(point.y);
  return `<g>
    <circle cx="${fixed(px)}" cy="${fixed(py)}" r="${fixed(500 * scale)}" fill="none" stroke="#6b7789" stroke-dasharray="5 5"/>
    <path d="M ${fixed(px - 5)} ${fixed(py)} h 10 M ${fixed(px)} ${fixed(py - 5)} v 10" stroke="#152336" stroke-width="1.5"/>
    <text x="${fixed(px + dx)}" y="${fixed(py + dy)}" text-anchor="${dx < 0 ? 'end' : 'start'}" font-weight="600">${label}</text>
  </g>`;
}

const stops = data.long.grid.filter(cell => cell[2] >= 0.1).sort((a, b) => a[2] - b[2]);
const dots = stops.map(([cx, cy, minutes]) =>
  `<circle cx="${fixed(x(cx))}" cy="${fixed(y(cy))}" r="${fixed(Math.sqrt(minutes) * 1.55)}"/>`,
).join('\n');
const [hx, hy, minutes, , cycles] = stops.at(-1);
const hotX = x(hx);
const hotY = y(hy);
const scaleX = 900 - 500 * scale;

console.log(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="752" viewBox="0 0 960 752" role="img" aria-labelledby="titulo descripcion">
  <title id="titulo">Paradas después de la salida en vacío</title>
  <desc id="descripcion">Mapa basado en GPS. La principal concentración de paradas de los ciclos largos queda alejada de los centros estimados de carguío y descarga.</desc>
  <rect width="960" height="752" fill="#f7f9fc"/>
  <g font-family="system-ui, sans-serif" fill="#152336" font-size="16">
    <text x="40" y="43" font-size="27" font-weight="700">Paradas después de la salida en vacío</text>
    <text x="40" y="71" fill="#455468">TAJO JUSTA → BOT-700-DES_RAM_S · ${data.long.cycles} ciclos largos y ${data.rest.cycles} de comparación</text>
    ${track(data.rest.grid, '#77859a', '0.35')}
    ${track(data.long.grid, '#19819a', '0.58')}
    <g fill="#a34225" opacity="0.83">${dots}</g>
    ${anchor(data.anchors.load, 'Carguío', 13, 21)}
    ${anchor(data.anchors.dump, 'Descarga', -12, -12)}
    <path d="M ${fixed(hotX + 10)} ${fixed(hotY - 10)} l 15 -15 h 10" fill="none" stroke="#152336"/>
    <text x="${fixed(hotX + 43)}" y="${fixed(hotY - 20)}" font-weight="700">${Math.round(minutes)} min · ${cycles} ciclos</text>
    <path d="M ${fixed(scaleX)} 608 v 5 H 900 v -5" stroke="#455468" fill="none"/>
    <text x="900" y="634" text-anchor="end" fill="#455468" font-size="14">500 unidades locales</text>
    <circle cx="45" cy="672" r="6" fill="#a34225"/>
    <text x="58" y="677">Minutos a velocidad cero</text>
    <rect x="305" y="666" width="12" height="12" fill="#19819a" opacity="0.7"/>
    <text x="324" y="677">Recorrido de ciclos largos</text>
    <rect x="590" y="666" width="12" height="12" fill="#77859a" opacity="0.55"/>
    <text x="608" y="677">Recorrido de comparación</text>
    <text x="40" y="710" fill="#455468" font-size="14">Círculos punteados de 500 unidades alrededor de los centros estimados de carguío y descarga.</text>
    <text x="40" y="732" fill="#455468" font-size="14">Cuadrícula de la exportación. Referencia geográfica pendiente de confirmar.</text>
  </g>
</svg>`);
