interface IndexedCollection extends Iterable<number> {
  readonly length: number;
  [index: number]: number;
}

// prettier-ignore
export type mat3 =
  | [number, number, number,
  number, number, number,
  number, number, number]
  | IndexedCollection;


export type vec2 = [number, number] | IndexedCollection;

// prettier-ignore
export type ReadonlyMat3 =
  | readonly [
  number, number, number,
  number, number, number,
  number, number, number
]
  | IndexedCollection;



export type ReadonlyVec2 = readonly [number, number] | IndexedCollection;
