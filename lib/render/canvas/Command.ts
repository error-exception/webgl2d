import type { Blend } from "../Blend";
import type { Texture } from "../graphic/core/Texture";
import type { ShaderWrapper } from "../graphic/shader/ShaderWrapper";
import type { UniformWrapper } from "../graphic/uniform/UniformWrapper";
import type { Nullable, int } from "../../type";

export enum PrimitiveType {
    Quad,
    Triangle
}

/**
 * 帧命令类型。
 *
 * 绘制命令与模板掩码的状态切换排在同一条有序队列里，由 `Canvas.nativeDraw`
 * 按登记顺序执行；因此掩码的状态切换也能随绘制一起推迟到帧末，
 * 而不是在登记时就立即作用到 GL 上。
 */
export enum CommandOp {
    Draw,
    MaskBegin,
    MaskEnd,
    MaskDisable
}

export class DrawCommand {

    /** 判别字段，供 `FrameCommand` 联合类型收窄 */
    public readonly op = CommandOp.Draw

    constructor(
        public shader: ShaderWrapper,
        public texture: Nullable<Texture>,
        public blend: Blend,
        public primitiveType: PrimitiveType,
        /**
         * 起始顶点在所属顶点流中的**顶点索引**（不是字节偏移，也不是 float 下标）
         */
        public offset: int,
        /**
         * 顶点数量：quad 固定为 4，三角形固定为 3
         */
        public count: int,
        public uniform: UniformWrapper
    ) {}

    public clone(): DrawCommand {
        return new DrawCommand(
            this.shader,
            this.texture,
            this.blend,
            this.primitiveType,
            this.offset,
            this.count,
            this.uniform
        )
    }

    public sameCommand(o: DrawCommand) {
        return this.shader === o.shader &&
            this.texture === o.texture &&
            this.blend === o.blend &&
            this.primitiveType === o.primitiveType &&
            this.uniform.sameUniform(o.uniform)
    }
}

/**
 * 模板掩码的状态切换命令，不携带几何数据。
 *
 * 实例由 `CommandBuffer` 复用，每帧不产生新对象；具体写入哪个模板值
 * 由 `Canvas.nativeDraw` 在执行时按当前掩码层数决定。
 */
export class MaskCommand {

    constructor(public readonly op: MaskCommandOp) {}
}

/** 掩码命令可能出现的三种类型；用字面量联合是为了让 FrameCommand 能按 op 收窄 */
export type MaskCommandOp = CommandOp.MaskBegin | CommandOp.MaskEnd | CommandOp.MaskDisable

export type FrameCommand = DrawCommand | MaskCommand
