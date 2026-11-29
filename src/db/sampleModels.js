// Простые демо-модели: плоский контур, выдавленный по высоте. Так в репозитории нет бинарных файлов.
const fs = require('node:fs');
const path = require('node:path');

const polar = (count, radius) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const r = radius(i);
    return [r * Math.cos(angle), r * Math.sin(angle)];
  });
const rect = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];

// контуры заданы против часовой стрелки
const shapes = [
  { outline: polar(48, (i) => (i % 4 < 2 ? 20 : 16)), height: 8 },          // шестерня
  { outline: polar(24, (i) => (i % 8 < 4 ? 9 : 7)), height: 40, twist: 4 }, // червяк
  { outline: polar(6, () => 8), height: 6 },                                // болт
  { outline: polar(32, (i) => (i % 16 < 2 ? 18 : 7)), height: 5 },          // барашек
  { outline: rect(90, 60), height: 28 },                                    // корпус
  { outline: rect(40, 30), height: 20 },                                    // коробка
  { outline: [[0, 0], [50, 0], [50, 8], [10, 8], [10, 45], [0, 45]], height: 20 },              // держатель
  { outline: [[0, 0], [40, 0], [40, 10], [12, 10], [12, 40], [40, 40], [40, 50], [0, 50]], height: 10 }, // струбцина
  { outline: polar(36, (i) => (i % 6 < 3 ? 22 : 18)), height: 60, twist: 1.6 }, // ваза
  { outline: [[0, 0], [60, 0], [60, 14], [52, 14], [52, 6], [20, 6], [8, 45], [0, 45]], height: 40 }, // подставка
];

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const inside = (p, a, b, c) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;

// Разбивает контур на треугольники (метод отрезания «ушей»)
function triangulate(points) {
  const rest = points.map((_, i) => i);
  const result = [];
  while (rest.length > 3) {
    const ear = rest.findIndex((current, k) => {
      const prev = rest[(k + rest.length - 1) % rest.length];
      const next = rest[(k + 1) % rest.length];
      const [a, b, c] = [points[prev], points[current], points[next]];
      return cross(a, b, c) > 0 &&
        !rest.some((i) => i !== prev && i !== current && i !== next && inside(points[i], a, b, c));
    });
    if (ear < 0) throw new Error('Контур не разбивается на треугольники');
    result.push([rest[(ear + rest.length - 1) % rest.length], rest[ear], rest[(ear + 1) % rest.length]]);
    rest.splice(ear, 1);
  }
  result.push([...rest]);
  return result;
}

// Вершины и треугольники выдавленного тела; twist — поворот верха в радианах
function mesh({ outline, height, twist = 0 }) {
  const n = outline.length;
  const layers = twist ? 24 : 1;
  const vertices = [];
  for (let layer = 0; layer <= layers; layer++) {
    const t = layer / layers;
    const [sin, cos] = [Math.sin(twist * t), Math.cos(twist * t)];
    for (const [x, y] of outline) vertices.push([x * cos - y * sin, x * sin + y * cos, height * t]);
  }
  const faces = [];
  for (let layer = 0; layer < layers; layer++) {
    for (let i = 0; i < n; i++) {
      const a = layer * n + i;
      const b = layer * n + ((i + 1) % n);
      faces.push([a, b, b + n], [a, b + n, a + n]);
    }
  }
  for (const [a, b, c] of triangulate(outline)) {
    faces.push([c, b, a]); // дно смотрит вниз
    faces.push([a + layers * n, b + layers * n, c + layers * n]);
  }
  return { vertices, faces };
}

const num = (v) => v.toFixed(4);

function toStl(shape) {
  const { vertices, faces } = mesh(shape);
  const facets = faces.map((face) =>
    ` facet normal 0 0 0\n  outer loop\n${face.map((i) => `   vertex ${vertices[i].map(num).join(' ')}`).join('\n')}\n  endloop\n endfacet`);
  return `solid sample\n${facets.join('\n')}\nendsolid sample\n`;
}

function toObj(shape) {
  const { vertices, faces } = mesh(shape);
  return [
    ...vertices.map((v) => `v ${v.map(num).join(' ')}`),
    ...faces.map((f) => `f ${f.map((i) => i + 1).join(' ')}`),
  ].join('\n') + '\n';
}

// STEP: точная модель из плоских граней (без закрутки)
function toStep({ outline, height }) {
  const lines = [];
  const add = (body) => {
    lines.push(`#${lines.length + 1}=${body};`);
    return `#${lines.length}`;
  };
  const real = (v) => (Number.isInteger(v) ? `${v}.` : v.toFixed(6));
  const point = (p) => add(`CARTESIAN_POINT('',(${p.map(real).join(',')}))`);
  const direction = (d) => {
    const length = Math.hypot(...d);
    return add(`DIRECTION('',(${d.map((v) => real(v / length)).join(',')}))`);
  };

  const n = outline.length;
  const bottom = outline.map(([x, y]) => [x, y, 0]);
  const top = outline.map(([x, y]) => [x, y, height]);
  const vertex = (p) => add(`VERTEX_POINT('',${point(p)})`);
  const bottomV = bottom.map(vertex);
  const topV = top.map(vertex);

  const edge = (from, to, fromV, toV) => {
    const delta = to.map((v, k) => v - from[k]);
    const vector = add(`VECTOR('',${direction(delta)},1.)`);
    const line = add(`LINE('',${point(from)},${vector})`);
    return add(`EDGE_CURVE('',${fromV},${toV},${line},.T.)`);
  };
  const next = (i) => (i + 1) % n;
  const bottomE = outline.map((_, i) => edge(bottom[i], bottom[next(i)], bottomV[i], bottomV[next(i)]));
  const topE = outline.map((_, i) => edge(top[i], top[next(i)], topV[i], topV[next(i)]));
  const sideE = outline.map((_, i) => edge(bottom[i], top[i], bottomV[i], topV[i]));

  const face = (edges, origin, normal, reference) => {
    const oriented = edges.map(([id, forward]) => add(`ORIENTED_EDGE('',*,*,${id},${forward ? '.T.' : '.F.'})`));
    const loop = add(`EDGE_LOOP('',(${oriented.join(',')}))`);
    const bound = add(`FACE_OUTER_BOUND('',${loop},.T.)`);
    const axis = add(`AXIS2_PLACEMENT_3D('',${point(origin)},${direction(normal)},${direction(reference)})`);
    const plane = add(`PLANE('',${axis})`);
    return add(`ADVANCED_FACE('',(${bound}),${plane},.T.)`);
  };

  const faces = outline.map((_, i) => {
    const dx = bottom[next(i)][0] - bottom[i][0];
    const dy = bottom[next(i)][1] - bottom[i][1];
    return face(
      [[bottomE[i], true], [sideE[next(i)], true], [topE[i], false], [sideE[i], false]],
      bottom[i], [dy, -dx, 0], [dx, dy, 0],
    );
  });
  faces.push(face(topE.map((id) => [id, true]), top[0], [0, 0, 1], [1, 0, 0]));
  faces.push(face(bottomE.map((id) => [id, false]).reverse(), bottom[0], [0, 0, -1], [1, 0, 0]));

  const shell = add(`CLOSED_SHELL('',(${faces.join(',')}))`);
  const solid = add(`MANIFOLD_SOLID_BREP('sample',${shell})`);
  const mm = add('(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))');
  const rad = add('(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))');
  const sr = add('(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())');
  const uncertainty = add(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-05),${mm},'distance_accuracy_value','')`);
  const context = add(`(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${uncertainty})) GLOBAL_UNIT_ASSIGNED_CONTEXT((${mm},${rad},${sr})) REPRESENTATION_CONTEXT('',''))`);
  const shapeRep = add(`ADVANCED_BREP_SHAPE_REPRESENTATION('',(${solid}),${context})`);
  const app = add("APPLICATION_CONTEXT('automotive design')");
  add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${app})`);
  const productContext = add(`PRODUCT_CONTEXT('',${app},'mechanical')`);
  const product = add(`PRODUCT('sample','sample','',(${productContext}))`);
  const formation = add(`PRODUCT_DEFINITION_FORMATION('','',${product})`);
  const definitionContext = add(`PRODUCT_DEFINITION_CONTEXT('part definition',${app},'design')`);
  const definition = add(`PRODUCT_DEFINITION('design','',${formation},${definitionContext})`);
  const definitionShape = add(`PRODUCT_DEFINITION_SHAPE('','',${definition})`);
  add(`SHAPE_DEFINITION_REPRESENTATION(${definitionShape},${shapeRep})`);

  return [
    'ISO-10303-21;', 'HEADER;',
    "FILE_DESCRIPTION((''),'2;1');",
    "FILE_NAME('sample.step','2026-01-01T00:00:00',(''),(''),'','','');",
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN'));",
    'ENDSEC;', 'DATA;', ...lines, 'ENDSEC;', 'END-ISO-10303-21;', '',
  ].join('\n');
}

const writers = { stl: toStl, obj: toObj, step: toStep };

// Создаёт недостающие файлы для моделей из сидов
function writeSampleFiles(db, uploadsDir) {
  const rows = db.prepare("SELECT file_path, format FROM models WHERE file_path LIKE 'seed/%'").all();
  for (const { file_path: filePath, format } of rows) {
    const target = path.join(uploadsDir, filePath);
    if (fs.existsSync(target)) continue;
    const number = Number.parseInt(path.basename(filePath), 10);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, writers[format](shapes[number - 1]));
  }
}

module.exports = { writeSampleFiles, writers, rect };
