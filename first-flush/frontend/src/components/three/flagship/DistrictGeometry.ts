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
  { x: -58, z: -31, w: 12, d: 11, h: 11, type: 3 },
  { x: 14, z: -58, w: 14, d: 11, h: 18, type: 2 },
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
  // Architecture: coastal stone podiums, recessed glazing, structural piers, rails, fins and roof penthouses.
  for (const b of BLOCKS) {
    const y = landHeight(b.x, b.z),
      floors = Math.floor(b.h / 3),
      storey = b.h / floors;
    // Plinth course anchoring building cleanly onto terrain grade
    box("stone", b.x, y + 0.35, b.z, b.w + 0.5, 0.7, b.d + 0.5);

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
          box("glass", x, fy + 1.6, b.z + b.d / 2 + 0.05, 1.65, 2.2, 0.09);
          box(
            "concrete",
            x - 1.02,
            fy + 1.6,
            b.z + b.d / 2 + 0.24,
            0.25,
            storey,
            0.42,
          );
          box(
            "darkMetal",
            x,
            fy + 1.6,
            b.z + b.d / 2 + 0.09,
            0.05,
            2.15,
            0.06,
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
      box("concrete", b.x, y + b.h + 0.16, b.z, b.w + 0.55, 0.32, b.d + 0.55);
      box("stone", b.x + b.w * 0.22, y + b.h + 1, b.z - b.d * 0.2, 3.2, 1.7, 3.2);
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
      // Deep vertical fins, expressed structural rhythm and double-height stone lobby.
      for (let x = -b.w / 2; x <= b.w / 2; x += 1.25) {
        box(
          "metal",
          b.x + x,
          y + b.h / 2,
          b.z + b.d / 2 + 0.18,
          0.11,
          b.h,
          0.52,
        );
        box(
          "metal",
          b.x + x,
          y + b.h / 2,
          b.z - b.d / 2 - 0.12,
          0.09,
          b.h,
          0.32,
        );
      }
      for (let z = -b.d / 2; z <= b.d / 2; z += 1.3)
        box(
          "metal",
          b.x + b.w / 2 + 0.12,
          y + b.h / 2,
          b.z + z,
          0.36,
          b.h,
          0.09,
        );
      for (let f = 0; f <= floors; f++) {
        box("stone", b.x, y + f * storey, b.z + b.d / 2 + 0.12, b.w, 0.18, 0.28);
        box("metal", b.x + b.w / 2 + 0.1, y + f * storey, b.z, 0.22, 0.12, b.d);
      }
      for (let x = -b.w / 2 + 0.7; x < b.w / 2; x += 3.7)
        box("stone", b.x + x, y + 2, b.z + b.d / 2 + 0.45, 0.48, 4, 0.9);
      box("stone", b.x, y + 4.2, b.z + b.d / 2 + 1.2, b.w + 1, 0.28, 3);
      box("darkMetal", b.x, y + b.h + 0.7, b.z, b.w * 0.72, 1.35, b.d * 0.65);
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
      // Coastal deco block: curved corner frontage, recessed glazing, horizontal cornices & entrance colonnade.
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
          "concrete",
          b.x,
          fy + storey - 0.1,
          b.z + b.d / 2 + 0.35,
          b.w + 0.5,
          0.25,
          0.9,
        );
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
      box("concrete", b.x, y + b.h + 0.25, b.z, b.w + 0.5, 0.5, b.d + 0.5);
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
      // Coastal stormwater pump & market hall: articulated sawtooth roof trusses, clerestory glass & service bays.
      box("warm", b.x, y + b.h * 0.36, b.z, b.w, b.h * 0.72, b.d);
      for (let q = 0; q < 3; q++) {
        const x = b.x - b.w / 2 + ((q + 0.5) * b.w) / 3;
        box(
          "roof",
          x,
          y + b.h * 0.78,
          b.z,
          b.w / 3 + 0.25,
          0.16,
          b.d + 0.5,
          0.0,
        );
        add(
          "roof",
          new THREE.BoxGeometry(b.w / 3 + 0.2, 0.14, b.d + 0.5),
          [x, y + b.h * 0.82, b.z],
          [0, 0, 0.22],
        );
        box(
          "glass",
          x,
          y + b.h * 0.66,
          b.z + b.d / 2 + 0.04,
          b.w / 3 - 0.45,
          1.05,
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
    // Roof terraces: raised limestone planters, planting beds, pergola slats and PV panels.
    const roofY = y + b.h + .65;
    if (b.type !== 3) {
      box("stone",b.x-b.w*.22,roofY,b.z,b.w*.38,.36,b.d*.68);
      box("leaf",b.x-b.w*.22,roofY+.22,b.z,b.w*.33,.1,b.d*.62);
      for(let i=0;i<5;i++) {
        const px=b.x+b.w*.16+i*.65;
        box("metal",px,roofY+1.6,b.z-b.d*.15,.16,.12,b.d*.42);
      }
      for(const x of [b.x+b.w*.14,b.x+b.w*.4]) for(const z of [b.z-b.d*.36,b.z+b.d*.06])
        box("metal",x,roofY+.75,z,.1,1.5,.1);
      for(let i=0;i<3;i++){
        const px=b.x-b.w*.28+i*b.w*.22;
        add("glass",new THREE.BoxGeometry(b.w*.18,.09,1.5),[px,roofY+.35,b.z-b.d*.34],[.18,0,0]);
        box("metal",px,roofY+.2,b.z-b.d*.34,b.w*.19,.09,1.6);
      }
    }
    // Wraparound projecting floor plates add depth to lower coastal residences.
    if(b.type===0){
      for(let f=1;f<=floors;f++) {
        box("stone",b.x,y+f*storey,b.z,b.w+.8,.18,b.d+.8);
        box("glass",b.x+b.w/2+.3,y+f*storey-.7,b.z,.06,1,b.d*.85);
      }
    }
    // Paving apron and accessible threshold connecting building to streetscape + rooftop utility cylinders.
    box("concrete", b.x, y + 0.025, b.z + b.d / 2 + 1.15, b.w + 2.2, 0.05, 2.4);
    if (b.type === 0 || b.type === 2) {
      cylinder("metal", b.x - b.w * 0.28, roofY + 0.85, b.z + b.d * 0.22, 0.65, 1.5);
      cylinder("concrete", b.x - b.w * 0.28, roofY + 1.68, b.z + b.d * 0.22, 0.7, 0.16);
      box("warm", b.x, y + 3.15, b.z + b.d / 2 + 0.85, b.w * 0.84, 0.14, 1.65);
    }
  }

  // Engineered coastal arterial roads with granite kerbs and lane markings.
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

  // Crossings and slatted cast-iron stormwater inlet trenches along roadside gutters.
  for (const cx of [-16, 29])
    for (let i = 0; i < 7; i++)
      box("line", cx - 2.6 + i * 0.85, 1.84, 1.5, 0.4, 0.012, 2.2);

  for (let x = -65; x < 70; x += 12) {
    box("stone", x, 1.845, 9.35, 1.35, 0.06, 0.66);
    box("darkMetal", x, 1.88, 9.35, 1.12, 0.04, 0.5);
    for (let g = 0; g < 9; g++)
      box("metal", x - 0.48 + g * 0.12, 1.91, 9.35, 0.045, 0.04, 0.48);
  }

  // Secondary commercial lane drainage grates & market canopy shelters
  for (let x = -54; x < 60; x += 14) {
    box("stone", x, 1.845, -21.1, 1.25, 0.06, 0.58);
    box("darkMetal", x, 1.88, -21.1, 1.0, 0.04, 0.42);
  }
  for (const mx of [-21, -7, 13]) {
    box("warm", mx, 4.1, -18.2, 4.6, 0.12, 2.8, 0.06);
    for (const dx of [-2.0, 2.0]) {
      cylinder("darkMetal", mx + dx, 2.9, -18.2, 0.08, 2.3);
    }
  }

  // Conceptual Coastal Outfall Structure (headwall, wingwalls & stainless louver screen)
  box("concrete", 22.5, 1.05, 15.8, 6.2, 2.5, 2.6);
  box("concrete", 19.2, 1.25, 17.1, 0.75, 2.1, 3.6);
  box("concrete", 25.8, 1.25, 17.1, 0.75, 2.1, 3.6);
  box("darkMetal", 22.5, 0.65, 17.15, 3.4, 1.35, 0.25);
  for (let b = -3; b <= 3; b++) {
    box("metal", 22.5 + b * 0.46, 0.65, 17.28, 0.07, 1.3, 0.1);
  }

  // Curved masonry coastal retaining seawall, coping, stepped buttresses, promenade & platinum balustrade.
  for (let i = -85; i < 100; i += 2) {
    const z = shoreline(i),
      angle = -Math.atan(shoreline(i + 1) - z);
    box("stone", i, 0.72, z, 2.1, 2.04, 0.95, angle);
    box("concrete", i, 1.84, z - 0.1, 2.12, 0.22, 1.35, angle);
    box("stone", i, 1.74, z - 2.05, 2.1, 0.16, 3.2, angle);
    cylinder("metal", i, 2.32, z - 0.4, 0.035, 1.04);
    box("metal", i, 2.82, z - 0.4, 2.1, 0.05, 0.05, angle);
    box("darkMetal", i, 0.55, z + 0.48, 0.022, 1.48, 0.015, angle);
    if (i % 10 === 0) {
      // Stepped structural seawall buttress extending down into the littoral zone
      box("concrete", i, 0.2, z + 0.7, 0.55, 1.8, 0.65, angle);
    }
  }

  // Landscaped coastal planter borders & recessed soil beds (populated with CC0 GLTF coastal shrubs).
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
    const y = landHeight(x, z);
    box("concrete", x, y + 0.14, z + 1.25, 2.7, 0.28, 0.2);
    box("concrete", x, y + 0.14, z - 1.25, 2.7, 0.28, 0.2);
    box("concrete", x - 1.25, y + 0.14, z, 0.2, 0.28, 2.7);
    box("concrete", x + 1.25, y + 0.14, z, 0.2, 0.28, 2.7);
    cylinder("soil", x, y + 0.12, z, 1.12, 0.14);
  }

  return Array.from(buckets, ([key, list]) => {
    const geometry = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    return { key, geometry };
  });
}
