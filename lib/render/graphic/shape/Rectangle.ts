import type { vec2, ReadonlyMat3 } from "../matrix/types"
import { vector2 } from "../matrix/vec2"


export interface Rectangle4 {
    topLeft: vec2,
    bottomRight: vec2
}

export namespace rect {

    export function create(): Rectangle4 {
        return {
            topLeft: vector2.create(),
            bottomRight: vector2.create()
        }
    }

    export function copy(out: Rectangle4, src: Rectangle4): Rectangle4 {
        return {
            topLeft: vector2.copy(out.topLeft, src.topLeft),
            bottomRight: vector2.copy(out.bottomRight, src.bottomRight)
        }
    }

    export function clone(rect: Rectangle4): Rectangle4 {
        const result = create()
        copy(result, rect)
        return result
    }

    export function equals(rect1: Rectangle4, rect2: Rectangle4) {
        return vector2.equals(rect1.topLeft, rect2.topLeft) &&
            vector2.equals(rect1.bottomRight, rect2.bottomRight)
    }

    export function inBound(rect: Rectangle4, position: vec2) {
        return position[0] >= rect.topLeft[0] &&
            position[0] <= rect.bottomRight[0] &&
            position[1] >= rect.topLeft[1] &&
            position[1] <= rect.bottomRight[1]
    }

    export function getWidth(rect: Rectangle4) {
        return rect.bottomRight[0] - rect.topLeft[0]
    }

    export function getHeight(rect: Rectangle4) {
        return rect.bottomRight[1] - rect.topLeft[1]
    }

    export function setWidth(rect: Rectangle4, width: number) {
        rect.bottomRight[0] = rect.topLeft[0] + width
    }

    export function setHeight(rect: Rectangle4, height: number) {
        rect.bottomRight[1] = rect.topLeft[1] + height
    }

    /**
   * 设置矩形的 TopLeft 坐标，并自动调整 BottomRight 坐标以保持宽度/高度不变
   * @param x x 坐标
   * @param y y 坐标
   */
    export function setTopLeft(rect: Rectangle4, x: number, y: number) {
        const width = getWidth(rect), height = getHeight(rect)
        vector2.set(rect.topLeft, x, y)
        vector2.set(rect.bottomRight, x + width, y + height)
    }

    /**
     * 设置矩形的 BottomRight 坐标，并自动调整 TopLeft 坐标以保持宽度/高度不变
     * @param x x 坐标
     * @param y y 坐标
     */
    export function setBottomRight(rect: Rectangle4, x: number, y: number) {
        const width = getWidth(rect), height = getHeight(rect)
        vector2.set(rect.bottomRight, x, y)
        vector2.set(rect.topLeft, x - width, y - height)
    }

    export function transformMat3(out: Rectangle4, rect: Rectangle4, mat3: ReadonlyMat3) {
        vector2.transformMat3(out.topLeft, rect.topLeft, mat3)
        vector2.transformMat3(out.bottomRight, rect.bottomRight, mat3)
        return out
    }

}
