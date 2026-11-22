import { VertexBuffer } from "../graphic/core/VertexBuffer"
import type { vec2 } from "../graphic/matrix/types"
import type { float } from "../../type"


/**
 * 追加式浮点缓冲：把 math 层 Arena 里的槽位按顶点布局**交错（interleave）**拼成一段
 * 连续的 `Float32Array`，然后整段上传给 WebGL。
 *
 * 角色分工：
 * - `memory/FloatStackPool` / `FloatFreePool` 负责"值放在哪"（SoA，按槽位步长）。
 * - `math/*` 负责"值怎么算"（句柄形式的 vec2 / mat3 / color4 / shape）。
 * - `DataBuffer` 负责"按顶点布局粘起来"，是 math 与 GL 之间唯一的毛边。
 *
 * 典型用法（一个 textured quad 的顶点流 = `x, y, u, v` × 4）：
 * ```ts
 * const buffer = new DataBuffer()
 * buffer.reset()
 * for (const sprite of sprites) {
 *     buffer.pushStackVec2(sprite.pos)   // x, y
 *     buffer.pushStackVec2(sprite.uv)    // u, v
 *     ...                                // 共 4 个顶点
 * }
 * buffer.uploadTo(gl, glBuffer)          // bufferData(subarray(0, used))
 * ```
 *
 * 设计约束：
 * - **只追加，不回头改**。需要改写请用 `mark()` / `rewind()`（"试探性写入失败回滚"）。
 * - 内部数组按 2 的幂次增长，`subarray` 视图只在上传那一瞬间创建（每帧一次，可接受）。
 * - 所有 `push*` 都做区间校验：句柄越界会抛 `RangeError`，而不是把 NaN 悄悄写进 VBO
 *   （TypedArray 越界读返回 undefined → 上传后得到 NaN 顶点，是最难查的一类渲染 bug）。
 */
export class DataBuffer {

    private buffer: Float32Array
    private capacity: number
    /** 已写入的 float 数（水位）。 */
    private length = 0

    constructor(initialCapacity: number = 1024) {
        if (!Number.isInteger(initialCapacity) || initialCapacity <= 0) {
            throw new RangeError(`DataBuffer: illegal initialCapacity ${initialCapacity}`)
        }
        this.capacity = initialCapacity
        this.buffer = new Float32Array(initialCapacity)
    }

    // ---------------------------------------------------------------- 内部

    /** 保证还能再写入 `additional` 个 float；按 2 的幂次增长。 */
    private ensureCapacity(additional: number): void {
        const required = this.length + additional
        if (required <= this.capacity) return

        // 原实现 `while (newCapacity < required) newCapacity <<= 1` 在
        // initialCapacity 为 0 时死循环，且 int32 位移在 2^30 以上会溢出成负数。
        let newCapacity = this.capacity > 0 ? this.capacity : 16
        while (newCapacity < required) {
            newCapacity = Math.max(newCapacity * 2, required)
        }

        const newBuffer = new Float32Array(newCapacity)
        newBuffer.set(this.buffer)
        this.buffer = newBuffer
        this.capacity = newCapacity
    }

    // /** 内部通用追加：`src[offset .. offset+count)` → 尾部。 */
    // private appendFrom(src: Float32Array, offset: number, count: number): void {
    //     if (count <= 0) return
    //     if (!Number.isInteger(offset) || offset < 0 || offset + count > src.length) {
    //         throw new RangeError(
    //             `DataBuffer: append range [${offset}, ${offset + count}) out of source length ${src.length}`,
    //         )
    //     }
    //     this.ensureCapacity(count)
    //     const dst = this.buffer
    //     const len = this.length
    //     // 手写循环：避免 subarray 产生临时视图（逐顶点调用，视图开销不可忽略）
    //     for (let i = 0; i < count; i++) {
    //         dst[len + i] = src[offset + i]
    //     }
    //     this.length = len + count
    // }

    // // ---------------------------------------------------------------- 通用 push

    // /**
    //  * 从任意 Arena 追加一个槽位（或一个连续区间）。
    //  *
    //  * 会先校验句柄是否**真的处于已分配状态**（`source.owns`），而不是只校验它落在
    //  * 容量内——Arena 是定长的，一个已释放的句柄下标仍然合法，读出来只是残留的脏数据，
    //  * 上传后表现为"某个顶点莫名其妙飞到别处"，极难排查。
    //  *
    //  * @param source 池（`Vec2.pool` / `Mat3H.pool` / …）
    //  * @param handle 槽位句柄
    //  * @param floats 要拷贝的 float 数，默认一个完整槽位；
    //  *               形状用 `Quad.floats` / `Rectangle.floats` / `Triangle.floats`。
    //  */
    // public pushFrom(source: FloatPool, handle: FloatHandle, floats: number = source.stride) {
    //     if (floats <= 0) return
    //     const slots = Math.ceil(floats / source.stride)
    //     if (!source.owns(handle, slots)) {
    //         throw new RangeError(
    //             `DataBuffer: handle ${handle}+${slots} is not allocated in pool (stride ${source.stride})`,
    //         )
    //     }
    //     this.appendFrom(source.f32, handle * source.stride, floats)
    //     return this
    // }

    /** 追加任意数组的一段（例如外部算好的顶点、或从 `toArray()` 拿到的临时数组）。 */
    public pushFloats(...data: float[]) {
        const count = data.length
        if (count <= 0) return this

        this.ensureCapacity(count)
        const dst = this.buffer
        const len = this.length
        for (let i = 0; i < count; i++) {
            dst[len + i] = data[i]
        }
        this.length = len + count
        return this
    }

    /** 追加一个独立 float（标量、padding、或外部计算出的值）。 */
    public pushFloat(value: number) {
        this.ensureCapacity(1)
        this.buffer[this.length++] = value
        return this
    }

    // ---------------------------------------------------------------- 兼容

    public pushVec2(v: vec2) {
        this.ensureCapacity(2)
        this.buffer[this.length++] = v[0];
        this.buffer[this.length++] = v[1];
        return this
    }

    public pushVec2s(...data: vec2[]) {
        const count = data.length
        if (count <= 0) return this

        this.ensureCapacity(count * 2)
        for (let i = 0; i < count; i++) {
            this.buffer[this.length++] = data[i][0]
            this.buffer[this.length++] = data[i][1]
        }
        return this
    }

    // ---------------------------------------------------------------- 栈池

    // /** 从 Vec2 栈池追加一个 vec2（2 float）。 */
    // public pushStackVec2(handle: FloatHandle) {
    //     return this.pushFrom(Vec2.pool, handle)
    // }

    // /** 从 Mat3 栈池追加一个 mat3（9 float，列主序）。 */
    // public pushStackMat3(handle: FloatHandle) {
    //     return this.pushFrom(Mat3.pool, handle)
    // }

    // /** 从 Color4 栈池追加一个 color4（4 float）。 */
    // public pushStackColor4(handle: FloatHandle) {
    //     return this.pushFrom(Color4.pool, handle)
    // }

    // /** 从栈池追加一个 quad（4 个 vec2 = 8 float）。 */
    // public pushStackQuad(handle: FloatHandle) {
    //     return this.pushFrom(Quad.pool, handle, Quad.floats)
    // }

    // /** 从栈池追加一个 rectangle（2 个 vec2 = 4 float）。 */
    // public pushStackRectangle(handle: FloatHandle) {
    //     return this.pushFrom(Rectangle.pool, handle, Rectangle.floats)
    // }

    // /** 从栈池追加一个 triangle（3 个 vec2 = 6 float）。 */
    // public pushStackTriangle(handle: FloatHandle) {
    //     return this.pushFrom(Triangle.pool, handle, Triangle.floats)
    // }

    // ---------------------------------------------------------------- 堆池

    // /** 从 Vec2 堆池追加一个 vec2。 */
    // public pushHeapVec2(handle: FloatHandle) {
    //     return this.pushFrom(Vec2H.pool, handle)
    // }

    // /** 从 Mat3 堆池追加一个 mat3。 */
    // public pushHeapMat3(handle: FloatHandle) {
    //     return this.pushFrom(Mat3H.pool, handle)
    // }

    // /** 从 Color4 堆池追加一个 color4。 */
    // public pushHeapColor4(handle: FloatHandle) {
    //     return this.pushFrom(Color4H.pool, handle)
    // }

    // /** 从堆池追加一个 quad。 */
    // public pushHeapQuad(handle: FloatHandle) {
    //     return this.pushFrom(QuadH.pool, handle, QuadH.floats)
    // }

    // /** 从堆池追加一个 rectangle。 */
    // public pushHeapRectangle(handle: FloatHandle) {
    //     return this.pushFrom(RectangleH.pool, handle, RectangleH.floats)
    // }

    // /** 从堆池追加一个 triangle。 */
    // public pushHeapTriangle(handle: FloatHandle) {
    //     return this.pushFrom(TriangleH.pool, handle, TriangleH.floats)
    // }

    // ---------------------------------------------------------------- 生命周期

    /** 当前写入的 float 数。 */
    public get used(): number {
        return this.length
    }

    /** 当前容量（诊断用）。 */
    public get allocated(): number {
        return this.capacity
    }

    /** 还能再写多少 float，不触发扩容。 */
    public get remaining(): number {
        return this.capacity - this.length
    }

    /** `used` 除以 `stride`，即可以喂给 `drawArrays` 的元素个数（向下取整）。 */
    public count(stride: number): number {
        return Math.floor(this.length / stride)
    }

    /** 只读视图：`[0, used)` 的有效数据。每次调用创建一个视图对象。 */
    public view(): Float32Array {
        return this.buffer.subarray(0, this.length)
    }

    /** 原始缓冲区（**不截断**，尾部是上一帧的残留）。需要自己调 `bufferSubData` 时用。 */
    public raw(): Float32Array {
        return this.buffer
    }

    /** 清空（下一帧/下一批之前调用），不释放底层内存。 */
    public reset(): void {
        this.length = 0
    }

    /** 记录当前水位，配合 `rewind` 用于"试探性写入失败回滚"。 */
    public mark(): number {
        return this.length
    }

    /** 回退到 `mark()` 位置；越界会被忽略。 */
    public rewind(m: number): void {
        if (m >= 0 && m <= this.length) {
            this.length = m
        }
    }

    // ---------------------------------------------------------------- WebGL 集成

    public uploadToBuffer(vertex: VertexBuffer, offset: number = 0, length: number = this.length) {
        vertex.setBufferData(this.buffer.subarray(offset, length))
    }


    /**
     * 整段上传到 `ARRAY_BUFFER`。
     *
     * 用 `subarray(0, used)` 上传"有效部分"，避免把尾部垃圾也传上去。
     * 调用后 `ARRAY_BUFFER` 仍绑定在 `glBuffer` 上（与框架其它 `bind` 后再 `bufferData` 的约定一致）。
     */
    // public uploadTo(
    //     gl: WebGL2RenderingContext,
    //     glBuffer: WebGLBuffer,
    //     usage: GLenum = gl.DYNAMIC_DRAW,
    // ): void {
    //     gl.bindBuffer(gl.ARRAY_BUFFER, glBuffer)
    //     gl.bufferData(gl.ARRAY_BUFFER, this.buffer.subarray(0, this.length), usage)
    // }

    /**
     * 增量上传：只把有效部分写到已存在的 buffer 的 `byteOffset` 处。
     * 容量不变时比 `uploadTo` 便宜（避免重新分配 GPU 侧存储）。
     */
    // public uploadSub(
    //     gl: WebGL2RenderingContext,
    //     glBuffer: WebGLBuffer,
    //     byteOffset: number = 0,
    // ): void {
    //     gl.bindBuffer(gl.ARRAY_BUFFER, glBuffer)
    //     gl.bufferSubData(gl.ARRAY_BUFFER, byteOffset, this.buffer.subarray(0, this.length))
    // }
}
