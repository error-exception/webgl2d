// import { FloatStackPool } from "../memory/FloatStackPool"
// import { createColor4Ops } from "./color4Ops"


// /** 栈池容量（槽位 = 一个 color4）。131072 × 4 float = 2 MB。 */
// export const COLOR4_CAPACITY = 1 << 17

// const pool = new FloatStackPool(4, COLOR4_CAPACITY)

// /**
//  * 栈式 `color4`：用于**短生命周期**的颜色（例如某个绘制调用的临时着色）。
//  *
//  * ```ts
//  * const m = Color4.mark()
//  * try {
//  *     const c = Color4.fromHex(0xff8800, 128)
//  *     const hover = Color4.lum(c, 0.2)
//  *     ...
//  * } finally {
//  *     Color4.releaseTo(m)
//  * }
//  * ```
//  *
//  * 对应旧 `base/Color.ts` 的 `color` 命名空间；算法见 `color4Ops.ts`。
//  * 旧代码里 `color.White / Black / Transparent` 是共享可变数组，这里换成了
//  * `Color4.white() / black() / transparent()` 工厂，避免全局状态被就地改写。
//  */
// const ops = createColor4Ops(pool)

// /** 记录当前水位。 */
// const mark = (): number => pool.mark()

// /** 回退到 `mark()` 记录的位置。 */
// const releaseTo = (m: number): void => pool.resetTo(m)

// /** 清空整个池。 */
// const reset = (): void => pool.reset()

// export default {
//     ...ops,
//     mark,
//     releaseTo,
//     reset,
// }
