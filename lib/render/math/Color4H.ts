// import { FloatFreePool } from "../memory/FloatFreePool"
// import { createColor4Ops } from "./color4Ops"


// /** 堆池容量（槽位 = 一个 color4）。131072 × 4 float = 2 MB。 */
// export const COLOR4H_CAPACITY = 1 << 17

// const pool = new FloatFreePool(4, COLOR4H_CAPACITY)

// /**
//  * 堆式 `color4`：用于**跨帧存活**、需要单独释放的颜色（例如主题色、动画缓存的起止色）。
//  *
//  * 与 `Color4` 的算法相同（同一个 `createColor4Ops`），差别只在生命周期：
//  * 任意顺序 `free`，不需要嵌套作用域。
//  */
// const ops = createColor4Ops(pool)

// /** 释放一个句柄。 */
// const free = (handle: number): void => pool.free(handle)

// /** 释放 `count` 个连续槽位。 */
// const freeRun = (handle: number, count: number): void => pool.freeRun(handle, count)

// /** 清空整个池（作废所有句柄）。 */
// const reset = (): void => pool.reset()

// export default {
//     ...ops,
//     free,
//     freeRun,
//     reset,
// }
