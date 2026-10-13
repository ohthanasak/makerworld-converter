// Measures where the parts of a project really are, so warnings about size can be about
// the parts instead of about the printer the project happened to be made on.

export type Vec3 = [number, number, number];

export interface ItemBounds {
  /** The object a build item places on the bed. */
  objectId: number;
  /** Where the item's own origin sits; this is what decides which plate it is on. */
  origin: Vec3;
  min: Vec3;
  max: Vec3;
}

/** A 3MF transform: nine rotation/scale numbers, row by row, then the translation. */
type Matrix = number[];
const IDENTITY: Matrix = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

function parseMatrix(text: string | undefined): Matrix {
  if (!text) return IDENTITY;
  const m = text.trim().split(/\s+/).map(Number);
  return m.length === 12 && m.every(Number.isFinite) ? m : IDENTITY;
}

// 3MF uses row vectors: a point is multiplied from the left.
const apply = (m: Matrix, x: number, y: number, z: number): Vec3 => [
  x * m[0]! + y * m[3]! + z * m[6]! + m[9]!,
  x * m[1]! + y * m[4]! + z * m[7]! + m[10]!,
  x * m[2]! + y * m[5]! + z * m[8]! + m[11]!,
];

const attribute = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];

const OBJECT = /<object\b([^>]*)>([\s\S]*?)<\/object>/g;
const COMPONENT = /<component\b[^>]*>/g;
const VERTEX = /<vertex\b[^>]*?\bx="([^"]+)"[^>]*?\by="([^"]+)"[^>]*?\bz="([^"]+)"/g;

interface Part {
  /** Model file holding the mesh; undefined for the file the object itself is in. */
  path: string | undefined;
  objectId: number;
  transform: Matrix;
}

interface ModelObject {
  vertices: Float64Array;
  parts: Part[];
}

function parseObjects(xml: string): Map<number, ModelObject> {
  const objects = new Map<number, ModelObject>();
  for (const [, attributes, body] of xml.matchAll(OBJECT)) {
    const id = Number(attribute(attributes!, 'id'));
    const coordinates: number[] = [];
    for (const vertex of body!.matchAll(VERTEX)) coordinates.push(Number(vertex[1]), Number(vertex[2]), Number(vertex[3]));
    const parts = [...body!.matchAll(COMPONENT)].map(([tag]) => ({
      path: attribute(tag, 'p:path')?.replace(/^\//, ''),
      objectId: Number(attribute(tag, 'objectid')),
      transform: parseMatrix(attribute(tag, 'transform')),
    }));
    objects.set(id, { vertices: Float64Array.from(coordinates), parts });
  }
  return objects;
}

/**
 * Bounding box of every build item, in bed coordinates. Returns null when the package
 * holds its meshes in a way this does not read, so callers can fall back to guessing.
 */
export function measureBuildItems(rootXml: string, readModel: (path: string) => string | undefined): ItemBounds[] | null {
  const buildStart = rootXml.indexOf('<build');
  if (buildStart < 0) return null;
  const rootObjects = parseObjects(rootXml.slice(0, buildStart));
  const files = new Map<string, Map<number, ModelObject>>();
  const objectsIn = (path: string | undefined) => {
    if (path === undefined) return rootObjects;
    let objects = files.get(path);
    if (!objects) {
      const xml = readModel(path);
      objects = xml === undefined ? new Map() : parseObjects(xml);
      files.set(path, objects);
    }
    return objects;
  };

  const items: ItemBounds[] = [];
  for (const [tag] of rootXml.slice(buildStart).matchAll(/<item\b[^>]*>/g)) {
    const objectId = Number(attribute(tag, 'objectid'));
    const placement = parseMatrix(attribute(tag, 'transform'));
    const object = rootObjects.get(objectId);
    if (!object) return null;

    const min: Vec3 = [Infinity, Infinity, Infinity];
    const max: Vec3 = [-Infinity, -Infinity, -Infinity];
    const include = (vertices: Float64Array, transform: Matrix) => {
      for (let i = 0; i < vertices.length; i += 3) {
        const local = apply(transform, vertices[i]!, vertices[i + 1]!, vertices[i + 2]!);
        const point = apply(placement, local[0], local[1], local[2]);
        for (let axis = 0; axis < 3; axis++) {
          if (point[axis]! < min[axis]!) min[axis] = point[axis]!;
          if (point[axis]! > max[axis]!) max[axis] = point[axis]!;
        }
      }
    };
    include(object.vertices, IDENTITY);
    for (const part of object.parts) {
      const mesh = objectsIn(part.path).get(part.objectId);
      if (mesh) include(mesh.vertices, part.transform);
    }
    // An item without a single vertex was not measured, whatever the reason.
    if (min[0] === Infinity) return null;
    items.push({ objectId, origin: [placement[9]!, placement[10]!, placement[11]!], min, max });
  }
  return items.length > 0 ? items : null;
}
