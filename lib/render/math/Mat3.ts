// import { FloatStackPool } from "../memory/FloatStackPool"
// import { createMat3Ops } from "./mat3Ops"
// import Vec2 from "./Vec2"


// /**
//  * 栈池容量（槽位 = 一个 mat3）。
//  * 131072 × 9 float × 4 byte = 4.5 MB，模块加载时一次性分配。
//  */
// export const MAT3_CAPACITY = 1 << 17

// const pool = new FloatStackPool(9, MAT3_CAPACITY)

// /**
//  * 栈式 `mat3`：用于**短生命周期**的临时矩阵。
//  *
//  * 与 `Vec2` 是同一个作用域模型：
//  * ```ts
//  * const m = Mat3.mark()
//  * try {
//  *     const mat = Mat3.identityOf()
//  *     Mat3.translateV(mat, mat, 100, 50)
//  *     Mat3.scaleV(mat, mat, 2, 2)
//  *     Vec2.transformVec2(out, v, mat)   // 见下方说明
//  * } finally {
//  *     Mat3.releaseTo(m)
//  * }
//  * ```
//  *
//  * **注意**：`transformVec2` 在 `Mat3` 上（不是 `Vec2` 上）——它同时需要两个 Arena。
//  * 矩阵在 Mat3 池、向量在 Vec2 池，二者由这里注入，因此 `Vec2` 不需要知道 Mat3 的存在。
//  *
//  * 向量参数（`translate` / `scale` / `fromTranslation` / `fromScaling`）取的是
//  * **`Vec2` 池里的句柄**；需要传标量（例如跨 tier 组合 heap mat3 + stack vec2）时
//  * 用 `translateV` / `scaleV` / `fromTranslationV` / `fromScalingV`。
//  */
// const ops = createMat3Ops(pool, Vec2.pool)

// /** 记录当前水位。 */
// const mark = (): number => pool.mark()

// /** 回退到 `mark()` 记录的位置。 */
// const releaseTo = (m: number): void => pool.resetTo(m)

// /** 清空整个池。 */
// const reset = (): void => pool.reset()

// /** @deprecated 原文件的拼写笔误，请用 `identity`。 */
// const identify = ops.identity

// /** @deprecated 原文件的拼写笔误，请用 `identityOf`。 */
// const identifyOf = ops.identityOf

// export default {
//     ...ops,
//     mark,
//     releaseTo,
//     reset,
//     identify,
//     identifyOf,
// }
