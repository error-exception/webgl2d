// import Vec2 from "./Vec2";
// import Mat3 from "./Mat3";
// import {createRectangleOps} from "./shapeOps";

// /**
//  * 栈式 `Rectangle`。
//  *
//  * 一个矩形 = vec2 池里的 **2 个连续槽**：`[topLeft, bottomRight]`，
//  * 与旧 `Rectangle4` 的表示一致（宽高是派生量，不是独立字段）。
//  *
//  * 与 `Vec2` 共用 Arena，作用域由 `Vec2.mark()` / `Vec2.releaseTo(m)` 控制。
//  * 算法见 `shapeOps.ts`（迁移自 `graphic/shape/Rectangle.ts`）。
//  */
// const ops = createRectangleOps(Vec2, Mat3)

// export default {
//     ...ops,
// }
