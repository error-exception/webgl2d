// import Vec2H from "./Vec2H";
// import Mat3H from "./Mat3H";
// import {createQuadOps} from "./shapeOps";

// /**
//  * 堆式 `Quad`：跨帧存活、需要单独释放的四边形。
//  *
//  * 与 `Quad` 共用算法（同一个 `createQuadOps`），差别只在生命周期。
//  *
//  * **重要**：一个四边形占 4 个连续槽，因此释放必须用 `QuadH.free(q)`（内部走
//  * `Vec2H.freeRun(q, 4)`）。直接 `Vec2H.free(q)` 只会释放第一个槽位，
//  * 剩下的 3 个槽会被后续分配复用，造成顶点互相覆盖。
//  */
// const ops = createQuadOps(Vec2H, Mat3H)

// /** 释放整个四边形（4 个槽位）。 */
// const free = (handle: number): void => Vec2H.freeRun(handle, ops.slots)

// /** 清空整个堆池（作废所有句柄，包括 Vec2H/Mat3H/RectangleH/TriangleH 的）。 */
// const reset = (): void => Vec2H.reset()

// export default {
//     ...ops,
//     free,
//     reset,
// }
