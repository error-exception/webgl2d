import {assertHandleRange, type FloatHandle, type FloatPool} from "./FloatPool";

/** 兼容既有名字：free 池的句柄就是一个槽位下标。 */
export type FreePoolHandle = FloatHandle

/**
 * 链表式（free-list）分配器：用于"跨帧存活、逐个释放"的值。
 *
 * 与栈池的区别：
 * - 释放顺序任意（栈池只能 LIFO 回退）。
 * - 支持**连续多槽**分配（`allocRun`），所以一个 Quad（4 个 vec2 = 8 float）
 *   可以像单个 vec2 一样放在同一个 Arena 里。
 *
 * 实现：
 * - `used: Uint8Array` 位图记录每个槽位的占用情况，用来检测重复释放 / 野句柄。
 * - `freeRanges` 按 start 升序存放互不相邻的空闲区间 `[start, end)`；释放后立即与左右邻居合并。
 * - 区间末端贴住高水位时立即回退高水位（`shrinkTail`），因此"先全部分配再全部释放"的
 *   使用模式下 `highWater` 会回到 0，不会长期占着尾部的空洞。
 *
 * 早先的实现用 `Int32Array` 当 LIFO 空闲栈，没有溢出保护、没有重复释放检测、
 * 越界释放直接静默 return、OOM 返回 -1（句柄 -1 写进 TypedArray 会被静默丢弃）。
 * 这里改成 OOM 抛错 + `tryAlloc` 显式返回 -1，让失败可被观察到。
 */
export class FloatFreePool implements FloatPool {

    /** 底层存储，长度 = capacity * stride。 */
    public readonly buffer: Float32Array

    private readonly slotStride: number
    private readonly slotCapacity: number
    /** 1 = 已分配，0 = 空闲。 */
    private readonly used: Uint8Array
    /** 扁平存放空闲区间：`[start0, end0, start1, end1, …]`，按 start 升序且互不相邻。 */
    private readonly freeRanges: number[] = []
    /** 从未分配过的上界：bump 分配从这里开始。 */
    private highWater = 0

    constructor(stride: number, capacity: number) {
        if (!Number.isInteger(stride) || stride <= 0) {
            throw new RangeError(`FloatFreePool: illegal stride ${stride}`)
        }
        if (!Number.isInteger(capacity) || capacity <= 0) {
            throw new RangeError(`FloatFreePool: illegal capacity ${capacity}`)
        }
        this.slotStride = stride
        this.slotCapacity = capacity
        this.buffer = new Float32Array(stride * capacity)
        this.used = new Uint8Array(capacity)
    }

    public get f32(): Float32Array {
        return this.buffer
    }

    public get stride(): number {
        return this.slotStride
    }

    public get capacity(): number {
        return this.slotCapacity
    }

    /** 曾经分配到的上界（诊断用）。 */
    public get allocated(): number {
        return this.highWater
    }

    /** 当前空闲槽位数（包含从未分配过的部分）。 */
    public get freeSlots(): number {
        let free = this.slotCapacity - this.highWater
        const ranges = this.freeRanges
        for (let i = 0; i < ranges.length; i += 2) {
            free += ranges[i + 1] - ranges[i]
        }
        return free
    }

    /** 当前已占用槽位数。 */
    public get usedSlots(): number {
        return this.slotCapacity - this.freeSlots
    }

    /** 分配 1 个槽位；空间不足抛 `RangeError`。 */
    public alloc(): FloatHandle {
        return this.allocRun(1)
    }

    /** 分配 `count` 个连续槽位；空间不足抛 `RangeError`。 */
    public allocRun(count: number): FloatHandle {
        const handle = this.tryAllocRun(count)
        if (handle < 0) {
            throw new RangeError(
                `FloatFreePool out of memory: need ${count} slots, free ${this.freeSlots}, capacity ${this.slotCapacity}, stride ${this.slotStride}`,
            )
        }
        return handle
    }

    /**
     * 非抛错版本：成功返回句柄，失败返回 `-1`。
     * 适合"可选缓存"这类分配失败可以降级的场景。
     */
    public tryAllocRun(count: number): FloatHandle {
        if (!Number.isInteger(count) || count <= 0) {
            throw new RangeError(`FloatFreePool: illegal run length ${count}`)
        }

        // 1) first-fit 复用空闲区间
        const ranges = this.freeRanges
        for (let i = 0; i < ranges.length; i += 2) {
            const start = ranges[i]
            const end = ranges[i + 1]
            if (end - start >= count) {
                if (end - start === count) {
                    ranges.splice(i, 2)
                } else {
                    ranges[i] = start + count
                }
                this.setUsed(start, count, 1)
                return start
            }
        }

        // 2) 从高水位 bump
        const handle = this.highWater
        if (handle + count > this.slotCapacity) {
            return -1
        }
        this.highWater = handle + count
        this.setUsed(handle, count, 1)
        return handle
    }

    /** 释放 1 个槽位。重复释放 / 野句柄会抛错。 */
    public free(handle: FloatHandle): void {
        this.freeRun(handle, 1)
    }

    /** 释放 `count` 个连续槽位（必须与 `allocRun` 的 count 一致）。 */
    public freeRun(handle: FloatHandle, count: number): void {
        assertHandleRange(this, handle, count)
        if (handle + count > this.highWater) {
            throw new RangeError(
                `FloatFreePool: handle ${handle}+${count} was never allocated (highWater ${this.highWater})`,
            )
        }
        for (let i = handle; i < handle + count; i++) {
            if (this.used[i] === 0) {
                throw new Error(
                    `FloatFreePool: double free at slot ${i} (run ${handle}+${count})`,
                )
            }
        }
        this.setUsed(handle, count, 0)
        this.insertRange(handle, handle + count)
        this.shrinkTail()
    }

    /** 清空整个池（作废所有句柄），底层内存保留。 */
    public reset(): void {
        this.freeRanges.length = 0
        this.highWater = 0
        this.used.fill(0)
    }

    /** 句柄是否处于已分配状态（调试断言用）。 */
    public owns(handle: FloatHandle, count: number = 1): boolean {
        if (!Number.isInteger(handle) || handle < 0 || handle + count > this.highWater) {
            return false
        }
        for (let i = handle; i < handle + count; i++) {
            if (this.used[i] === 0) return false
        }
        return true
    }

    /** 调试断言：句柄必须处于已分配状态，否则抛错。 */
    public assertOwns(handle: FloatHandle, count: number = 1): void {
        assertHandleRange(this, handle, count)
        if (!this.owns(handle, count)) {
            throw new RangeError(`FloatFreePool: handle ${handle}+${count} is not allocated`)
        }
    }

    private setUsed(start: number, count: number, value: 0 | 1): void {
        this.used.fill(value, start, start + count)
    }

    /** 把 `[start, end)` 插入有序空闲区间表，并与左右相邻区间合并。 */
    private insertRange(start: number, end: number): void {
        const ranges = this.freeRanges
        let i = 0
        while (i < ranges.length && ranges[i] < start) {
            i += 2
        }
        // 与左邻居相邻 → 吞并左邻居
        if (i > 0 && ranges[i - 1] === start) {
            start = ranges[i - 2]
            ranges.splice(i - 2, 2)
            i -= 2
        }
        // 与右邻居相邻 → 吞并右邻居
        if (i < ranges.length && ranges[i] === end) {
            end = ranges[i + 1]
            ranges.splice(i, 2)
        }
        ranges.splice(i, 0, start, end)
    }

    /** 空闲区间贴住高水位时回退高水位，避免尾部长期留洞。 */
    private shrinkTail(): void {
        const ranges = this.freeRanges
        while (ranges.length > 0) {
            const last = ranges.length - 2
            if (ranges[last + 1] !== this.highWater) return
            this.highWater = ranges[last]
            ranges.length = last
        }
    }
}
