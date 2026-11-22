import { DataBuffer } from "../memory/DataBuffer"

/**
 * 一种顶点布局（由 `ShaderWrapper.stride` 决定）对应的顶点数据。
 *
 * 所有布局的顶点最终都写进同一张共享 VBO 的不同区域：
 * - `baseFloat` 记录本帧该区域在 VBO 中的起始 float 下标；
 * - 顶点属性的字节偏移由 `Canvas.nativeDraw` 按 `baseFloat * 4` 传给 VAO。
 *
 * 区域内部 stride 恒定，因此顶点索引可以从 0 开始编号，
 * 不同布局之间不会互相污染寻址；这也让「一个大 buffer」与「多种布局」可以共存。
 */
export class VertexStream {

    /** CPU 侧的交错顶点数据，布局由所属 shader 的 stride 决定 */
    public readonly data = new DataBuffer()

    /** 本帧在共享 VBO 中的起始 float 下标 */
    public baseFloat = 0

    /** 本帧该区域占用的 float 数 */
    public get floatCount() {
        return this.data.used
    }

    public reset() {
        this.data.reset()
        this.baseFloat = 0
    }
}
