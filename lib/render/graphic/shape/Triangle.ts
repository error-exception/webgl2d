import type { vec2, mat3 } from "../matrix/types"
import { vector2 } from "../matrix/vec2"


export interface Triangle3 {
    angle1: vec2,
    angle2: vec2,
    angle3: vec2
}

export namespace triangle {

    export function create(): Triangle3 {
        return {
            angle1: vector2.create(),
            angle2: vector2.create(),
            angle3: vector2.create()
        }
    }

    export function clone(triangle: Triangle3): Triangle3 {
        return {
            angle1: vector2.clone(triangle.angle1),
            angle2: vector2.clone(triangle.angle2),
            angle3: vector2.clone(triangle.angle3)
        }
    }

    export function set(triangle: Triangle3, angle1: vec2, angle2: vec2, angle3: vec2): Triangle3 {
        vector2.copy(triangle.angle1, angle1)
        vector2.copy(triangle.angle2, angle2)
        vector2.copy(triangle.angle3, angle3)
        return triangle
    }

    export function copy(out: Triangle3, triangle: Triangle3): Triangle3 {
        vector2.copy(out.angle1, triangle.angle1)
        vector2.copy(out.angle2, triangle.angle2)
        vector2.copy(out.angle3, triangle.angle3)
        return out
    }

    export function equals(triangle: Triangle3, other: Triangle3): boolean {
        return vector2.equals(triangle.angle1, other.angle1) && vector2.equals(triangle.angle2, other.angle2) && vector2.equals(triangle.angle3, other.angle3)
    }

    export function transformSelfMat3(triangle: Triangle3, mat3: mat3): Triangle3 {
        vector2.transformMat3(triangle.angle1, triangle.angle1, mat3)
        vector2.transformMat3(triangle.angle2, triangle.angle2, mat3)
        vector2.transformMat3(triangle.angle3, triangle.angle3, mat3)
        return triangle
    }

    export function transformMat3(out: Triangle3, triangle: Triangle3, mat3: mat3): Triangle3 {
        vector2.transformMat3(out.angle1, triangle.angle1, mat3)
        vector2.transformMat3(out.angle2, triangle.angle2, mat3)
        vector2.transformMat3(out.angle3, triangle.angle3, mat3)
        return out
    }

}
