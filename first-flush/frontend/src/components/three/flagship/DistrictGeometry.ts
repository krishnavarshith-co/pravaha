import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const shoreline = (x: number) =>
  15.6 + Math.sin(x * 0.035) * 2.4 + x * 0.035;
export const landHeight = (x: number, z: number) =>
  z > shoreline(x) ? -1.8 : 1.65 + Math.max(0, -z - 70) * 0.018;
export const BLOCKS = [
  { x: -37, z: -31, w: 15, d: 12, h: 17, type: 0 },
  { x: -17, z: -46, w: 14, d: 13, h: 25, type: 1 },
  { x: 4, z: -41, w: 16, d: 12, h: 15, type: 2 },
  { x: 27, z: -39, w: 13, d: 16, h: 31, type: 1 },
  { x: 47, z: -23, w: 17, d: 12, h: 13, type: 0 },
  { x: -45, z: -9, w: 13, d: 12, h: 12, type: 2 },
  { x: -31, z: 3, w: 11, d: 9, h: 10, type: 0 },
  { x: 43, z: 1, w: 15, d: 10, h: 7, type: 3 },
  { x: 1, z: -15, w: 10, d: 9, h: 12, type: 2 },
  { x: 56, z: -47, w: 15, d: 14, h: 21, type: 0 },
] as const;
export type MaterialKey =
  | "stone"
  | "concrete"
  | "warm"
  | "glass"
  | "metal"
  | "darkMetal"
  | "roof"
  | "road"
  | "line"
  | "leaf"
  | "bark"
  | "soil";

export function buildDistrict() {
  const buckets = new Map<MaterialKey, THREE.BufferGeometry[]>();
  const matrix = new THREE.Matrix4(),
    quaternion = new THREE.Quaternion();
  function add(
    key: MaterialKey,
    g: THREE.BufferGeometry,
    p: THREE.Vector3 | number[],
    rot: number[] = [0, 0, 0],
  ) {
    quaternion.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
    matrix.compose(
      p instanceof THREE.Vector3 ? p : new THREE.Vector3(...p),
      quaternion,
      new THREE.Vector3(1, 1, 1),
    );
    g.applyMatrix4(matrix);
    const geo = g.index ? g.toNonIndexed() : g;
    if (geo !== g) g.dispose();
    const uv = geo.getAttribute("uv");
    if (!uv)
      geo.setAttribute(
        "uv",
        new THREE.Float32BufferAttribute(
          new Float32Array(geo.getAttribute("position").count * 2),
          2,
        ),
      );
    const list = buckets.get(key) || [];
    list.push(geo);
    buckets.set(key, list);
  }
  function box(
    key: MaterialKey,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
  ) {
    add(key, new THREE.BoxGeometry(w, h, d), [x, y, z], [0, ry, 0]);
  }
  function cylinder(
    key: MaterialKey,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
  ) {
    add(key, new THREE.CylinderGeometry(r, r, h, 12), [x, y, z]);
  }
  function path(key: MaterialKey, points: THREE.Vector3[], r: number) {
    add(
      key,
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points),
        Math.max(8, points.length * 4),
        r,
        6,
        false,
      ),
      [0, 0, 0],
    );
  }
  function footprint(
    key: MaterialKey,
    points: number[][],
    x: number,
    y: number,
    z: number,
    h: number,
  ) {
    const s = new THREE.Shape();
    points.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: h,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      steps: 1,
      curveSegments: 12,
    });
    g.rotateX(-Math.PI / 2);
    add(key, g, [x, y, z]);
  }
  // Architecture: recessed glazing, structural piers, balcony slabs, rails, fins and roof plant.
  for (const b of BLOCKS) {
    const y = landHeight(b.x, b.z),
      floors = Math.floor(b.h / 3),
      storey = b.h / floors;
    if (b.type === 0) {
      const outline = [
        [-b.w / 2, -b.d / 2],
        [b.w / 2, -b.d / 2],
        [b.w / 2, b.d / 2],
        [b.w * 0.05, b.d / 2],
        [b.w * 0.05, b.d * 0.05],
        [-b.w / 2, b.d * 0.05],
      ];
      footprint("warm", outline, b.x, y, b.z, b.h);
      for (let f = 0; f < floors; f++) {
        const fy = y + f * storey;
        box(
          "stone",
          b.x,
          fy + 0.18,
          b.z + b.d / 2 + 0.38,
          b.w + 0.9,
          0.22,
          1.7,
        );
        for (let col = 0; col < Math.floor(b.w / 2.6); col++) {
          const x = b.x - b.w / 2 + 1.25 + col * 2.6;
          box("glass", x, fy + 1.6, b.z + b.d / 2 + 0.05, 1.6, 2.15, 0.09);
          box(
            "concrete",
            x - 1.02,
            fy + 1.6,
            b.z + b.d / 2 + 0.24,
            0.25,
            storey,
            0.42,
          );
        }
        box(
          "metal",
          b.x,
          fy + 1.08,
          b.z + b.d / 2 + 1.12,
          b.w + 0.7,
          0.045,
          0.05,
        );
        for (let q = 0; q < b.w; q += 0.55)
          box(
            "metal",
            b.x - b.w / 2 + q,
            fy + 0.68,
            b.z + b.d / 2 + 1.12,
            0.025,
            0.8,
            0.025,
          );
        box("stone", b.x - b.w / 2 - 0.15, fy + 0.1, b.z, 0.3, 0.22, b.d);
        for (let q = 0; q < 3; q++)
          box(
            "glass",
            b.x - b.w / 2 - 0.05,
            fy + 1.55,
            b.z - b.d / 2 + 1.6 + q * 2.7,
            0.07,
            1.8,
            1.8,
          );
      }
      box("concrete", b.x, y + b.h + 0.15, b.z, b.w + 0.5, 0.3, b.d + 0.5);
      box("stone", b.x + b.w * 0.22, y + b.h + 1, b.z - b.d * 0.2, 3, 1.7, 3);
      cylinder("darkMetal", b.x - b.w * 0.2, y + b.h + 0.9, b.z, 1, 0.9);
    } else if (b.type === 1) {
      const s = [
        [-b.w / 2, -b.d / 2],
        [b.w / 2 - 2, -b.d / 2],
        [b.w / 2, -b.d / 2 + 2],
        [b.w / 2, b.d / 2],
        [-b.w / 2, b.d / 2],
      ];
      footprint("glass", s, b.x, y, b.z, b.h);
      // Deep vertical fins, expressed structural rhythm and a double-height stone lobby.
      for (let x = -b.w / 2; x <= b.w / 2; x += 1.25) {
        box(
          "metal",
          b.x + x,
          y + b.h / 2,
          b.z + b.d / 2 + 0.18,
          0.1,
          b.h,
          0.48,
        );
        box(
          "metal",
          b.x + x,
          y + b.h / 2,
          b.z - b.d / 2 - 0.12,
          0.08,
          b.h,
          0.3,
        );
      }
      for (let z = -b.d / 2; z <= b.d / 2; z += 1.3)
        box(
          "metal",
          b.x + b.w / 2 + 0.12,
          y + b.h / 2,
          b.z + z,
          0.35,
          b.h,
          0.09,
        );
      for (let f = 0; f <= floors; f++) {
        box("stone", b.x, y + f * storey, b.z + b.d / 2 + 0.1, b.w, 0.17, 0.26);
        box("metal", b.x + b.w / 2 + 0.1, y + f * storey, b.z, 0.22, 0.12, b.d);
      }
      for (let x = -b.w / 2 + 0.7; x < b.w / 2; x += 3.7)
        box("stone", b.x + x, y + 2, b.z + b.d / 2 + 0.45, 0.48, 4, 0.9);
      box("stone", b.x, y + 4.2, b.z + b.d / 2 + 1.2, b.w + 1, 0.28, 3);
      box("darkMetal", b.x, y + b.h + 0.7, b.z, b.w * 0.7, 1.3, b.d * 0.65);
      for (let q = 0; q < 4; q++)
        box(
          "metal",
          b.x - b.w * 0.25 + q * 2,
          y + b.h + 1.45,
          b.z,
          1.6,
          0.2,
          3.5,
          -0.15,
        );
    } else if (b.type === 2) {
      // Art-deco corner block: rounded frontage, horizontal cornices and projecting shades.
      const curve: number[][] = [
        [-b.w / 2, -b.d / 2],
        [b.w / 2 - 2, -b.d / 2],
      ];
      for (let i = 0; i <= 8; i++) {
        const a = -Math.PI / 2 + ((i / 8) * Math.PI) / 2;
        curve.push([
          b.w / 2 - 2 + 2 * Math.cos(a),
          -b.d / 2 + 2 + 2 * Math.sin(a),
        ]);
      }
      curve.push([b.w / 2, b.d / 2], [-b.w / 2, b.d / 2]);
      footprint("stone", curve, b.x, y, b.z, b.h);
      for (let f = 0; f < floors; f++) {
        const fy = y + f * storey;
        box(
          "warm",
          b.x,
          fy + storey - 0.1,
          b.z + b.d / 2 + 0.35,
          b.w + 0.5,
          0.25,
          0.9,
        );
        // Detailed front facade uses the licensed architectural glTF; side bays remain procedural.
        for (let q = 0; q < 3; q++)
          box(
            "glass",
            b.x + b.w / 2 + 0.04,
            fy + 1.65,
            b.z - b.d * 0.3 + q * b.d * 0.3,
            0.06,
            1.75,
            b.d * 0.19,
          );
      }
      box("warm", b.x, y + b.h + 0.25, b.z, b.w + 0.5, 0.5, b.d + 0.5);
      for (let q = 0; q < 4; q++)
        cylinder(
          "concrete",
          b.x - b.w * 0.35 + q * b.w * 0.23,
          y + 1.5,
          b.z + b.d / 2 + 0.75,
          0.18,
          3,
        );
      box("roof", b.x, y + b.h + 0.58, b.z, b.w - 0.6, 0.15, b.d - 0.6);
    } else {
      // Coastal workshop: repeated sawtooth roof bays are structural, not a textured cube.
      box("warm", b.x, y + b.h * 0.35, b.z, b.w, b.h * 0.7, b.d);
      for (let q = 0; q < 3; q++) {
        const x = b.x - b.w / 2 + ((q + 0.5) * b.w) / 3;
        box(
          "roof",
          x,
          y + b.h * 0.77,
          b.z,
          b.w / 3 + 0.25,
          0.16,
          b.d + 0.5,
          0.0,
        );
        add(
          "roof",
          new THREE.BoxGeometry(b.w / 3 + 0.2, 0.14, b.d + 0.5),
          [x, y + b.h * 0.8, b.z],
          [0, 0, 0.22],
        );
        box(
          "glass",
          x,
          y + b.h * 0.65,
          b.z + b.d / 2 + 0.04,
          b.w / 3 - 0.45,
          1,
          0.08,
        );
        box(
          "darkMetal",
          x,
          y + 1.5,
          b.z + b.d / 2 + 0.05,
          b.w / 3 - 1,
          2.7,
          0.08,
        );
      }
    }
    // Paving and accessible entrances anchor architecture to its street.
    box("concrete", b.x, y + 0.025, b.z + b.d / 2 + 1.1, b.w + 2, 0.05, 2.3);
  }
  // Lower-detail city fabric continues toward the atmospheric horizon.
  for (let i = 0; i < 48; i++) {
    const x = -115 + (i % 12) * 20 + (i % 3) * 2,
      z = -70 - Math.floor(i / 12) * 21,
      h = 7 + ((i * 17) % 22),
      w = 9 + (i % 4) * 1.8,
      d = 10 + (i % 3) * 2,
      y = landHeight(x, z);
    box(i % 3 === 0 ? "stone" : "concrete", x, y + h / 2, z, w, h, d);
    for (let f = 1; f < h / 3; f++) {
      box("glass", x, y + f * 3, z + d / 2 + 0.03, w - 0.6, 1.5, 0.04);
      box("stone", x, y + f * 3 + 1, z + d / 2 + 0.14, w + 0.3, 0.15, 0.3);
    }
    box("warm", x, y + h + 0.15, z, w + 0.5, 0.3, d + 0.5);
  }
  // Connected roads extend into surrounding infrastructure; no exposed model base.
  for (const [x, z, w, d] of [
    [0, -25, 220, 7],
    [-16, -44, 7, 100],
    [29, -44, 7, 100],
    [0, 6, 220, 6],
  ] as number[][]) {
    box("road", x, 1.78, z, w, 0.08, d);
    if (w > d) {
      box("stone", x, 1.86, z - d / 2 - 0.3, w, 0.16, 0.6);
      box("stone", x, 1.86, z + d / 2 + 0.3, w, 0.16, 0.6);
      for (let q = -95; q < 100; q += 5) box("line", q, 1.83, z, 2, 0.012, 0.1);
    } else {
      box("stone", x - w / 2 - 0.3, 1.86, z, 0.6, 0.16, d);
      box("stone", x + w / 2 + 0.3, 1.86, z, 0.6, 0.16, d);
      for (let q = -86; q < 13; q += 5) box("line", x, 1.83, q, 0.1, 0.012, 2);
    }
  }
  // Zebra crossings and recessed gullies.
  for (const cx of [-16, 29])
    for (let i = 0; i < 7; i++)
      box("line", cx - 2.6 + i * 0.85, 1.84, 1.5, 0.4, 0.012, 2.2);
  for (let x = -65; x < 70; x += 12) {
    box("darkMetal", x, 1.87, 9.35, 1.1, 0.045, 0.5);
    for (let g = 0; g < 9; g++)
      box("metal", x - 0.48 + g * 0.12, 1.9, 9.35, 0.045, 0.045, 0.48);
  }
  // Curved stone sea wall, coping, promenade joints and protective railings.
  for (let i = -85; i < 100; i += 2) {
    const z = shoreline(i),
      angle = -Math.atan(shoreline(i + 1) - z);
    box("stone", i, 0.72, z, 2.1, 2, 0.9, angle);
    box("concrete", i, 1.84, z - 0.1, 2.12, 0.22, 1.3, angle);
    box("warm", i, 1.74, z - 2, 2.1, 0.16, 3.1, angle);
    cylinder("metal", i, 2.3, z - 0.4, 0.035, 1);
    box("metal", i, 2.8, z - 0.4, 2.1, 0.045, 0.045, angle);
    // Weathered stone masonry joints remain geometry at close range.
    box("darkMetal", i, 0.55, z + 0.46, 0.018, 1.45, 0.012, angle);
  }
  // Palms with curved trunks and individual tapered fronds, clustered beside the promenade.
  for (const [x, z] of [
    [-55, 11],
    [-38, 10],
    [-22, 11],
    [-4, 11],
    [12, 12],
    [37, 12],
    [53, 11],
    [-38, -18],
    [44, -14],
  ]) {
    const h = 6.2 + (Math.abs(x) % 3) * 0.7,
      y = landHeight(x, z);
    path(
      "bark",
      [
        new THREE.Vector3(x, y, z),
        new THREE.Vector3(x + 0.2, y + h * 0.55, z + 0.1),
        new THREE.Vector3(x + 0.65, y + h, z),
      ],
      0.13,
    );
    cylinder("soil", x, y + 0.01, z, 1.1, 0.06);
    for (let l = 0; l < 9; l++) {
      const a = (l * Math.PI * 2) / 9,
        points: number[] = [],
        idx: number[] = [];
      for (let j = 0; j <= 12; j++) {
        const t = j / 12,
          dist = t * 3.5,
          width = Math.sin(t * Math.PI) * 0.36;
        for (const sign of [-1, 1])
          points.push(
            x + 0.65 + Math.cos(a) * dist + Math.sin(a) * width * sign,
            y + h + Math.sin(t * Math.PI) * 0.6 - t * t * 1.2,
            z + Math.sin(a) * dist - Math.cos(a) * width * sign,
          );
        if (j < 12) {
          const k = j * 2;
          idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      add("leaf", g, [0, 0, 0]);
    }
  }
  // Small sea-facing seats and bollards provide human scale, not fabricated operational assets.
  for (const x of [-47, -28, -8, 9, 39, 58]) {
    const z = shoreline(x) - 2.4;
    box("bark", x, 2.25, z, 1.8, 0.13, 0.5);
    box("bark", x, 2.6, z - 0.25, 1.8, 0.55, 0.08);
    for (const dx of [-0.65, 0.65])
      box("darkMetal", x + dx, 2, z, 0.06, 0.5, 0.4);
  }
  return Array.from(buckets, ([key, list]) => {
    const geometry = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    return { key, geometry };
  });
}
