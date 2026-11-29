// import Vec2H from "./Vec2H";
// import Mat3H from "./Mat3H";
// import {createRectangleOps} from "./shapeOps";

// /**
//  * 堆式 `Rectangle`：跨帧存活、需要单独释放的矩形。
//  *
//  * 一个矩形占 2 个连续槽，释放请用 `RectangleH.free(r)`（内部 `Vec2H.freeRun(r, 2)`），
//  * 不要直接 `Vec2H.free(r)`。
//  */
// const ops = createRectangleOps(Vec2H, Mat3H)

// /** 释放整个矩形（2 个槽位）。 */
// const free = (handle: number): void => Vec2H.freeRun(handle, ops.slots)

// /** 清空整个堆池（作废所有句柄）。 */
// const reset = (): void => Vec2H.reset()

// export default {
//     ...ops,
//     free,
//     reset,
// }
