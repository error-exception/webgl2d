// import { FloatFreePool } from "../memory/FloatFreePool"
// import { createMat3Ops } from "./mat3Ops"
// import Vec2H from "./Vec2H"


// /** 堆池容量（槽位 = 一个 mat3）。131072 × 9 float = 4.5 MB。 */
// export const MAT3H_CAPACITY = 1 << 17

// const pool = new FloatFreePool(9, MAT3H_CAPACITY)

// /**
//  * 堆式 `mat3`：用于**跨帧存活**、需要单独释放的矩阵（例如某个 View 缓存的世界矩阵）。
//  *
//  * 与 `Mat3` 的算法完全相同（同一个 `createMat3Ops`），差别只在生命周期：
//  * 这里可以任意顺序 `free`，不需要嵌套作用域。
//  *
//  * 向量参数取自 `Vec2H` 池；要混合使用栈池的临时向量时，用 `translateV/scaleV/...`
//  * 传标量，或直接 `Vec2.x(v)` / `Vec2.y(v)` 取值。
//  */
// const ops = createMat3Ops(pool, Vec2H.pool)

// /** 释放一个句柄。 */
// const free = (handle: number): void => pool.free(handle)

// /** 释放 `count` 个连续槽位。 */
// const freeRun = (handle: number, count: number): void => pool.freeRun(handle, count)

// /** 清空整个池（作废所有句柄）。 */
// const reset = (): void => pool.reset()

// /** @deprecated 原文件的拼写笔误，请用 `identity`。 */
// const identify = ops.identity

// /** @deprecated 原文件的拼写笔误，请用 `identityOf`。 */
// const identifyOf = ops.identityOf

// export default {
//     ...ops,
//     free,
//     freeRun,
//     reset,
//     identify,
//     identifyOf,
// }
