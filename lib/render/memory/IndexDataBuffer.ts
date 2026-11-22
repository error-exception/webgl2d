import type { IndexBuffer } from "../graphic/core/IndexBuffer";
import type { int } from "../../type";


export class IndexDataBuffer {

    private buffer: Uint32Array
    private capacity: int
    /** 已写入的 int 数（水位）。 */
    private length = 0

    constructor(initialCapacity: int = 1024) {
        if (!Number.isInteger(initialCapacity) || initialCapacity <= 0) {
            throw new RangeError(`DataBuffer: illegal initialCapacity ${initialCapacity}`)
        }
        this.capacity = initialCapacity
        this.buffer = new Uint32Array(initialCapacity)
    }

    // ---------------------------------------------------------------- 内部

    /** 保证还能再写入 `additional` 个 int；按 2 的幂次增长。 */
    private ensureCapacity(additional: int): void {
        const required = this.length + additional
        if (required <= this.capacity) return

        // 原实现 `while (newCapacity < required) newCapacity <<= 1` 在
        // initialCapacity 为 0 时死循环，且 int32 位移在 2^30 以上会溢出成负数。
        let newCapacity = this.capacity > 0 ? this.capacity : 16
        while (newCapacity < required) {
            newCapacity = Math.max(newCapacity * 2, required)
        }

        const newBuffer = new Uint32Array(newCapacity)
        newBuffer.set(this.buffer)
        this.buffer = newBuffer
        this.capacity = newCapacity
    }

    /**
     * refresh index buffer
     * @param base Index buffer start base, every element + base
     * @param count Int count
     */
    public sendQuad(base: int, count: int) {
        if (count <= 0) return this

        this.ensureCapacity(count)
        const dst = this.buffer, len = this.length

        // 追加写入：从 len 开始，否则第二次调用会把前面命令的索引整段覆盖
        for (let i = 0, j = 0; j < count; i += 4, j += 6) {
            dst[len + j + 0] = base + i
            dst[len + j + 1] = base + i + 1
            dst[len + j + 2] = base + i + 3
            dst[len + j + 3] = base + i + 3
            dst[len + j + 4] = base + i + 2
            dst[len + j + 5] = base + i
        }

        this.length = len + count
        return this
    }

    /** 当前写入的 int 数。 */
    public get used(): int {
        return this.length
    }

    /** 当前容量（诊断用）。 */
    public get allocated(): int {
        return this.capacity
    }

    /** 还能再写多少 int，不触发扩容。 */
    public get remaining(): int {
        return this.capacity - this.length
    }

    /** `used` 除以 `stride`，即可以喂给 `drawArrays` 的元素个数（向下取整）。 */
    public count(stride: int): int {
        return Math.floor(this.length / stride)
    }

    /** 只读视图：`[0, used)` 的有效数据。每次调用创建一个视图对象。 */
    public view(): Uint32Array {
        return this.buffer.subarray(0, this.length)
    }

    /** 原始缓冲区（**不截断**，尾部是上一帧的残留）。需要自己调 `bufferSubData` 时用。 */
    public raw(): Uint32Array {
        return this.buffer
    }

    /** 清空（下一帧/下一批之前调用），不释放底层内存。 */
    public reset(): void {
        this.length = 0
    }

    /** 记录当前水位，配合 `rewind` 用于"试探性写入失败回滚"。 */
    public mark(): int {
        return this.length
    }

    /** 回退到 `mark()` 位置；越界会被忽略。 */
    public rewind(m: int): void {
        if (m >= 0 && m <= this.length) {
            this.length = m
        }
    }

    public uploadToBuffer(vertex: IndexBuffer, offset: int = 0, length: int = this.length) {
        vertex.bufferData(this.buffer.subarray(offset, length))
    }
}
