/**
 * 池化浮点存储的公共契约。
 *
 * 设计要点：
 * - 所有句柄都是"槽位下标"，不是对象引用。槽位宽 `stride` 个 float，连续存放，
 *   因此 `f32` 是一块 SoA（Structure of Arrays）Arena，可以直接整段上传 GPU。
 * - 句柄本身不带归属信息：拿 stack 池的句柄去 heap 池取值不会报错，只会得到错误数据。
 *   跨层拷贝请使用各 Ops 提供的 `copyFrom(out, srcF32, srcHandle)`。
 * - Arena 可以被重置（stack 的 `resetTo` / free 池的 `reset`），重置会作废期间的句柄，
 *   因此句柄的生命周期必须严格嵌套。
 */

/** 槽位下标。`handle * stride` 即该槽位在 `f32` 中的起始 float 下标。 */
export type FloatHandle = number

/** 一个 stride 固定、可分配的浮点 Arena 视图。 */
export interface FloatPool {
    /** 底层存储，长度 = `capacity * stride`。 */
    readonly f32: Float32Array
    /** 每个槽位的 float 数（vec2 = 2，mat3 = 9，color4 = 4 …）。 */
    readonly stride: number
    /** 槽位总数。 */
    readonly capacity: number
    /**
     * 分配 `count` 个连续槽位，返回第一个槽位的句柄。
     * 空间不足时抛 `RangeError`（不做静默降级，避免"分配失败 → 写入被悄悄丢弃"）。
     */
    allocRun(count: number): FloatHandle
    /**
     * 句柄是否处于"已分配且未作废"状态。
     *
     * 注意：这与"句柄落在 capacity 内"不是一回事。Arena 是定长的，一个从未分配过的
     * 句柄同样落在 capacity 内，读出来是 0 或上一位使用者的残留值。上传顶点前用它校验，
     * 可以把"用了已释放的句柄"从静默的画错变成显式的报错。
     */
    owns(handle: FloatHandle, count?: number): boolean
}

/**
 * 校验句柄区间的合法性。
 *
 * 只在分配/释放这类低频路径上调用；逐顶点的算术函数不做运行时校验
 * （TypedArray 越界写是静默丢弃、越界读是 undefined→NaN，前置校验的成本不划算），
 * 但所有算术函数的文档都写明"句柄必须由同一 Arena 分配且未作废"。
 */
export function assertHandleRange(pool: FloatPool, handle: FloatHandle, count: number = 1): void {
    if (!Number.isInteger(handle) || handle < 0) {
        throw new RangeError(`FloatPool: illegal handle ${handle}`)
    }
    if (!Number.isInteger(count) || count <= 0) {
        throw new RangeError(`FloatPool: illegal run length ${count}`)
    }
    if (handle + count > pool.capacity) {
        throw new RangeError(
            `FloatPool: handle ${handle}+${count} out of capacity ${pool.capacity} (stride ${pool.stride})`,
        )
    }
}
