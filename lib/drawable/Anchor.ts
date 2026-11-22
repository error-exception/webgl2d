
import { vector2 } from "../render/graphic/matrix/vec2"
import type { vec2 } from "../render/graphic/matrix/types"
import { almostEquals } from "../util/misc";

export namespace anchor {
  export const TopLeft = vector2.fromValues(0, 0)
  export const TopCenter = vector2.fromValues(0.5, 0)
  export const TopRight = vector2.fromValues(1, 0)
  export const CenterLeft = vector2.fromValues(0, 0.5)
  export const Center = vector2.fromValues(0.5, 0.5)
  export const CenterRight = vector2.fromValues(1, 0.5)
  export const BottomLeft = vector2.fromValues(0, 1)
  export const BottomCenter = vector2.fromValues(0.5, 1)
  export const BottomRight = vector2.fromValues(1, 1)

  export function isTop(anchor: vec2) {
    return almostEquals(anchor[1], 0)
  }

  export function isVerticalCenter(anchor: vec2) {
    return almostEquals(anchor[1], 0.5)
  }

  export function isBottom(anchor: vec2) {
    return almostEquals(anchor[1], 1)
  }

  export function isLeft(anchor: vec2) {
    return almostEquals(anchor[0], 0)
  }

  export function isHorizontalCenter(anchor: vec2) {
    return almostEquals(anchor[0], 0.5)
  }

  export function isRight(anchor: vec2) {
    return almostEquals(anchor[0], 1)
  }
}
