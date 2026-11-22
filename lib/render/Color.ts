/**
 * 本地 clamp：原实现从 `@/shared/utils.ts` 引入，让 base 层反向依赖应用层
 * （应用层又 import framework，形成环）。base/ 不应知道应用层的存在。
 */
function clamp(value: number, min: number, max: number) {
    return value < min ? min : value > max ? max : value
}

export type Color4 = [number, number, number, number]

export namespace color {

    export const White = fromHex(0xffffff)

    export const Black = fromHex(0x0)

    export const Transparent = fromHex(0, 0)

    export function clone(color: Color4): Color4 {
        return [...color]
    }

    export function copy(out: Color4, color: Color4) {
        out[0] = color[0]
        out[1] = color[1]
        out[2] = color[2]
        out[3] = color[3]
    }

    export function color(red: number, green: number, blue: number, alpha: number = 1): Color4 {
        return [ red, green, blue, alpha ]
    }

    export function red(color: Color4): number {
        return color[0]
    }

    export function green(color: Color4): number {
        return color[1]
    }
    export function blue(color: Color4): number {
        return color[2]
    }
    export function alpha(color: Color4): number {
        return color[3]
    }

    export function fromHex(hex: number, alphaInt: number = 255): Color4 {
        const red = (hex >> 16) & 0xff
        const green = (hex >> 8) & 0xff
        const blue = (hex) & 0xff
        return [red / 255, green / 255, blue / 255, alphaInt / 255]
    }

    export function fromRGB(red: number, green: number, blue: number): Color4 {
        return [red / 255, green / 255, blue / 255, 1]
    }

    export function lum(color: Color4, value: number, alpha: boolean = false) {
        const out = clone(color)
        lumTo(color, value, alpha, out)
        return out
    }

    export function set(color: Color4, red: number, green: number, blue: number, alpha: number) {
        color[0] = red
        color[1] = green
        color[2] = blue
        color[3] = alpha
    }

    export function lumTo(color: Color4, value: number, alpha: boolean = false, out: Color4) {
        const r = clamp(red(color) + value, 0, 1)
        const g = clamp(green(color) + value, 0, 1)
        const b = clamp(blue(color) + value, 0, 1)
        if (alpha) {
            const a = clamp(color[3] + value, 0, 1)
            set(out, r, g, b, a)
        } else {
            set(out, r, g, b, color[3])
        }
    }
}
