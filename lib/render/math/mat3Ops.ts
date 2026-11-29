// import {EPSILON} from "./common";
// import type {FloatHandle, FloatPool} from "../memory/FloatPool";
// import type { mat3 } from "../graphic/matrix/types";

// const MAT3_STRIDE = 9

// /**
//  * `mat3` 代数内核：在一给定 Arena 上按句柄运算。
//  *
//  * # 算法来源（兼容性契约）
//  * 全部算法从 `graphic/matrix/mat3.ts`（gl-matrix 的 `mat3` 移植）逐个迁移，
//  * 列主序布局 `[m00,m01,m02, m10,m11,m12, m20,m21,m22]`、运算顺序、展开方式、
//  * `EPSILON` 相对容差都保持原样。**没有**改成行主序，也没有重排参数。
//  *
//  * 另外收录了两个历史上放错位置、但数学上属于 mat3 的函数：
//  * - `invert` —— 原文件 `graphic/matrix/vec2.ts:234` 里重复定义了一份（`vector2.invert`），
//  *   真正的实现在 `mat3.ts`。这里只保留 mat3 这一份，vec 侧不再重复。
//  * - `transformVec2` —— 原 `vector2.transformMat3`。搬到这里是为了让依赖图保持单向：
//  *   `Shape → Mat3 → Vec2 → Pool`（若留在 vec 侧，`Vec2` 要读 mat3 的 Arena，
//  *   两个模块就会互相 import 形成环）。
//  *
//  * # 与旧 API 的差异
//  * - `out` 参数从数组变成句柄。
//  * - `create()` → `identityOf()`、`clone()` → `dup()`、`fromValues()` → `of()`。
//  * - `translate` / `scale` / `fromTranslation` / `fromScaling` 的向量参数是
//  *   **`vec2Pool` 里的句柄**（构造时注入）；需要传标量时用对应的 `*V` 变体，
//  *   这样跨 tier（stack vec2 + heap mat3）也能用。
//  */
// export function createMat3Ops(pool: FloatPool, vec2Pool: FloatPool) {
//     if (pool.stride !== MAT3_STRIDE) {
//         throw new RangeError(
//             `createMat3Ops: pool stride must be ${MAT3_STRIDE}, got ${pool.stride}`,
//         )
//     }
//     if (vec2Pool.stride !== 2) {
//         throw new RangeError(
//             `createMat3Ops: vec2 pool stride must be 2, got ${vec2Pool.stride}`,
//         )
//     }

//     const f32 = pool.f32
//     const v2 = vec2Pool.f32

//     // ---------------------------------------------------------------- 分配

//     const alloc = (): FloatHandle => pool.allocRun(1)

//     const allocRun = (count: number): FloatHandle => pool.allocRun(count)

//     /** 单位阵，对应旧 `matrix3.create()`。 */
//     const identity = (out: FloatHandle): void => {
//         const i = out * MAT3_STRIDE
//         f32[i] = 1
//         f32[i + 1] = 0
//         f32[i + 2] = 0
//         f32[i + 3] = 0
//         f32[i + 4] = 1
//         f32[i + 5] = 0
//         f32[i + 6] = 0
//         f32[i + 7] = 0
//         f32[i + 8] = 1
//     }

//     /** 分配并把单位阵写进去。 */
//     const identityOf = (): FloatHandle => {
//         const out = pool.allocRun(1)
//         identity(out)
//         return out
//     }

//     /** 对应旧 `matrix3.create()`。 */
//     const create = (): FloatHandle => identityOf()

//     /** 按列主序写 9 个分量。对应旧 `matrix3.fromValues()`。 */
//     const of = (
//         m00: number, m01: number, m02: number,
//         m10: number, m11: number, m12: number,
//         m20: number, m21: number, m22: number,
//     ): FloatHandle => {
//         const out = pool.allocRun(1)
//         const i = out * MAT3_STRIDE
//         f32[i] = m00
//         f32[i + 1] = m01
//         f32[i + 2] = m02
//         f32[i + 3] = m10
//         f32[i + 4] = m11
//         f32[i + 5] = m12
//         f32[i + 6] = m20
//         f32[i + 7] = m21
//         f32[i + 8] = m22
//         return out
//     }

//     const fromMat3 = (m: mat3) => of(
//         m[0], m[1], m[2],
//         m[3], m[4], m[5],
//         m[6], m[7], m[8]
//     )

//     /** 复制出一个新句柄。对应旧 `matrix3.clone()`。 */
//     const dup = (a: FloatHandle): FloatHandle => {
//         const out = pool.allocRun(1)
//         copy(out, a)
//         return out
//     }

//     // ---------------------------------------------------------------- 访问

//     /** `out = a`（允许 out === a）。 */
//     const copy = (out: FloatHandle, a: FloatHandle): void => {
//         const i = out * MAT3_STRIDE
//         const j = a * MAT3_STRIDE
//         for (let k = 0; k < MAT3_STRIDE; k++) {
//             f32[i + k] = f32[j + k]
//         }
//     }

//     /** 从另一块同构 Arena（例如另一个 tier）复制。 */
//     const copyFrom = (out: FloatHandle, src: Float32Array, srcHandle: FloatHandle): void => {
//         const i = out * MAT3_STRIDE
//         const j = srcHandle * MAT3_STRIDE
//         for (let k = 0; k < MAT3_STRIDE; k++) {
//             f32[i + k] = src[j + k]
//         }
//     }

//     /** 对应旧 `matrix3.set()`。 */
//     const set = (
//         out: FloatHandle,
//         m00: number, m01: number, m02: number,
//         m10: number, m11: number, m12: number,
//         m20: number, m21: number, m22: number,
//     ): void => {
//         const i = out * MAT3_STRIDE
//         f32[i] = m00
//         f32[i + 1] = m01
//         f32[i + 2] = m02
//         f32[i + 3] = m10
//         f32[i + 4] = m11
//         f32[i + 5] = m12
//         f32[i + 6] = m20
//         f32[i + 7] = m21
//         f32[i + 8] = m22
//     }

//     const toArrayInto = (
//         handle: FloatHandle,
//         out: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         const i = handle * MAT3_STRIDE
//         for (let k = 0; k < MAT3_STRIDE; k++) {
//             out[offset + k] = f32[i + k]
//         }
//     }

//     const toArray = (handle: FloatHandle): number[] => {
//         const i = handle * MAT3_STRIDE
//         const out = new Array<number>(MAT3_STRIDE)
//         for (let k = 0; k < MAT3_STRIDE; k++) {
//             out[k] = f32[i + k]
//         }
//         return out
//     }

//     const fromArray = (
//         out: FloatHandle,
//         src: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         const i = out * MAT3_STRIDE
//         for (let k = 0; k < MAT3_STRIDE; k++) {
//             f32[i + k] = src[offset + k]
//         }
//     }

//     // ---------------------------------------------------------------- 代数

//     /**
//      * 求逆。对应旧 `matrix3.invert()`。
//      * 奇异矩阵返回 `null`（与原签名一致），此时 `out` 不被写入。
//      */
//     const invert = (out: FloatHandle, a: FloatHandle): FloatHandle | null => {
//         const j = a * MAT3_STRIDE
//         const a00 = f32[j], a01 = f32[j + 1], a02 = f32[j + 2]
//         const a10 = f32[j + 3], a11 = f32[j + 4], a12 = f32[j + 5]
//         const a20 = f32[j + 6], a21 = f32[j + 7], a22 = f32[j + 8]

//         const b01 = a22 * a11 - a12 * a21
//         const b11 = -a22 * a10 + a12 * a20
//         const b21 = a21 * a10 - a11 * a20

//         let det = a00 * b01 + a01 * b11 + a02 * b21
//         if (!det) {
//             return null
//         }
//         det = 1.0 / det

//         const i = out * MAT3_STRIDE
//         f32[i] = b01 * det
//         f32[i + 1] = (-a22 * a01 + a02 * a21) * det
//         f32[i + 2] = (a12 * a01 - a02 * a11) * det
//         f32[i + 3] = b11 * det
//         f32[i + 4] = (a22 * a00 - a02 * a20) * det
//         f32[i + 5] = (-a12 * a00 + a02 * a10) * det
//         f32[i + 6] = b21 * det
//         f32[i + 7] = (-a21 * a00 + a01 * a20) * det
//         f32[i + 8] = (a11 * a00 - a01 * a10) * det
//         return out
//     }

//     /** `out = a * b`（按 gl-matrix 的列主序约定，逐项原样迁移）。 */
//     const multiply = (out: FloatHandle, a: FloatHandle, b: FloatHandle): void => {
//         const ia = a * MAT3_STRIDE
//         const a00 = f32[ia], a01 = f32[ia + 1], a02 = f32[ia + 2]
//         const a10 = f32[ia + 3], a11 = f32[ia + 4], a12 = f32[ia + 5]
//         const a20 = f32[ia + 6], a21 = f32[ia + 7], a22 = f32[ia + 8]

//         const ib = b * MAT3_STRIDE
//         const b00 = f32[ib], b01 = f32[ib + 1], b02 = f32[ib + 2]
//         const b10 = f32[ib + 3], b11 = f32[ib + 4], b12 = f32[ib + 5]
//         const b20 = f32[ib + 6], b21 = f32[ib + 7], b22 = f32[ib + 8]

//         const i = out * MAT3_STRIDE
//         f32[i] = b00 * a00 + b01 * a10 + b02 * a20
//         f32[i + 1] = b00 * a01 + b01 * a11 + b02 * a21
//         f32[i + 2] = b00 * a02 + b01 * a12 + b02 * a22

//         f32[i + 3] = b10 * a00 + b11 * a10 + b12 * a20
//         f32[i + 4] = b10 * a01 + b11 * a11 + b12 * a21
//         f32[i + 5] = b10 * a02 + b11 * a12 + b12 * a22

//         f32[i + 6] = b20 * a00 + b21 * a10 + b22 * a20
//         f32[i + 7] = b20 * a01 + b21 * a11 + b22 * a21
//         f32[i + 8] = b20 * a02 + b21 * a12 + b22 * a22
//     }

//     /**
//      * 平移（后乘）：`out = a · T(v)`。
//      * `v` 是 `vec2Pool` 里的句柄。
//      */
//     const translate = (out: FloatHandle, a: FloatHandle, v: FloatHandle): void => {
//         const iv = v * 2
//         translateV(out, a, v2[iv], v2[iv + 1])
//     }

//     /** 平移的标量版本（跨 tier 用这个）。 */
//     const translateV = (
//         out: FloatHandle,
//         a: FloatHandle,
//         x: number,
//         y: number,
//     ): void => {
//         const ia = a * MAT3_STRIDE
//         const a00 = f32[ia], a01 = f32[ia + 1], a02 = f32[ia + 2]
//         const a10 = f32[ia + 3], a11 = f32[ia + 4], a12 = f32[ia + 5]
//         const a20 = f32[ia + 6], a21 = f32[ia + 7], a22 = f32[ia + 8]

//         const i = out * MAT3_STRIDE
//         f32[i] = a00
//         f32[i + 1] = a01
//         f32[i + 2] = a02

//         f32[i + 3] = a10
//         f32[i + 4] = a11
//         f32[i + 5] = a12

//         f32[i + 6] = x * a00 + y * a10 + a20
//         f32[i + 7] = x * a01 + y * a11 + a21
//         f32[i + 8] = x * a02 + y * a12 + a22
//     }

//     /** 旋转。对应旧 `matrix3.rotate()`。 */
//     const rotate = (out: FloatHandle, a: FloatHandle, rad: number): void => {
//         const ia = a * MAT3_STRIDE
//         const a00 = f32[ia], a01 = f32[ia + 1], a02 = f32[ia + 2]
//         const a10 = f32[ia + 3], a11 = f32[ia + 4], a12 = f32[ia + 5]
//         const a20 = f32[ia + 6], a21 = f32[ia + 7], a22 = f32[ia + 8]
//         const s = Math.sin(rad)
//         const c = Math.cos(rad)

//         const i = out * MAT3_STRIDE
//         f32[i] = c * a00 + s * a10
//         f32[i + 1] = c * a01 + s * a11
//         f32[i + 2] = c * a02 + s * a12

//         f32[i + 3] = c * a10 - s * a00
//         f32[i + 4] = c * a11 - s * a01
//         f32[i + 5] = c * a12 - s * a02

//         f32[i + 6] = a20
//         f32[i + 7] = a21
//         f32[i + 8] = a22
//     }

//     /** 缩放。`v` 是 `vec2Pool` 里的句柄。 */
//     const scale = (out: FloatHandle, a: FloatHandle, v: FloatHandle): void => {
//         const iv = v * 2
//         scaleV(out, a, v2[iv], v2[iv + 1])
//     }

//     /** 缩放的标量版本。 */
//     const scaleV = (
//         out: FloatHandle,
//         a: FloatHandle,
//         x: number,
//         y: number,
//     ): void => {
//         const ia = a * MAT3_STRIDE
//         const i = out * MAT3_STRIDE
//         f32[i] = x * f32[ia]
//         f32[i + 1] = x * f32[ia + 1]
//         f32[i + 2] = x * f32[ia + 2]

//         f32[i + 3] = y * f32[ia + 3]
//         f32[i + 4] = y * f32[ia + 4]
//         f32[i + 5] = y * f32[ia + 5]

//         f32[i + 6] = f32[ia + 6]
//         f32[i + 7] = f32[ia + 7]
//         f32[i + 8] = f32[ia + 8]
//     }

//     /** 由平移量构造。对应旧 `matrix3.fromTranslation()`。 */
//     const fromTranslation = (out: FloatHandle, v: FloatHandle): void => {
//         const iv = v * 2
//         fromTranslationV(out, v2[iv], v2[iv + 1])
//     }

//     /** 由平移量构造（标量版本）。 */
//     const fromTranslationV = (out: FloatHandle, x: number, y: number): void => {
//         const i = out * MAT3_STRIDE
//         f32[i] = 1
//         f32[i + 1] = 0
//         f32[i + 2] = 0
//         f32[i + 3] = 0
//         f32[i + 4] = 1
//         f32[i + 5] = 0
//         f32[i + 6] = x
//         f32[i + 7] = y
//         f32[i + 8] = 1
//     }

//     /** 由弧度构造。对应旧 `matrix3.fromRotation()`。 */
//     const fromRotation = (out: FloatHandle, rad: number): void => {
//         const s = Math.sin(rad)
//         const c = Math.cos(rad)
//         const i = out * MAT3_STRIDE
//         f32[i] = c
//         f32[i + 1] = s
//         f32[i + 2] = 0
//         f32[i + 3] = -s
//         f32[i + 4] = c
//         f32[i + 5] = 0
//         f32[i + 6] = 0
//         f32[i + 7] = 0
//         f32[i + 8] = 1
//     }

//     /** 由缩放量构造。对应旧 `matrix3.fromScaling()`。 */
//     const fromScaling = (out: FloatHandle, v: FloatHandle): void => {
//         const iv = v * 2
//         fromScalingV(out, v2[iv], v2[iv + 1])
//     }

//     /** 由缩放量构造（标量版本）。 */
//     const fromScalingV = (out: FloatHandle, x: number, y: number): void => {
//         const i = out * MAT3_STRIDE
//         f32[i] = x
//         f32[i + 1] = 0
//         f32[i + 2] = 0
//         f32[i + 3] = 0
//         f32[i + 4] = y
//         f32[i + 5] = 0
//         f32[i + 6] = 0
//         f32[i + 7] = 0
//         f32[i + 8] = 1
//     }

//     /** 2D 投影矩阵。对应旧 `matrix3.projection()`（逐项原样迁移）。 */
//     const projection = (out: FloatHandle, width: number, height: number): void => {
//         const i = out * MAT3_STRIDE
//         f32[i] = 2 / width
//         f32[i + 1] = 0
//         f32[i + 2] = 0
//         f32[i + 3] = 0
//         f32[i + 4] = -2 / height
//         f32[i + 5] = 0
//         f32[i + 6] = -1
//         f32[i + 7] = 1
//         f32[i + 8] = 1
//     }

//     /** Frobenius 范数。对应旧 `matrix3.frob()`。 */
//     const frob = (a: FloatHandle): number => {
//         const i = a * MAT3_STRIDE
//         let sum = 0
//         for (let k = 0; k < MAT3_STRIDE; k++) {
//             const v = f32[i + k]
//             sum += v * v
//         }
//         return Math.sqrt(sum)
//     }

//     // ---------------------------------------------------------------- 比较

//     /** 逐位相等。对应旧 `matrix3.exactEquals()`。 */
//     const exactEquals = (a: FloatHandle, b: FloatHandle): boolean => {
//         const ia = a * MAT3_STRIDE
//         const ib = b * MAT3_STRIDE
//         for (let k = 0; k < MAT3_STRIDE; k++) {
//             if (f32[ia + k] !== f32[ib + k]) return false
//         }
//         return true
//     }

//     /** 相对容差近似相等（`common.EPSILON`）。对应旧 `matrix3.equals()`。 */
//     const equals = (a: FloatHandle, b: FloatHandle): boolean => {
//         const ia = a * MAT3_STRIDE
//         const ib = b * MAT3_STRIDE
//         for (let k = 0; k < MAT3_STRIDE; k++) {
//             const av = f32[ia + k]
//             const bv = f32[ib + k]
//             if (Math.abs(av - bv) > EPSILON * Math.max(1.0, Math.abs(av), Math.abs(bv))) {
//                 return false
//             }
//         }
//         return true
//     }

//     // ---------------------------------------------------------------- 作用于 vec2

//     /**
//      * 用 mat3 变换 vec2（第三分量隐含为 1）。
//      *
//      * 从 `graphic/matrix/vec2.ts` 的 `vector2.transformMat3()` 迁移：
//      * `x' = m0*x + m3*y + m6`，`y' = m1*x + m4*y + m7`。
//      *
//      * `out` / `v` 是 `vec2Pool` 里的句柄（允许 out === v）。
//      */
//     const transformVec2 = (out: FloatHandle, v: FloatHandle, m: FloatHandle): void => {
//         const iv = v * 2
//         const x = v2[iv]
//         const y = v2[iv + 1]
//         const im = m * MAT3_STRIDE
//         const nx = f32[im] * x + f32[im + 3] * y + f32[im + 6]
//         const ny = f32[im + 1] * x + f32[im + 4] * y + f32[im + 7]
//         const io = out * 2
//         v2[io] = nx
//         v2[io + 1] = ny
//     }

//     /** 原地变换 `v`（`v = m · v`）。 */
//     const transformVec2Self = (v: FloatHandle, m: FloatHandle): void => {
//         transformVec2(v, v, m)
//     }

//     return {
//         pool,
//         vec2Pool,
//         stride: MAT3_STRIDE,

//         // 分配
//         alloc,
//         allocRun,
//         identity,
//         identityOf,
//         create,
//         of,
//         fromMat3,
//         dup,

//         // 访问
//         copy,
//         copyFrom,
//         set,
//         toArray,
//         toArrayInto,
//         fromArray,

//         // 代数
//         invert,
//         multiply,
//         translate,
//         translateV,
//         rotate,
//         scale,
//         scaleV,
//         fromTranslation,
//         fromTranslationV,
//         fromRotation,
//         fromScaling,
//         fromScalingV,
//         projection,
//         frob,

//         // 比较
//         exactEquals,
//         equals,

//         // vec2
//         transformVec2,
//         transformVec2Self,
//     }
// }

// /** `mat3` Arena 上的全部运算。 */
// export type Mat3Ops = ReturnType<typeof createMat3Ops>
