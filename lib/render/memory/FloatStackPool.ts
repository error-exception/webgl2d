import {assertHandleRange, type FloatHandle, type FloatPool} from "./FloatPool";

/**
 * 栈式（arena / bump）分配器：用于"临时值"。
 *
 * 语义：
 * - `alloc()` / `allocRun(n)` 从栈顶向上推进，返回槽位句柄。
 * - `mark()` 记下当前水位，`resetTo(m)` 回退（必须以后进先出的顺序回退）。
 * - 回退只移动水位，不清零数据：下次 `alloc` 复用的槽位是"脏"的，调用方**必须先写再用**。
 *
 * 这个池不持有任何 `Vec2` / `Mat3` 的引用。早先文件末尾有两行模块级
 * `Vec2.of(...)`，既在 import 时从池里永久吃掉两个槽位，又制造了
 * `Vec2 ↔ FloatStackPool` 的循环导入（循环导入会把模块初始化顺序变成隐式契约），已删除。
 */
export class FloatStackPool implements FloatPool {

    /** 底层存储，长度 = capacity * stride。保留 `buffer` 这个名字以兼容既有引用。 */
    public readonly buffer: Float32Array

    private readonly slotStride: number
    private readonly slotCapacity: number
    private top = 0

    constructor(stride: number, capacity: number) {
        if (!Number.isInteger(stride) || stride <= 0) {
            throw new RangeError(`FloatStackPool: illegal stride ${stride}`)
        }
        if (!Number.isInteger(capacity) || capacity <= 0) {
            throw new RangeError(`FloatStackPool: illegal capacity ${capacity}`)
        }
        this.slotStride = stride
        this.slotCapacity = capacity
        this.buffer = new Float32Array(stride * capacity)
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

    /** 已分配（栈顶）槽位数。 */
    public get used(): number {
        return this.top
    }

    /** 剩余可分配槽位数。 */
    public get remaining(): number {
        return this.slotCapacity - this.top
    }

    public get isFull(): boolean {
        return this.top >= this.slotCapacity
    }

    public alloc(): FloatHandle {
        return this.allocRun(1)
    }

    public allocRun(count: number): FloatHandle {
        if (!Number.isInteger(count) || count <= 0) {
            throw new RangeError(`FloatStackPool: illegal run length ${count}`)
        }
        const handle = this.top
        if (handle + count > this.slotCapacity) {
            throw new RangeError(
                `FloatStackPool overflow: need ${count}, used ${this.top}, capacity ${this.slotCapacity}, stride ${this.slotStride}`,
            )
        }
        this.top = handle + count
        return handle
    }

    /** 记录当前水位，配合 `resetTo` 实现作用域式释放。 */
    public mark(): number {
        return this.top
    }

    /** 回退到 `mark()` 记录的位置；m 越界（> top）或为负时忽略，不抛错。 */
    public resetTo(m: number): void {
        if (m >= 0 && m <= this.top) {
            this.top = m
        }
    }

    /** 清空整个池（作废所有句柄）。 */
    public reset(): void {
        this.top = 0
    }

    /** 句柄是否仍落在已分配区间内。 */
    public owns(handle: FloatHandle, count: number = 1): boolean {
        return Number.isInteger(handle) && handle >= 0 && handle + count <= this.top
    }

    /** 调试断言：句柄必须仍然有效，否则抛 `RangeError`。 */
    public assertOwns(handle: FloatHandle, count: number = 1): void {
        assertHandleRange(this, handle, count)
        if (!this.owns(handle, count)) {
            throw new RangeError(
                `FloatStackPool: handle ${handle}+${count} is not alive (top ${this.top})`,
            )
        }
    }
}
