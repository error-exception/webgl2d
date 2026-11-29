
// import type {FloatHandle, FloatPool} from "../memory/FloatPool";
// import { clamp } from "./common";

// const COLOR4_STRIDE = 4

// /**
//  * `color4`（RGBA，归一化到 0–1）内核：在一给定 Arena 上按句柄运算。
//  *
//  * # 算法来源（兼容性契约）
//  * 从 `base/Color.ts` 的 `color` 命名空间逐个迁移，数值约定完全一致：
//  * - `fromHex(0xRRGGBB, alphaInt = 255)` → 分量 = byte / 255
//  * - `fromRGB(r, g, b)` 接收 **0–255 的整数**，alpha 固定 1
//  * - `lumTo` 是"整体加减亮度"并逐分量 clamp 到 [0, 1]，`alpha = true` 时连 alpha 一起加
//  * - `color(r,g,b,alpha = 1)` 的默认 alpha 是 1
//  *
//  * # 与旧 API 的差异
//  * - 旧 `color.White / Black / Transparent` 是**共享的可变数组**，任何一处就地修改会污染全局。
//  *   这里改成工厂：`Color4.white()` / `black()` / `transparent()`，每次分配独立槽位。
//  * - 旧 `alphe()` 是 `alpha()` 的拼写笔误；这里以 `alpha` 为主，并保留 `alphe` 别名。
//  */
// export function createColor4Ops(pool: FloatPool) {
//     if (pool.stride !== COLOR4_STRIDE) {
//         throw new RangeError(
//             `createColor4Ops: pool stride must be ${COLOR4_STRIDE}, got ${pool.stride}`,
//         )
//     }

//     const f32 = pool.f32

//     // ---------------------------------------------------------------- 分配

//     const alloc = (): FloatHandle => pool.allocRun(1)

//     const allocRun = (count: number): FloatHandle => pool.allocRun(count)

//     /** 分配并写入 rgba。对应旧 `color.color(r, g, b, alpha = 1)`。 */
//     const of = (r: number, g: number, b: number, a: number = 1): FloatHandle => {
//         const handle = pool.allocRun(1)
//         const i = handle * COLOR4_STRIDE
//         f32[i] = r
//         f32[i + 1] = g
//         f32[i + 2] = b
//         f32[i + 3] = a
//         return handle
//     }

//     /** 全透明黑（0,0,0,0）。对应旧 `vector2.create()` 那样的零值构造。 */
//     const create = (): FloatHandle => of(0, 0, 0, 0)

//     /** 对应旧 `color.clone()`。 */
//     const dup = (c: FloatHandle): FloatHandle => {
//         const i = c * COLOR4_STRIDE
//         return of(f32[i], f32[i + 1], f32[i + 2], f32[i + 3])
//     }

//     /** 白色 (1,1,1,1)。对应旧常量 `color.White`。 */
//     const white = (): FloatHandle => of(1, 1, 1, 1)

//     /** 黑色 (0,0,0,1)。对应旧常量 `color.Black`。 */
//     const black = (): FloatHandle => of(0, 0, 0, 1)

//     /** 透明 (0,0,0,0)。对应旧常量 `color.Transparent`。 */
//     const transparent = (): FloatHandle => of(0, 0, 0, 0)

//     // ---------------------------------------------------------------- 访问

//     const r = (c: FloatHandle): number => f32[c * COLOR4_STRIDE]

//     const g = (c: FloatHandle): number => f32[c * COLOR4_STRIDE + 1]

//     const b = (c: FloatHandle): number => f32[c * COLOR4_STRIDE + 2]

//     const alpha = (c: FloatHandle): number => f32[c * COLOR4_STRIDE + 3]

//     /** 对应旧 `color.alphe()`（原拼写笔误），保留别名。 */
//     const alphe = alpha

//     /** 对应旧 `color.red/green/blue` 的取值形式（逐个访问用上面的 r/g/b）。 */
//     const red = r
//     const green = g
//     const blue = b

//     /** 对应旧 `color.set()`。 */
//     const set = (out: FloatHandle, rv: number, gv: number, bv: number, av: number): void => {
//         const i = out * COLOR4_STRIDE
//         f32[i] = rv
//         f32[i + 1] = gv
//         f32[i + 2] = bv
//         f32[i + 3] = av
//     }

//     /** 对应旧 `color.copy()`（允许 out === c）。 */
//     const copy = (out: FloatHandle, c: FloatHandle): void => {
//         const i = out * COLOR4_STRIDE
//         const j = c * COLOR4_STRIDE
//         f32[i] = f32[j]
//         f32[i + 1] = f32[j + 1]
//         f32[i + 2] = f32[j + 2]
//         f32[i + 3] = f32[j + 3]
//     }

//     /** 从另一块同构 Arena 复制。 */
//     const copyFrom = (out: FloatHandle, src: Float32Array, srcHandle: FloatHandle): void => {
//         const i = out * COLOR4_STRIDE
//         const j = srcHandle * COLOR4_STRIDE
//         f32[i] = src[j]
//         f32[i + 1] = src[j + 1]
//         f32[i + 2] = src[j + 2]
//         f32[i + 3] = src[j + 3]
//     }

//     const toArrayInto = (
//         c: FloatHandle,
//         out: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         const i = c * COLOR4_STRIDE
//         out[offset] = f32[i]
//         out[offset + 1] = f32[i + 1]
//         out[offset + 2] = f32[i + 2]
//         out[offset + 3] = f32[i + 3]
//     }

//     const toArray = (c: FloatHandle): [number, number, number, number] => {
//         const i = c * COLOR4_STRIDE
//         return [f32[i], f32[i + 1], f32[i + 2], f32[i + 3]]
//     }

//     const fromArray = (
//         out: FloatHandle,
//         src: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         const i = out * COLOR4_STRIDE
//         f32[i] = src[offset]
//         f32[i + 1] = src[offset + 1]
//         f32[i + 2] = src[offset + 2]
//         f32[i + 3] = src[offset + 3]
//     }

//     // ---------------------------------------------------------------- 构造

//     /** 对应旧 `color.fromHex(hex, alphaInt = 255)`。 */
//     const setFromHex = (out: FloatHandle, hex: number, alphaInt: number = 255): void => {
//         const rv = (hex >> 16) & 0xff
//         const gv = (hex >> 8) & 0xff
//         const bv = hex & 0xff
//         set(out, rv / 255, gv / 255, bv / 255, alphaInt / 255)
//     }

//     /** 分配并写入 hex 颜色。 */
//     const fromHex = (hex: number, alphaInt: number = 255): FloatHandle => {
//         const out = pool.allocRun(1)
//         setFromHex(out, hex, alphaInt)
//         return out
//     }

//     /** 对应旧 `color.fromRGB(r, g, b)`：入参是 **0–255 的整数**，alpha 固定 1。 */
//     const setFromRGB = (out: FloatHandle, rv: number, gv: number, bv: number): void => {
//         set(out, rv / 255, gv / 255, bv / 255, 1)
//     }

//     /** 分配并写入 0–255 RGB。 */
//     const fromRGB = (rv: number, gv: number, bv: number): FloatHandle => {
//         const out = pool.allocRun(1)
//         setFromRGB(out, rv, gv, bv)
//         return out
//     }

//     // ---------------------------------------------------------------- 亮度

//     /** 对应旧 `color.lumTo(color, value, alpha = false, out)`。 */
//     const setLum = (
//         out: FloatHandle,
//         c: FloatHandle,
//         value: number,
//         withAlpha: boolean = false,
//     ): void => {
//         const i = c * COLOR4_STRIDE
//         const rv = clamp(f32[i] + value, 0, 1)
//         const gv = clamp(f32[i + 1] + value, 0, 1)
//         const bv = clamp(f32[i + 2] + value, 0, 1)
//         if (withAlpha) {
//             const av = clamp(f32[i + 3] + value, 0, 1)
//             set(out, rv, gv, bv, av)
//         } else {
//             set(out, rv, gv, bv, f32[i + 3])
//         }
//     }

//     /** 对应旧 `color.lum(color, value, alpha = false)`：分配一个新颜色返回。 */
//     const lum = (c: FloatHandle, value: number, withAlpha: boolean = false): FloatHandle => {
//         const out = pool.allocRun(1)
//         setLum(out, c, value, withAlpha)
//         return out
//     }

//     return {
//         pool,
//         stride: COLOR4_STRIDE,

//         // 分配
//         alloc,
//         allocRun,
//         of,
//         create,
//         dup,
//         white,
//         black,
//         transparent,

//         // 访问
//         r,
//         g,
//         b,
//         alpha,
//         alphe,
//         red,
//         green,
//         blue,
//         set,
//         copy,
//         copyFrom,
//         toArray,
//         toArrayInto,
//         fromArray,

//         // 构造
//         setFromHex,
//         fromHex,
//         setFromRGB,
//         fromRGB,

//         // 亮度
//         setLum,
//         lum,
//     }
// }

// /** `color4` Arena 上的全部运算。 */
// export type Color4Ops = ReturnType<typeof createColor4Ops>
