// import {FloatStackPool} from "../memory/FloatStackPool";
// import {createVec2Ops} from "./vec2Ops";

// /**
//  * 栈池容量（槽位 = 一个 vec2）。
//  * 131072 × 2 float × 4 byte = 1 MB，模块加载时一次性分配，之后零 GC。
//  * 需要更大/更小时改这里即可（所有 Arena 都是定长，句柄稳定性依赖定长）。
//  */
// export const VEC2_CAPACITY = 1 << 17

// const pool = new FloatStackPool(2, VEC2_CAPACITY)

// /**
//  * 栈式 `vec2`：用于**短生命周期**的临时向量。
//  *
//  * 句柄必须在一个 `mark` / `releaseTo` 作用域内使用：
//  * ```ts
//  * const m = Vec2.mark()
//  * try {
//  *     const a = Vec2.of(1, 2)
//  *     const b = Vec2.of(3, 4)
//  *     const sum = Vec2.of(0, 0)
//  *     Vec2.add(sum, a, b)
//  *     use(Vec2.x(sum), Vec2.y(sum))
//  * } finally {
//  *     Vec2.releaseTo(m)   // 作用域结束，a/b/sum 全部作废
//  * }
//  * ```
//  *
//  * 注意：
//  * - `releaseTo` 只移动栈顶水位，**不清零**；复用的槽位是脏的，"分配后必须先写"。
//  * - 作用域必须严格嵌套（LIFO）。跨作用域持有句柄会读到别人的数据。
//  * - 需要跨帧存活请改用 `Vec2H`（free 池）。
//  *
//  * 算法实现见 `vec2Ops.ts`（从 `graphic/matrix/vec2.ts` 迁移）。
//  */
// const ops = createVec2Ops(pool)

// /** 记录当前水位。 */
// const mark = (): number => pool.mark()

// /** 回退到 `mark()` 记录的位置，作废其后的所有句柄。 */
// const releaseTo = (m: number): void => pool.resetTo(m)

// /** 清空整个池（通常只在整帧/整场景重建时用）。 */
// const reset = (): void => pool.reset()

// export default {
//     ...ops,
//     mark,
//     releaseTo,
//     reset,
// }
