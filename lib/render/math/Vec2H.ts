// import {FloatFreePool} from "../memory/FloatFreePool";
// import {createVec2Ops} from "./vec2Ops";

// /** 堆池容量（槽位 = 一个 vec2）。131072 × 2 float = 1 MB。 */
// export const VEC2H_CAPACITY = 1 << 17

// const pool = new FloatFreePool(2, VEC2H_CAPACITY)

// /**
//  * 堆式 `vec2`：用于**跨帧存活**、需要单独释放的向量。
//  *
//  * ```ts
//  * const v = Vec2H.of(10, 20)   // 分配
//  * try {
//  *     view.position = v
//  * } finally {
//  *     Vec2H.free(v)            // 释放，之后句柄作废
//  * }
//  * ```
//  *
//  * 与 `Vec2`（栈池）的差别只有生命周期：**算法完全相同**（同一个 `createVec2Ops`），
//  * 所以两者算出来的数值一定一致，不存在"两份实现各自漂移"的问题。
//  *
//  * 释放语义：
//  * - `free` / `freeRun` 支持任意顺序释放，重复释放会抛错（旧实现会静默把同一个句柄
//  *   压进空闲栈两次，导致后续两个调用方拿到同一个槽位）。
//  * - 空出的区间会与左右邻居合并；区间贴住高水位时立即回缩高水位。
//  */
// const ops = createVec2Ops(pool)

// /** 释放一个句柄。 */
// const free = (handle: number): void => pool.free(handle)

// /** 释放 `count` 个连续槽位（必须与 `allocRun` 的 count 一致）。 */
// const freeRun = (handle: number, count: number): void => pool.freeRun(handle, count)

// /** 清空整个池（作废所有句柄）。 */
// const reset = (): void => pool.reset()

// export default {
//     ...ops,
//     free,
//     freeRun,
//     reset,
// }
