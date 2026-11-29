// import type { FloatPool, FloatHandle } from "../memory/FloatPool"
// import type { Mat3Ops } from "./mat3Ops"
// import type { Vec2Ops } from "./vec2Ops"

// /**
//  * 形状内核：Quad / Rectangle / Triangle。
//  *
//  * # 存放方式
//  * 形状不单独占一个 Arena，而是**落在对应的 vec2 池里的一段连续槽位**：
//  * - `Quad`      = 4 个 vec2 槽（8 float）
//  * - `Rectangle` = 2 个 vec2 槽（4 float）
//  * - `Triangle`  = 3 个 vec2 槽（6 float）
//  *
//  * 这样做的理由：
//  * 1. 形状句柄就是"第一个 vec2 的句柄"，`Quad.topLeft(q) === q`、`topRight(q) === q + 1` …
//  *    顶点天然连续，`DataBuffer` 可以一次 `appendFrom` 整段拷进 VBO，不需要逐点中转。
//  * 2. 不为每种形状单独开一个 131072 槽的 Arena（那会白吃几十 MB）。
//  * 3. 顶点顺序与旧实现一致，渲染端的索引缓冲（0,1,3,3,2,0）不用改。
//  *
//  * # 算法来源（兼容性契约）
//  * 从 `graphic/shape/Quad.ts` / `Rectangle.ts` / `Triangle.ts` 逐个迁移，
//  * 分量语义、字段顺序、几何判定（叉积同号 / 射线法）都保持原样，仅有两处笔误修正：
//  * - `quad.equals` 原实现拿 `q1.topLeft` 和 `q2.topRight` 比较（转写笔误），
//  *   导致 `equals(q, q)` 在非正方形时为 false；此处按字段对齐比较。
//  * - `Rect.copy` 原实现 `return { ... }` 返回新对象、忽略 `out`；
//  *   此处与其它 `copy` 一致，就地写入 `out`。
//  *
//  * # 依赖方向
//  * `shapeOps → (types only) vec2Ops / mat3Ops`，运行时不 import 任何模块，
//  * 池与内核都从参数注入，因此 `Shape → Mat3 → Vec2 → Pool` 是单向的。
//  */
// export function createQuadOps(vec2: Vec2Ops, mat3: Mat3Ops) {
//     const pool: FloatPool = vec2.pool
//     /** 槽位数（不是 float 数）。 */
//     const slots = 4
//     /** float 数（DataBuffer 用）。 */
//     const floats = slots * 2

//     /** 分配但不初始化（槽位是脏的）。 */
//     const alloc = (): FloatHandle => vec2.allocRun(slots)

//     /** 分配并清零。对应旧 `quad.create()`。 */
//     const create = (): FloatHandle => {
//         const handle = vec2.allocRun(slots)
//         for (let k = 0; k < slots; k++) {
//             vec2.set(handle + k, 0, 0)
//         }
//         return handle
//     }

//     /** 复制出一个新四边形。对应旧 `quad.clone()`。 */
//     const dup = (q: FloatHandle): FloatHandle => {
//         const handle = vec2.allocRun(slots)
//         copy(handle, q)
//         return handle
//     }

//     // 槽位映射，顺序与旧 `Quad4` 的字段声明一致
//     const topLeft = (q: FloatHandle): FloatHandle => q
//     const topRight = (q: FloatHandle): FloatHandle => q + 1
//     const bottomLeft = (q: FloatHandle): FloatHandle => q + 2
//     const bottomRight = (q: FloatHandle): FloatHandle => q + 3

//     /** 对应旧 `quad.copy()`；允许 out === src。 */
//     const copy = (out: FloatHandle, src: FloatHandle): void => {
//         // 4 个槽位连续，逐个 vec2 复制（每个 vec2 内部已做别名安全）
//         for (let k = 0; k < slots; k++) {
//             vec2.copy(out + k, src + k)
//         }
//     }

//     /** 对应旧 `quad.set()` 的语义：用 4 个 vec2 句柄填充。 */
//     const set = (
//         out: FloatHandle,
//         tl: FloatHandle,
//         tr: FloatHandle,
//         bl: FloatHandle,
//         br: FloatHandle,
//     ): void => {
//         vec2.copy(out, tl)
//         vec2.copy(out + 1, tr)
//         vec2.copy(out + 2, bl)
//         vec2.copy(out + 3, br)
//     }

//     /**
//      * 对应旧 `quad.equals()`。
//      * 原实现把 `topLeft` 和 `topRight` 交叉比较（笔误），这里修正为同字段比较。
//      */
//     const equals = (a: FloatHandle, b: FloatHandle): boolean => {
//         return (
//             vec2.equals(a, b) &&
//             vec2.equals(a + 1, b + 1) &&
//             vec2.equals(a + 2, b + 2) &&
//             vec2.equals(a + 3, b + 3)
//         )
//     }

//     const exactEquals = (a: FloatHandle, b: FloatHandle): boolean => {
//         return (
//             vec2.exactEquals(a, b) &&
//             vec2.exactEquals(a + 1, b + 1) &&
//             vec2.exactEquals(a + 2, b + 2) &&
//             vec2.exactEquals(a + 3, b + 3)
//         )
//     }

//     /**
//      * 对应旧 `quad.inBound()`：叉积同号判定（含边界）。
//      * 顶点顺序沿用原实现 A=bottomLeft, B=topLeft, C=topRight, D=bottomRight。
//      */
//     const inBound = (q: FloatHandle, px: number, py: number): boolean => {
//         const ax = vec2.x(q + 2), ay = vec2.y(q + 2)
//         const bx = vec2.x(q), by = vec2.y(q)
//         const cx = vec2.x(q + 1), cy = vec2.y(q + 1)
//         const dx = vec2.x(q + 3), dy = vec2.y(q + 3)

//         const a = (bx - ax) * (py - ay) - (by - ay) * (px - ax)
//         const b = (cx - bx) * (py - by) - (cy - by) * (px - bx)
//         const c = (dx - cx) * (py - cy) - (dy - cy) * (px - cx)
//         const d = (ax - dx) * (py - dy) - (ay - dy) * (px - dx)

//         return (a >= 0 && b >= 0 && c >= 0 && d >= 0) ||
//             (a <= 0 && b <= 0 && c <= 0 && d <= 0)
//     }

//     /**
//      * 对应旧 `quad.isPointInQuad()`：射线法。
//      * 顶点顺序沿用原实现 [topLeft, topRight, bottomRight, bottomLeft]。
//      */
//     const isPointInQuad = (q: FloatHandle, px: number, py: number): boolean => {
//         const points = [q, q + 1, q + 3, q + 2]
//         let inside = false
//         for (let i = 0, j = points.length - 1; i < points.length; j = i, i++) {
//             const xi = vec2.x(points[i]), yi = vec2.y(points[i])
//             const xj = vec2.x(points[j]), yj = vec2.y(points[j])
//             const intersect = ((yi > py) !== (yj > py)) &&
//                 (px < (xj - xi) * (py - yi) / (yj - yi) + xi)
//             if (intersect) {
//                 inside = !inside
//             }
//         }
//         return inside
//     }

//     /** 对应旧 `quad.transformMat3()`。 */
//     const transformMat3 = (out: FloatHandle, q: FloatHandle, m: FloatHandle): void => {
//         mat3.transformVec2(out, q, m)
//         mat3.transformVec2(out + 1, q + 1, m)
//         mat3.transformVec2(out + 2, q + 2, m)
//         mat3.transformVec2(out + 3, q + 3, m)
//     }

//     /** 原地变换（`transformMat3(q, q, m)` 的显式形式）。 */
//     const transformMat3Self = (q: FloatHandle, m: FloatHandle): void => {
//         transformMat3(q, q, m)
//     }

//     /**
//      * 对应旧 `quad.fromRectangle()`。
//      *
//      * `rect` 是 Rectangle 句柄（= vec2 池里的 2 个连续槽：`[topLeft, bottomRight]`），
//      * 两个形状在同一个 Arena，所以这里直接按槽位读取，不需要 import Rectangle。
//      */
//     const fromRectangle = (out: FloatHandle, rect: FloatHandle): void => {
//         const rl = rect
//         const rr = rect + 1
//         const lx = vec2.x(rl), ly = vec2.y(rl)
//         const rx = vec2.x(rr), ry = vec2.y(rr)
//         vec2.set(out, lx, ly)
//         vec2.set(out + 1, rx, ly)
//         vec2.set(out + 2, lx, ry)
//         vec2.set(out + 3, rx, ry)
//     }

//     /** 写成 8 个 float。 */
//     const toArray = (q: FloatHandle): number[] => {
//         const out = new Array<number>(floats)
//         toArrayInto(q, out, 0)
//         return out
//     }

//     const toArrayInto = (
//         q: FloatHandle,
//         out: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         for (let k = 0; k < slots; k++) {
//             vec2.toArrayInto(q + k, out, offset + k * 2)
//         }
//     }

//     const fromArray = (
//         out: FloatHandle,
//         src: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         for (let k = 0; k < slots; k++) {
//             vec2.fromArray(out + k, src, offset + k * 2)
//         }
//     }

//     return {
//         pool,
//         slots,
//         floats,

//         alloc,
//         create,
//         dup,

//         topLeft,
//         topRight,
//         bottomLeft,
//         bottomRight,

//         copy,
//         set,
//         equals,
//         exactEquals,
//         inBound,
//         isPointInQuad,
//         transformMat3,
//         transformMat3Self,
//         fromRectangle,
//         toArray,
//         toArrayInto,
//         fromArray,
//     }
// }

// /** 四边形 Arena 上的全部运算。 */
// export type QuadOps = ReturnType<typeof createQuadOps>

// /**
//  * 矩形内核。矩形是 vec2 池里的 2 个连续槽：`[topLeft, bottomRight]`。
//  *
//  * 注意宽度/高度是**派生量**（`bottomRight - topLeft`），不是独立字段——
//  * 这与旧 `Rectangle4` 的表示完全一致，所以 `getWidth/setWidth` 的语义也是原样迁移的。
//  * 宽度为负时（`bottomRight.x < topLeft.x`）不做校正，调用方负责保持左上/右下约定。
//  */
// export function createRectangleOps(vec2: Vec2Ops, mat3: Mat3Ops) {
//     const pool: FloatPool = vec2.pool
//     const slots = 2
//     const floats = slots * 2

//     const alloc = (): FloatHandle => vec2.allocRun(slots)

//     /** 对应旧 `rect.create()`。 */
//     const create = (): FloatHandle => {
//         const handle = vec2.allocRun(slots)
//         vec2.set(handle, 0, 0)
//         vec2.set(handle + 1, 0, 0)
//         return handle
//     }

//     /** 对应旧 `rect.clone()`。 */
//     const dup = (r: FloatHandle): FloatHandle => {
//         const handle = vec2.allocRun(slots)
//         copy(handle, r)
//         return handle
//     }

//     const topLeft = (r: FloatHandle): FloatHandle => r
//     const bottomRight = (r: FloatHandle): FloatHandle => r + 1

//     /** 对应旧 `rect.copy()`（原实现返回新对象、忽略 out；这里改为就地写入）。 */
//     const copy = (out: FloatHandle, src: FloatHandle): void => {
//         vec2.copy(out, src)
//         vec2.copy(out + 1, src + 1)
//     }

//     /** 用两个 vec2 句柄填充。 */
//     const set = (out: FloatHandle, tl: FloatHandle, br: FloatHandle): void => {
//         vec2.copy(out, tl)
//         vec2.copy(out + 1, br)
//     }

//     /** 用四个标量填充（左/上/右/下）。 */
//     const setLTRB = (out: FloatHandle, left: number, top: number, right: number, bottom: number): void => {
//         vec2.set(out, left, top)
//         vec2.set(out + 1, right, bottom)
//     }

//     /** 对应旧 `rect.equals()`。 */
//     const equals = (a: FloatHandle, b: FloatHandle): boolean => {
//         return vec2.equals(a, b) && vec2.equals(a + 1, b + 1)
//     }

//     const exactEquals = (a: FloatHandle, b: FloatHandle): boolean => {
//         return vec2.exactEquals(a, b) && vec2.exactEquals(a + 1, b + 1)
//     }

//     /** 对应旧 `rect.inBound()`（含边界）。 */
//     const inBound = (r: FloatHandle, px: number, py: number): boolean => {
//         const lx = vec2.x(r), ly = vec2.y(r)
//         const rx = vec2.x(r + 1), ry = vec2.y(r + 1)
//         return px >= lx && px <= rx && py >= ly && py <= ry
//     }

//     /** 对应旧 `rect.getWidth()`。 */
//     const getWidth = (r: FloatHandle): number => vec2.x(r + 1) - vec2.x(r)

//     /** 对应旧 `rect.getHeight()`。 */
//     const getHeight = (r: FloatHandle): number => vec2.y(r + 1) - vec2.y(r)

//     /** 对应旧 `rect.setWidth()`：只改 bottomRight.x，保持 topLeft 不变。 */
//     const setWidth = (r: FloatHandle, width: number): void => {
//         vec2.set(r + 1, vec2.x(r) + width, vec2.y(r + 1))
//     }

//     /** 对应旧 `rect.setHeight()`。 */
//     const setHeight = (r: FloatHandle, height: number): void => {
//         vec2.set(r + 1, vec2.x(r + 1), vec2.y(r) + height)
//     }

//     /** 对应旧 `rect.setTopLeft()`：移动左上角，宽高保持不变。 */
//     const setTopLeft = (r: FloatHandle, x: number, y: number): void => {
//         const width = getWidth(r)
//         const height = getHeight(r)
//         vec2.set(r, x, y)
//         vec2.set(r + 1, x + width, y + height)
//     }

//     /** 对应旧 `rect.setBottomRight()`：移动右下角，宽高保持不变。 */
//     const setBottomRight = (r: FloatHandle, x: number, y: number): void => {
//         const width = getWidth(r)
//         const height = getHeight(r)
//         vec2.set(r + 1, x, y)
//         vec2.set(r, x - width, y - height)
//     }

//     /** 对应旧 `rect.transformMat3()`。 */
//     const transformMat3 = (out: FloatHandle, r: FloatHandle, m: FloatHandle): void => {
//         mat3.transformVec2(out, r, m)
//         mat3.transformVec2(out + 1, r + 1, m)
//     }

//     const toArray = (r: FloatHandle): number[] => {
//         const out = new Array<number>(floats)
//         toArrayInto(r, out, 0)
//         return out
//     }

//     const toArrayInto = (
//         r: FloatHandle,
//         out: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         vec2.toArrayInto(r, out, offset)
//         vec2.toArrayInto(r + 1, out, offset + 2)
//     }

//     const fromArray = (
//         out: FloatHandle,
//         src: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         vec2.fromArray(out, src, offset)
//         vec2.fromArray(out + 1, src, offset + 2)
//     }

//     return {
//         pool,
//         slots,
//         floats,

//         alloc,
//         create,
//         dup,

//         topLeft,
//         bottomRight,

//         copy,
//         set,
//         setLTRB,
//         equals,
//         exactEquals,
//         inBound,
//         getWidth,
//         getHeight,
//         setWidth,
//         setHeight,
//         setTopLeft,
//         setBottomRight,
//         transformMat3,
//         toArray,
//         toArrayInto,
//         fromArray,
//     }
// }

// /** 矩形 Arena 上的全部运算。 */
// export type RectangleOps = ReturnType<typeof createRectangleOps>

// /**
//  * 三角形内核。三角形是 vec2 池里的 3 个连续槽：`[angle1, angle2, angle3]`。
//  *
//  * 字段名 `angle1..3` 沿用旧 `Triangle3` 的命名（虽然它们其实是**顶点**而不是角度）。
//  * 为了不破坏既有调用方，这里保留原名，同时提供 `p1/p2/p3` 别名。
//  */
// export function createTriangleOps(vec2: Vec2Ops, mat3: Mat3Ops) {
//     const pool: FloatPool = vec2.pool
//     const slots = 3
//     const floats = slots * 2

//     const alloc = (): FloatHandle => vec2.allocRun(slots)

//     /** 对应旧 `triangle.create()`。 */
//     const create = (): FloatHandle => {
//         const handle = vec2.allocRun(slots)
//         for (let k = 0; k < slots; k++) {
//             vec2.set(handle + k, 0, 0)
//         }
//         return handle
//     }

//     /** 对应旧 `triangle.clone()`。 */
//     const dup = (t: FloatHandle): FloatHandle => {
//         const handle = vec2.allocRun(slots)
//         copy(handle, t)
//         return handle
//     }

//     const angle1 = (t: FloatHandle): FloatHandle => t
//     const angle2 = (t: FloatHandle): FloatHandle => t + 1
//     const angle3 = (t: FloatHandle): FloatHandle => t + 2

//     const p1 = angle1
//     const p2 = angle2
//     const p3 = angle3

//     /** 对应旧 `triangle.copy()`。 */
//     const copy = (out: FloatHandle, src: FloatHandle): void => {
//         for (let k = 0; k < slots; k++) {
//             vec2.copy(out + k, src + k)
//         }
//     }

//     /** 对应旧 `triangle.set()`。 */
//     const set = (
//         out: FloatHandle,
//         a1: FloatHandle,
//         a2: FloatHandle,
//         a3: FloatHandle,
//     ): void => {
//         vec2.copy(out, a1)
//         vec2.copy(out + 1, a2)
//         vec2.copy(out + 2, a3)
//     }

//     /** 对应旧 `triangle.equals()`。 */
//     const equals = (a: FloatHandle, b: FloatHandle): boolean => {
//         return (
//             vec2.equals(a, b) &&
//             vec2.equals(a + 1, b + 1) &&
//             vec2.equals(a + 2, b + 2)
//         )
//     }

//     const exactEquals = (a: FloatHandle, b: FloatHandle): boolean => {
//         return (
//             vec2.exactEquals(a, b) &&
//             vec2.exactEquals(a + 1, b + 1) &&
//             vec2.exactEquals(a + 2, b + 2)
//         )
//     }

//     /** 对应旧 `triangle.transformMat3()`。 */
//     const transformMat3 = (out: FloatHandle, t: FloatHandle, m: FloatHandle): void => {
//         mat3.transformVec2(out, t, m)
//         mat3.transformVec2(out + 1, t + 1, m)
//         mat3.transformVec2(out + 2, t + 2, m)
//     }

//     /** 对应旧 `triangle.transformSelfMat3()`。 */
//     const transformMat3Self = (t: FloatHandle, m: FloatHandle): void => {
//         transformMat3(t, t, m)
//     }

//     const toArray = (t: FloatHandle): number[] => {
//         const out = new Array<number>(floats)
//         toArrayInto(t, out, 0)
//         return out
//     }

//     const toArrayInto = (
//         t: FloatHandle,
//         out: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         for (let k = 0; k < slots; k++) {
//             vec2.toArrayInto(t + k, out, offset + k * 2)
//         }
//     }

//     const fromArray = (
//         out: FloatHandle,
//         src: Float32Array | number[],
//         offset: number = 0,
//     ): void => {
//         for (let k = 0; k < slots; k++) {
//             vec2.fromArray(out + k, src, offset + k * 2)
//         }
//     }

//     return {
//         pool,
//         slots,
//         floats,

//         alloc,
//         create,
//         dup,

//         angle1,
//         angle2,
//         angle3,
//         p1,
//         p2,
//         p3,

//         copy,
//         set,
//         equals,
//         exactEquals,
//         transformMat3,
//         transformMat3Self,
//         toArray,
//         toArrayInto,
//         fromArray,
//     }
// }

// /** 三角形 Arena 上的全部运算。 */
// export type TriangleOps = ReturnType<typeof createTriangleOps>
