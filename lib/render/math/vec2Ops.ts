// import {EPSILON} from "./common";
// import type {FloatHandle, FloatPool} from "../memory/FloatPool";
// import type { vec2 } from "../graphic/matrix/types";

// /** vec2 的 float 步长常量。 */
// const VEC2_STRIDE = 2

// /**
//  * `vec2` 代数内核：在一给定 Arena 上按句柄运算。
//  *
//  * # 算法来源（兼容性契约）
//  * 全部算法从 `graphic/matrix/vec2.ts`（gl-matrix 的 `vec2` + 该文件里的扩展函数）
//  * **逐个迁移**而来，运算顺序、展开方式、比较容差都与原实现保持一致：
//  * - 比较用 `common.EPSILON = 1e-6` 的相对容差（与原 `glMatrix.EPSILON` 相同）
//  * - `angle()` 的 `mag && …` 短路、`Math.acos(±1)` 夹取等细节原样保留
//  * - 唯一刻意偏离的一处：`rotate()`。原实现第 299 行写成
//  *   `p1 = a[0] - origin[1]`（应为 `a[1] - origin[1]`），这是转写 gl-matrix 时的笔误，
//  *   会让任意旋转结果错误（(1,0) 绕原点转 90° 得到 (-1,1) 而不是 (0,1)）。
//  *   此处按 gl-matrix 上游算法修正，并保留同样的运算结构。
//  *
//  * # 与旧 API 的差异
//  * - `out` 参数从"输出数组"变成"输出句柄"，写的是 `f32[out * 2]`。
//  * - `create()` / `clone()` / `fromValues()` 分别对应 `create()` / `dup()` / `of()`，
//  *   都需要从池里分配，句柄的生命周期由调用方管。
//  * - `transformMat3()` **搬到了 `Mat3.transformVec2()`**：矩阵数据在另一个 Arena 里，
//  *   放在 vec 侧会让 `Vec2 ↔ Mat3` 互相 import 形成环。依赖图因此是单向的：
//  *   `Shape → Mat3 → Vec2 → Pool`。
//  *
//  * # 使用约定
//  * 所有 `handle` 必须由**同一个** Arena 分配；越界读写不会抛错（TypedArray 会静默丢弃写入、
//  * 读出 undefined → NaN），需要断言时用 `pool.assertOwns()`。
//  */
// export function createVec2Ops(pool: FloatPool) {
//     if (pool.stride !== VEC2_STRIDE) {
//         throw new RangeError(
//             `createVec2Ops: pool stride must be ${VEC2_STRIDE}, got ${pool.stride}`,
//         )
//     }

//     /** 捕获底层数组，避免每次运算都走属性查找。 */
//     const f32 = pool.f32

//     // ---------------------------------------------------------------- 分配

//     /** 分配 1 个槽位并置为 (x, y)。 */
//     const of = (x: number, y: number): FloatHandle => {
//         const handle = pool.allocRun(1)
//         const i = handle * VEC2_STRIDE
//         f32[i] = x
//         f32[i + 1] = y
//         return handle
//     }

//     const fromVec2 = (v: vec2): FloatHandle => of(v[0], v[1])

//     /** 只分配不初始化（槽位可能是脏的）。 */
//     const alloc = (): FloatHandle => pool.allocRun(1)

//     /** 分配 `count` 个连续槽位（供 Quad/Rectangle/Triangle 这类复合体使用）。 */
//     const allocRun = (count: number): FloatHandle => pool.allocRun(count)

//     /** 零向量。对应旧 `vector2.create()`。 */
//     const create = (): FloatHandle => of(0, 0)

//     /** 复制出一个新句柄。对应旧 `vector2.clone()`。 */
//     const dup = (a: FloatHandle): FloatHandle => {
//         const i = a * VEC2_STRIDE
//         return of(f32[i], f32[i + 1])
//     }

//     // ---------------------------------------------------------------- 访问

//     const x = (handle: FloatHandle): number => f32[handle * VEC2_STRIDE]

//     const y = (handle: FloatHandle): number => f32[handle * VEC2_STRIDE + 1]

//     const set = (out: FloatHandle, xv: number, yv: number): void => {
//         const i = out * VEC2_STRIDE
//         f32[i] = xv
//         f32[i + 1] = yv
//     }

//     /** `out = a`（允许 out === a）。 */
//     const copy = (out: FloatHandle, a: FloatHandle): void => {
//         const i = out * VEC2_STRIDE
//         const j = a * VEC2_STRIDE
//         f32[i] = f32[j]
//         f32[i + 1] = f32[j + 1]
//     }

//     /** 从另一块同构 Arena（例如另一个 tier 的池）复制到 `out`。 */
//     const copyFrom = (out: FloatHandle, src: Float32Array, srcHandle: FloatHandle): void => {
//         const i = out * VEC2_STRIDE
//         const j = srcHandle * VEC2_STRIDE
//         f32[i] = src[j]
//         f32[i + 1] = src[j + 1]
//     }

//     /** 写出到普通数组 / TypedArray 的 `offset` 处。 */
//     const toArrayInto = (
//         handle: FloatHandle,
//         out: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         const i = handle * VEC2_STRIDE
//         out[offset] = f32[i]
//         out[offset + 1] = f32[i + 1]
//     }

//     /** 对应旧 `vector2.clone()` 的返回值形态（一次性数组，会分配）。 */
//     const toArray = (handle: FloatHandle): [number, number] => {
//         const i = handle * VEC2_STRIDE
//         return [f32[i], f32[i + 1]]
//     }

//     /** 从普通数组 / TypedArray 读入。 */
//     const fromArray = (
//         out: FloatHandle,
//         src: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         const i = out * VEC2_STRIDE
//         f32[i] = src[offset]
//         f32[i + 1] = src[offset + 1]
//     }

//     // ---------------------------------------------------------------- 代数

//     /** `out = a + b` */
//     const add = (out: FloatHandle, a: FloatHandle, b: FloatHandle): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ib = b * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         const bx = f32[ib], by = f32[ib + 1]
//         f32[i] = ax + bx
//         f32[i + 1] = ay + by
//     }

//     /** `out = a + s`（分量各自加标量）。对应旧 `vector2.addValue`。 */
//     const addValue = (out: FloatHandle, a: FloatHandle, s: number): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         f32[i] = ax + s
//         f32[i + 1] = ay + s
//     }

//     /** `out = a - b` */
//     const subtract = (out: FloatHandle, a: FloatHandle, b: FloatHandle): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ib = b * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         const bx = f32[ib], by = f32[ib + 1]
//         f32[i] = ax - bx
//         f32[i + 1] = ay - by
//     }

//     /** `out = a - s`。对应旧 `vector2.subtractValue`。 */
//     const subtractValue = (out: FloatHandle, a: FloatHandle, s: number): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         f32[i] = ax - s
//         f32[i + 1] = ay - s
//     }

//     /** 逐分量相乘 `out = a * b`。对应旧 `vector2.multiply`。 */
//     const multiply = (out: FloatHandle, a: FloatHandle, b: FloatHandle): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ib = b * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         const bx = f32[ib], by = f32[ib + 1]
//         f32[i] = ax * bx
//         f32[i + 1] = ay * by
//     }

//     /** 逐分量乘标量。对应旧 `vector2.multiplyScalar`。 */
//     const multiplyScalar = (out: FloatHandle, a: FloatHandle, s: number): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         f32[i] = ax * s
//         f32[i + 1] = ay * s
//     }

//     /** 逐分量相除。对应旧 `vector2.divide`。 */
//     const divide = (out: FloatHandle, a: FloatHandle, b: FloatHandle): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ib = b * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         const bx = f32[ib], by = f32[ib + 1]
//         f32[i] = ax / bx
//         f32[i + 1] = ay / by
//     }

//     /** 除以标量。对应旧 `vector2.divideScalar`。 */
//     const divideScalar = (out: FloatHandle, a: FloatHandle, s: number): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         f32[i] = ax / s
//         f32[i + 1] = ay / s
//     }

//     /** 乘标量。对应旧 `vector2.scale`（与 `multiplyScalar` 同义，保留两个名字以便迁移）。 */
//     const scale = (out: FloatHandle, a: FloatHandle, s: number): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         f32[i] = ax * s
//         f32[i + 1] = ay * s
//     }

//     /** `out = a + b * s`。对应旧 `vector2.scaleAndAdd`。 */
//     const scaleAndAdd = (out: FloatHandle, a: FloatHandle, b: FloatHandle, s: number): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ib = b * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         const bx = f32[ib], by = f32[ib + 1]
//         f32[i] = ax + bx * s
//         f32[i + 1] = ay + by * s
//     }

//     /** `out = -a` */
//     const negate = (out: FloatHandle, a: FloatHandle): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         f32[i] = -ax
//         f32[i + 1] = -ay
//     }

//     /** 中点 `out = (a + b) / 2`。对应旧 `vector2.middle`。 */
//     const middle = (out: FloatHandle, a: FloatHandle, b: FloatHandle): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const ib = b * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         const bx = f32[ib], by = f32[ib + 1]
//         f32[i] = (ax + bx) / 2
//         f32[i + 1] = (ay + by) / 2
//     }

//     // ---------------------------------------------------------------- 度量

//     /** 模长。对应旧 `vector2.length`。 */
//     const length = (a: FloatHandle): number => {
//         const ia = a * VEC2_STRIDE
//         const ax = f32[ia], ay = f32[ia + 1]
//         return Math.sqrt(ax * ax + ay * ay)
//     }

//     /** 距离。对应旧 `vector2.distance`（注意原式的 `x = b - a`）。 */
//     const distance = (a: FloatHandle, b: FloatHandle): number => {
//         const ia = a * VEC2_STRIDE
//         const ib = b * VEC2_STRIDE
//         const dx = f32[ib] - f32[ia]
//         const dy = f32[ib + 1] - f32[ia + 1]
//         return Math.sqrt(dx * dx + dy * dy)
//     }

//     /**
//      * 点积。
//      *
//      * 旧 `graphic/matrix/vec2.ts` 里没有这个函数；`math/Vec2.ts` 的半成品实现里有，
//      * 但错写成 `oa + 2`（stride 2 时读到下一个向量的 x）。这里按 2 分量正确实现。
//      */
//     const dot = (a: FloatHandle, b: FloatHandle): number => {
//         const ia = a * VEC2_STRIDE
//         const ib = b * VEC2_STRIDE
//         return f32[ia] * f32[ib] + f32[ia + 1] * f32[ib + 1]
//     }

//     /** 两向量夹角（弧度）。对应旧 `vector2.angle`，含 `mag && …` 短路与 ±1 夹取。 */
//     const angle = (a: FloatHandle, b: FloatHandle): number => {
//         const ia = a * VEC2_STRIDE
//         const ib = b * VEC2_STRIDE
//         const x1 = f32[ia], y1 = f32[ia + 1]
//         const x2 = f32[ib], y2 = f32[ib + 1]
//         const mag = Math.sqrt((x1 * x1 + y1 * y1) * (x2 * x2 + y2 * y2))
//         const cosine = mag && (x1 * x2 + y1 * y2) / mag
//         return Math.acos(Math.min(Math.max(cosine as number, -1), 1))
//     }

//     // ---------------------------------------------------------------- 几何

//     /**
//      * 绕 `origin` 旋转 `rad` 弧度。
//      *
//      * 对应旧 `vector2.rotate`，但**修正了原实现的笔误**
//      * `p1 = a[0] - origin[1]`（应为 `a[1] - origin[1]`）。
//      * 该函数在原仓库里没有调用点，因此修正不会影响任何既有行为，
//      * 反而保证了与 gl-matrix 上游算法一致。
//      */
//     const rotate = (
//         out: FloatHandle,
//         a: FloatHandle,
//         origin: FloatHandle,
//         rad: number,
//     ): void => {
//         const i = out * VEC2_STRIDE
//         const ia = a * VEC2_STRIDE
//         const io = origin * VEC2_STRIDE
//         const p0 = f32[ia] - f32[io]
//         const p1 = f32[ia + 1] - f32[io + 1]
//         const ox = f32[io]
//         const oy = f32[io + 1]
//         const sinC = Math.sin(rad)
//         const cosC = Math.cos(rad)
//         f32[i] = p0 * cosC - p1 * sinC + ox
//         f32[i + 1] = p0 * sinC + p1 * cosC + oy
//     }

//     // ---------------------------------------------------------------- 比较

//     /** 逐位相等。对应旧 `vector2.exactEquals`。 */
//     const exactEquals = (a: FloatHandle, b: FloatHandle): boolean => {
//         const ia = a * VEC2_STRIDE
//         const ib = b * VEC2_STRIDE
//         return f32[ia] === f32[ib] && f32[ia + 1] === f32[ib + 1]
//     }

//     /** 相对容差近似相等（`common.EPSILON`）。对应旧 `vector2.equals`。 */
//     const equals = (a: FloatHandle, b: FloatHandle): boolean => {
//         const ia = a * VEC2_STRIDE
//         const ib = b * VEC2_STRIDE
//         const a0 = f32[ia], a1 = f32[ia + 1]
//         const b0 = f32[ib], b1 = f32[ib + 1]
//         return (
//             Math.abs(a0 - b0) <= EPSILON * Math.max(1.0, Math.abs(a0), Math.abs(b0)) &&
//             Math.abs(a1 - b1) <= EPSILON * Math.max(1.0, Math.abs(a1), Math.abs(b1))
//         )
//     }

//     return {
//         pool,
//         stride: VEC2_STRIDE,

//         // 分配
//         alloc,
//         allocRun,
//         of,
//         fromVec2,
//         create,
//         dup,

//         // 访问
//         x,
//         y,
//         set,
//         copy,
//         copyFrom,
//         toArray,
//         toArrayInto,
//         fromArray,

//         // 代数
//         add,
//         addValue,
//         subtract,
//         subtractValue,
//         multiply,
//         multiplyScalar,
//         divide,
//         divideScalar,
//         scale,
//         scaleAndAdd,
//         negate,
//         middle,

//         // 度量
//         length,
//         distance,
//         dot,
//         angle,

//         // 几何
//         rotate,

//         // 比较
//         exactEquals,
//         equals,
//     }
// }

// /** `vec2` Arena 上的全部运算。 */
// export type Vec2Ops = ReturnType<typeof createVec2Ops>
