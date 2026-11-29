// import Mat3 from "./Mat3"
// import { createTriangleOps } from "./shapeOps"
// import Vec2 from "./Vec2"


// /**
//  * 栈式 `Triangle`。
//  *
//  * 一个三角形 = vec2 池里的 **3 个连续槽**：`[angle1, angle2, angle3]`。
//  * 字段名沿用旧 `Triangle3`（虽然它们是顶点而非角度），另提供 `p1/p2/p3` 别名。
//  *
//  * 与 `Vec2` 共用 Arena，作用域由 `Vec2.mark()` / `Vec2.releaseTo(m)` 控制。
//  * 算法见 `shapeOps.ts`（迁移自 `graphic/shape/Triangle.ts`）。
//  */
// const ops = createTriangleOps(Vec2, Mat3)

// export default {
//     ...ops,
// }
