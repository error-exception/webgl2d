import { CommandOp, DrawCommand, MaskCommand, type FrameCommand, type MaskCommandOp } from "./Command"

/**
 * 一帧之内登记的命令队列。
 *
 * 队列里同时存放绘制命令与掩码状态切换命令，`Canvas.nativeDraw` 按顺序执行。
 * 相邻且状态完全相同的绘制命令会合并成一条（只累加顶点数量），
 * 这样同一 shader / 纹理 / uniform 的连续图元只需要一次 draw call。
 */
export class CommandBuffer {

    private buffer: FrameCommand[] = []
    private cursor = 0

    // 掩码命令是纯标记，实例复用，避免每帧产生垃圾
    private readonly maskBeginCommand = new MaskCommand(CommandOp.MaskBegin)
    private readonly maskEndCommand = new MaskCommand(CommandOp.MaskEnd)
    private readonly maskDisableCommand = new MaskCommand(CommandOp.MaskDisable)

    public reset() {
        this.cursor = 0
    }

    public commands(): FrameCommand[] {
        return this.buffer
    }

    public count() {
        return this.cursor
    }

    /**
     * 登记一条绘制命令。
     *
     * 合并只发生在「上一条已登记的命令」之间：`buffer[cursor]` 指向的是下一个空位，
     * 上一帧可能在那里留下残留对象，不能拿来比较。
     */
    public push(command: DrawCommand, forceNew: boolean = false) {
        const previous = this.cursor > 0 ? this.buffer[this.cursor - 1] : undefined

        if (previous !== undefined &&
            previous.op === CommandOp.Draw &&
            previous.sameCommand(command) &&
            !forceNew) {
            previous.count += command.count
            return
        }

        this.append(command)
    }

    /** 登记一条掩码状态切换命令；掩码命令从不与相邻命令合并。 */
    public pushMask(op: MaskCommandOp) {
        if (op === CommandOp.MaskBegin) {
            this.append(this.maskBeginCommand)
        } else if (op === CommandOp.MaskEnd) {
            this.append(this.maskEndCommand)
        } else if (op === CommandOp.MaskDisable) {
            this.append(this.maskDisableCommand)
        }
    }

    private append(command: FrameCommand) {
        if (this.cursor < this.buffer.length) {
            this.buffer[this.cursor++] = command
        } else {
            this.buffer.push(command)
            this.cursor++
        }
    }
}
