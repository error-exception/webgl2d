// import Vec2H from "./Vec2H";
// import Mat3H from "./Mat3H";
// import {createTriangleOps} from "./shapeOps";

// /**
//  * 堆式 `Triangle`：跨帧存活、需要单独释放的三角形。
//  *
//  * 一个三角形占 3 个连续槽，释放请用 `TriangleH.free(t)`（内部 `Vec2H.freeRun(t, 3)`），
//  * 不要直接 `Vec2H.free(t)`。
//  */
// const ops = createTriangleOps(Vec2H, Mat3H)

// /** 释放整个三角形（3 个槽位）。 */
// const free = (handle: number): void => Vec2H.freeRun(handle, ops.slots)

// /** 清空整个堆池（作废所有句柄）。 */
// const reset = (): void => Vec2H.reset()

// export default {
//     ...ops,
//     free,
//     reset,
// }
