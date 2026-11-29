// import Vec2 from "./Vec2";
// import Mat3 from "./Mat3";
// import {createQuadOps} from "./shapeOps";

// /**
//  * 栈式 `Quad`。
//  *
//  * 一个四边形 = vec2 池里的 **4 个连续槽**（`[topLeft, topRight, bottomLeft, bottomRight]`，
//  * 顺序与旧 `Quad4` 的字段声明一致，因此渲染端的索引图案 `0,1,3, 3,2,0` 不变）。
//  *
//  * 与 `Vec2` **共用同一个 Arena**，所以：
//  * - 作用域用 `Vec2.mark()` / `Vec2.releaseTo(m)` 控制，四边形会随作用域一起作废；
//  * - 顶点句柄就是 `q / q+1 / q+2 / q+3`，可以直接喂给 `Vec2.*` 或 `Mat3.transformVec2`。
//  *
//  * ```ts
//  * const m = Vec2.mark()
//  * try {
//  *     const q = Quad.create()
//  *     Rectangle.setLTRB(rect, 0, 0, 100, 50)
//  *     Quad.fromRectangle(q, rect)
//  *     Quad.transformMat3(q, q, mat)
//  *     DataBuffer.pushQuad(q)          // 一次拷 8 个 float
//  * } finally {
//  *     Vec2.releaseTo(m)
//  * }
//  * ```
//  *
//  * 算法见 `shapeOps.ts`（迁移自 `graphic/shape/Quad.ts`）。
//  */
// const ops = createQuadOps(Vec2, Mat3)

// export default {
//     ...ops,
// }
