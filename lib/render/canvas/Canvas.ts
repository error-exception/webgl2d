import type { Nullable, int } from "../../type";
import { Binds } from "../Binds";
import { Blend } from "../Blend";
import { type Color4 } from "../Color";
import type { Disposable } from "../graphic/core/Disposable";
import { IndexBuffer } from "../graphic/core/IndexBuffer";
import { Texture } from "../graphic/core/Texture";
import { VertexBuffer } from "../graphic/core/VertexBuffer";
import { matrix3 } from '../graphic/matrix/mat3';
import type { mat3 } from "../graphic/matrix/types";
import { vector2 } from "../graphic/matrix/vec2";
import type { ShaderWrapper } from "../graphic/shader/ShaderWrapper";
import { quad, type Quad4 } from "../graphic/shape/Quad";
import { type Triangle3 } from "../graphic/shape/Triangle";
import { TextureRegion } from "../graphic/texture/TextureAtlas";
import { Textures } from "../graphic/texture/Textures";
import { UniformCache } from "../graphic/uniform/UniformCache";
import { IndexDataBuffer } from "../memory/IndexDataBuffer";
import type { WebGLRenderer } from "../WebGLRenderer";
import { CommandOp, PrimitiveType } from "./Command";
import { CommandBuffer } from "./CommandBuffer";
import { CommandCache } from "./CommandCache";
import { DrawState } from "./DrawState";
import { VertexStream } from "./VertexStream";

/**
 * A WebGL-based canvas for 2D rendering with transformation support.
 * Provides methods for drawing shapes, textures, and managing rendering state.
 *
 * 绘制分两步：
 * 1. 绘制方法只把顶点写进「对应布局的顶点流」，并登记一条命令，不触碰 GL；
 * 2. 帧末由 `nativeDraw` 统一上传顶点/索引、按命令顺序执行 draw call 与掩码切换。
 *
 * 顶点数据始终写进同一张 VBO：不同布局各占一段连续区域，
 * 绘制时把区域的字节基址作为属性指针偏移传给 VAO，因此索引可以从 0 编号。
 */
export class Canvas implements Disposable {

    private stateStack: DrawState[] = []
    /** 保存过的状态对象池，避免每帧 save/restore 反复分配 */
    private stateDepth = 0
    private statePool: DrawState[] = []
    private vertexBuffer: VertexBuffer
    private vertexCapacityBytes = 0
    private indexBuffer: IndexBuffer
    private indexCapacityBytes = 0

    public currentState: DrawState = new DrawState()
    public texture: Nullable<Texture> = null

    /** 按顶点布局（shader）划分的顶点流 */
    private streams = new Map<ShaderWrapper, VertexStream>()
    /** 与 streams 同序的数组视图；逐帧遍历时用下标而不是 Map 迭代器，避免产生临时对象 */
    private streamList: VertexStream[] = []
    public commands = new CommandBuffer()
    public indexDataBuffer = new IndexDataBuffer()
    /** 每条绘制命令在索引缓冲中的起始元素下标，-1 表示该命令不使用索引 */
    private indexStarts: int[] = []

    constructor(public renderer: WebGLRenderer) {
        const gl = this.renderer.gl
        this.vertexBuffer = new VertexBuffer(gl, null, gl.DYNAMIC_DRAW)
        this.indexBuffer = new IndexBuffer(gl, null, gl.STREAM_DRAW)
        this.resetMaskState()
    }

    // ════════════════════════════════════════════ 顶点流

    /**
     * 取得某个 shader 对应的顶点流，不存在时创建。
     *
     * 以 shader 作为键而不是以 stride 作为键：属性布局由 shader 唯一决定，
     * 两个 stride 相同但属性含义不同的 shader 不应该共用区域。
     */
    public streamOf(shader: ShaderWrapper): VertexStream {
        let stream = this.streams.get(shader)
        if (!stream) {
            stream = new VertexStream()
            this.streams.set(shader, stream)
            this.streamList.push(stream)
        }
        return stream
    }

    // ════════════════════════════════════════════ 状态栈

    /**
     * 设置当前 shader，之后登记的命令都会使用它。
     *
     * 只影响后续命令：绘制命令在登记时就把当时的 shader 记下来了。
     * 需要临时切换时用 `save()` / `restore()` 成对包住，避免状态泄漏到后续绘制。
     */
    public useShader(shader: ShaderWrapper) {
        this.currentState.shader = shader
    }

    /**
     * @deprecated 顶点缓冲由 `Canvas` 统一管理，绘制方法不再读取该状态。
     * 保留是为了兼容旧调用方，不产生任何效果。
     */
    // public useVertexBuffer(buffer: BasicVertexBuffer) {
    //     this.currentState.vertexBuffer = buffer
    // }

    /**
     * 保存当前绘制状态。
     *
     * 状态对象来自对象池，正常帧内不再分配新对象；
     * 每帧的保存/恢复次数与视图数量同阶，这里必须避免产生垃圾。
     */
    public save() {
        const state = this.statePool.pop() ?? new DrawState()
        state.copyFrom(this.currentState)

        const depth = this.stateDepth
        if (depth < this.stateStack.length) {
            this.stateStack[depth] = state
        } else {
            this.stateStack.push(state)
        }
        this.stateDepth = depth + 1
    }

    public restore() {
        if (this.stateDepth === 0) {
            console.warn("Canvas.restore(): No saved state to restore")
            return
        }

        const depth = this.stateDepth - 1
        const state = this.stateStack[depth]
        this.stateDepth = depth

        // 交换而不是拷贝：被换下来的对象回到池里，供下一次 save 复用
        const previous = this.currentState
        this.currentState = state
        this.statePool.push(previous)
        this.extra = null
    }

    public reset() {
        this.currentState.reset()
        this.stateDepth = 0
        this.stateStack.length = 0
        this.texture = null
        this.extra = null
        this.commands.reset()

        const streamList = this.streamList
        for (let i = 0; i < streamList.length; i++) {
            streamList[i].reset()
        }

        UniformCache.reset()
        CommandCache.reset()
        this.resetMaskState()
    }

    public getCurrentShader() {
        return this.currentState.shader
    }

    // public getCurrentVertexBuffer() {
    //     return this.currentState.vertexBuffer
    // }

    public setGlobalAlpha(a: number) {
        this.currentState.globalAlpha *= a
    }

    public setColor(color: Color4) {
        this.currentState.fillColor = color
    }

    public setBlend(blend: Blend) {
        this.currentState.blend = blend
    }

    public extra: Nullable<Record<string, any>> = null

    public setExtra(extra: Record<string, any>) {
        this.extra = extra
    }

    public setMatrix3(matrix: mat3) {
        matrix3.copy(this.currentState.worldMatrix, matrix)
    }

    // ════════════════════════════════════════════ 绘制

    private tempVector2s = [vector2.create(), vector2.create(), vector2.create(), vector2.create()]
    /** `drawTexturePart` 的临时 UV，避免每次调用分配 4 个数组 */
    private tempTexcoord2s = [vector2.create(), vector2.create(), vector2.create(), vector2.create()]

    public drawTriangle(triangle: Triangle3) {
        const { worldMatrix, shader } = this.currentState,
            { angle1, angle2, angle3 } = triangle

        const tempVector2s = this.tempVector2s,
            a = tempVector2s[0], b = tempVector2s[1], c = tempVector2s[2]

        vector2.transformMat3(a, angle1, worldMatrix)
        vector2.transformMat3(b, angle2, worldMatrix)
        vector2.transformMat3(c, angle3, worldMatrix)

        // 三角形没有 UV 来源，取纯色区域；否则会沿用上一条 quad 的纹理
        this.texture = Textures.Solid

        shader.addAction.addVertex(this, a, b, c)
    }

    public drawQuad(quad: Quad4, texture: Texture = Textures.Solid) {

        const { worldMatrix, shader } = this.currentState,
            { topLeft, topRight, bottomLeft, bottomRight } = quad

        const tempVector2s = this.tempVector2s,
            a = tempVector2s[0],
            b = tempVector2s[1],
            c = tempVector2s[2],
            d = tempVector2s[3]

        vector2.transformMat3(a, topLeft, worldMatrix)
        vector2.transformMat3(b, topRight, worldMatrix)
        vector2.transformMat3(c, bottomLeft, worldMatrix)
        vector2.transformMat3(d, bottomRight, worldMatrix)

        this.texture = texture
        shader.addAction.addVertex(this, a, b, c, d)
    }

    public drawTextureAtlas(textureRegin: TextureRegion, x: number, y: number, width: number, height: number) {
        const { texTopLeft, texBottomRight } = textureRegin
        this.drawTexturePart(
            textureRegin.texture,
            x, y, width, height,
            texTopLeft[0], texTopLeft[1], texBottomRight[0] - texTopLeft[0], texBottomRight[1] - texTopLeft[1]
        )
    }

    /**
     * 用纯色填充一块矩形。
     *
     * 不另建 1x1 白图，而是取 `WhiteRound` 中央的不透明区域：
     * 与圆角矩形共用同一个纹理对象，同色相邻命令才能合并。
     */
    public drawRect(x: number, y: number, width: number, height: number) {
        const uv = Textures.SOLID_UV
        this.drawTexturePart(Textures.Solid, x, y, width, height, uv.x, uv.y, uv.width, uv.height)
    }

    public drawRoundRect(
        x: number,
        y: number,
        width: number,
        height: number,
        radius: number
    ) {
        const texture = Textures.WhiteRound
        // 四个圆角
        this.drawTexturePart(texture, x, y, radius, radius,
            0, 0, 0.5, 0.5
        )
        this.drawTexturePart(texture, x + width - radius, y, radius, radius,
            0.5, 0, 0.5, 0.5
        )
        this.drawTexturePart(texture, x + width - radius, y + height - radius, radius, radius,
            0.5, 0.5, 0.5, 0.5
        )
        this.drawTexturePart(texture, x, y + height - radius, radius, radius,
            0, 0.5, 0.5, 0.5
        )
        // 中间十字：横向贯穿 + 左右两条竖条
        this.drawTexturePart(texture, x + radius, y, width - radius * 2, height,
            0.5, 0.5, 0, 0
        )
        this.drawTexturePart(texture, x, y + radius, radius, height - radius * 2,
            0.5, 0.5, 0, 0
        )
        this.drawTexturePart(texture, x + width - radius, y + radius, radius, height - radius * 2,
            0.5, 0.5, 0, 0
        )
    }

    private tempQuad = quad.create()

    public drawTexture(texture: Texture, x: number, y: number, width: number, height: number) {
        const quad = this.tempQuad
        vector2.set(quad.topLeft, x, y)
        vector2.set(quad.topRight, x + width, y)
        vector2.set(quad.bottomLeft, x, y + height)
        vector2.set(quad.bottomRight, x + width, y + height)
        this.drawQuad(quad, texture)
    }

    /**
     * Draw a part of a texture on the canvas.
     * @param texture The texture to draw.
     * @param x The x position of the texture on the canvas.
     * @param y The y position of the texture on the canvas.
     * @param width The width of the texture on the canvas.
     * @param height The height of the texture on the canvas.
     * @param texX The offset of the texture on the x axis.
     * @param texY The offset of the texture on the y axis.
     * @param texWidth The width of the texture on the x axis.
     * @param texHeight The height of the texture on the y axis.
     */
    public drawTexturePart(
        texture: Texture,
        x: number, y: number,
        width: number, height: number,
        texX: number, texY: number,
        texWidth: number, texHeight: number
    ) {
        const quad = this.tempQuad
        vector2.set(quad.topLeft, x, y)
        vector2.set(quad.topRight, x + width, y)
        vector2.set(quad.bottomLeft, x, y + height)
        vector2.set(quad.bottomRight, x + width, y + height)

        const { worldMatrix, shader } = this.currentState,
            { topLeft, topRight, bottomLeft, bottomRight } = quad

        const tempVector2s = this.tempVector2s,
            a = tempVector2s[0], b = tempVector2s[1], c = tempVector2s[2], d = tempVector2s[3]

        const tempTexcoord2s = this.tempTexcoord2s,
            texA = tempTexcoord2s[0], texB = tempTexcoord2s[1],
            texC = tempTexcoord2s[2], texD = tempTexcoord2s[3]

        vector2.set(texA, texX, texY)
        vector2.set(texB, texX + texWidth, texY)
        vector2.set(texC, texX, texY + texHeight)
        vector2.set(texD, texX + texWidth, texY + texHeight)

        vector2.transformMat3(a, topLeft, worldMatrix)
        vector2.transformMat3(b, topRight, worldMatrix)
        vector2.transformMat3(c, bottomLeft, worldMatrix)
        vector2.transformMat3(d, bottomRight, worldMatrix)

        this.texture = texture

        shader.addAction.addVertex(this, a, texA, b, texB, c, texC, d, texD)
    }

    // ════════════════════════════════════════════ 模板掩码

    /**
     * @deprecated 模板测试改由 `beginMask` 在执行时开启，本方法不再改变任何状态。
     */
    public enableMask() {
    }

    /**
     * 开始绘制掩码形状：关闭颜色写入，把形状写入模板缓冲。
     *
     * 掩码形状必须使用 `Shaders.Mask` 绘制，且只使用本 Canvas 的纹理绘制方法；
     * 形状的 alpha 小于 0.1 的像素会被丢弃，因此圆角矩形天然带抗锯齿边界。
     */
    public beginMask() {
        this.commands.pushMask(CommandOp.MaskBegin)
    }

    /**
     * 掩码形状绘制完成：恢复颜色写入，后续绘制只保留模板值等于当前层数的像素。
     */
    public endMask() {
        this.commands.pushMask(CommandOp.MaskEnd)
    }

    /**
     * 结束当前层掩码。嵌套时回到上一层掩码的裁剪范围。
     */
    public disableMask() {
        this.commands.pushMask(CommandOp.MaskDisable)
    }

    /**
     * 把模板状态恢复成「未启用」。
     *
     * 每帧开始时调用一次，避免上一帧中途退出（异常、提前 return）把掩码状态漏到下一帧。
     */
    private resetMaskState() {
        const gl = this.renderer.gl
        gl.disable(gl.STENCIL_TEST)
        gl.colorMask(true, true, true, true)
        gl.stencilMask(0xFF)
        gl.stencilFunc(gl.ALWAYS, 0, 0xFF)
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
    }

    private applyMaskBegin(gl: WebGL2RenderingContext, depth: number) {
        if (depth === 1) {
            gl.enable(gl.STENCIL_TEST)
            gl.stencilMask(0xFF)
            gl.clear(gl.STENCIL_BUFFER_BIT)
        }
        gl.colorMask(false, false, false, false)
        gl.stencilMask(0xFF)
        // 第一层总是通过；嵌套时只在上一层掩码内部写入，避免覆盖外层形状。
        // 写入值用 INCR 而不是 REPLACE：REPLACE 写的是 ref，而 ref 在这里是「父层掩码值」，
        // 嵌套时会写成父层的值；INCR 恰好得到 depth。
        gl.stencilFunc(depth === 1 ? gl.ALWAYS : gl.EQUAL, depth - 1, 0xFF)
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR)
    }

    private applyMaskEnd(gl: WebGL2RenderingContext, depth: number) {
        gl.colorMask(true, true, true, true)
        gl.stencilFunc(gl.EQUAL, depth, 0xFF)
        // 掩码内部的内容不应该再改写模板，否则嵌套层会被上层内容污染
        gl.stencilMask(0x00)
    }

    private applyMaskDisable(gl: WebGL2RenderingContext, depth: number) {
        if (depth <= 1) {
            gl.disable(gl.STENCIL_TEST)
            gl.stencilMask(0xFF)
            gl.stencilFunc(gl.ALWAYS, 0, 0xFF)
            gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
            return
        }
        gl.stencilFunc(gl.EQUAL, depth - 1, 0xFF)
    }

    // ════════════════════════════════════════════ 提交

    /**
     * 提交本帧登记的的命令。
     *
     * 步骤：
     * 1. 按布局给每条顶点流分配 VBO 区域，并整段写入共享 VBO（只在扩容时重新分配存储）；
     * 2. 按命令顺序把 quad 索引追加进索引缓冲（每条命令一段，基址是区域内的顶点索引）；
     * 3. 按顺序执行命令：掩码状态切换 + draw call。
     */
    public nativeDraw() {
        if (this.commands.count() === 0) return

        Binds.pushVertexBuffer(this.vertexBuffer)
        this.uploadStreams()
        this.buildIndexData()
        this.drawCommands()
        Binds.popVertexBuffer()
    }

    /**
     * 把每条顶点流写进共享 VBO 的连续区域。
     *
     * 各区域起点按 16 字节对齐：顶点属性偏移本身不要求对齐，但对齐后
     * 在调试工具里更好读，也避免将来引入 ubyte 属性时踩坑。
     */
    private uploadStreams() {
        const streamList = this.streamList
        const streamCount = streamList.length

        let totalFloats = 0
        for (let i = 0; i < streamCount; i++) {
            const stream = streamList[i]
            stream.baseFloat = totalFloats
            totalFloats += stream.floatCount
            const remainder = totalFloats & 3
            if (remainder !== 0) totalFloats += 4 - remainder
        }

        if (totalFloats === 0) return

        this.ensureVertexCapacity(totalFloats * 4)
        // orphan：丢弃上一帧的存储，避免 bufferSubData 与上一帧仍在读的 draw 同步等待
        // （驱动会因此插入一次 GPU stall，偶发错过 vsync 就表现为画面闪回上一帧）
        this.vertexBuffer.reserve(this.vertexCapacityBytes)

        for (let i = 0; i < streamCount; i++) {
            const stream = streamList[i]
            if (stream.floatCount === 0) continue
            this.vertexBuffer.setBufferSubData(stream.data.view(), stream.baseFloat * 4)
        }
    }

    private ensureVertexCapacity(byteLength: number) {
        if (byteLength <= this.vertexCapacityBytes) return

        let capacity = this.vertexCapacityBytes > 0 ? this.vertexCapacityBytes : 4096
        while (capacity < byteLength) {
            capacity = Math.max(capacity * 2, byteLength)
        }
        this.vertexBuffer.reserve(capacity)
        this.vertexCapacityBytes = capacity
    }

    /**
     * 按命令顺序生成 quad 索引，并记录每条命令的索引起点。
     *
     * 索引值是该命令所在顶点流内的顶点索引，因此不同流之间可以各自从 0 开始编号。
     */
    private buildIndexData() {
        const commands = this.commands.commands()
        const count = this.commands.count()
        const starts = this.indexStarts
        starts.length = count

        this.indexDataBuffer.reset()
        let totalIndices = 0

        for (let i = 0; i < count; i++) {
            const command = commands[i]
            if (command.op !== CommandOp.Draw || command.primitiveType !== PrimitiveType.Quad) {
                starts[i] = -1
                continue
            }

            const quadCount = command.count / 4
            starts[i] = this.indexDataBuffer.used
            this.indexDataBuffer.sendQuad(command.offset, quadCount * 6)
            totalIndices += quadCount * 6
        }

        if (totalIndices === 0) return

        this.indexBuffer.bind()
        this.ensureIndexCapacity(totalIndices * 4)
        // 同顶点缓冲：先 orphan 再写，避免和上一帧的 drawElements 抢同一块显存
        this.indexBuffer.reserve(this.indexCapacityBytes)
        this.indexBuffer.bufferSubData(0, this.indexDataBuffer.view())
    }

    private ensureIndexCapacity(byteLength: number) {
        if (byteLength <= this.indexCapacityBytes) return

        let capacity = this.indexCapacityBytes > 0 ? this.indexCapacityBytes : 4096
        while (capacity < byteLength) {
            capacity = Math.max(capacity * 2, byteLength)
        }
        this.indexBuffer.reserve(capacity)
        this.indexCapacityBytes = capacity
    }

    private drawCommands() {
        const gl = this.renderer.gl
        const commands = this.commands.commands()
        const count = this.commands.count()
        const starts = this.indexStarts
        let maskDepth = 0

        for (let i = 0; i < count; i++) {
            const command = commands[i]

            if (command.op !== CommandOp.Draw) {
                if (command.op === CommandOp.MaskBegin) {
                    maskDepth++
                    this.applyMaskBegin(gl, maskDepth)
                } else if (command.op === CommandOp.MaskEnd) {
                    this.applyMaskEnd(gl, maskDepth)
                } else {
                    this.applyMaskDisable(gl, maskDepth)
                    maskDepth--
                }
                continue
            }

            const stream = this.streamOf(command.shader)

            if (command.texture) Binds.bindTexture(command.texture)
            Binds.setBlend(command.blend)

            // ELEMENT_ARRAY_BUFFER 是 VAO 状态，必须在 VAO 绑定之后绑定索引
            command.shader.bind()
            if (command.primitiveType === PrimitiveType.Quad) {
                this.indexBuffer.bind()
            }

            // 属性指针的字节基址 = 该流在共享 VBO 中的区域起点
            command.shader.use(command.uniform, stream.baseFloat * 4)

            if (command.primitiveType === PrimitiveType.Quad) {
                const indexStart = starts[i]
                gl.drawElements(gl.TRIANGLES, (command.count / 4) * 6, gl.UNSIGNED_INT, indexStart * 4)
            } else {
                gl.drawArrays(gl.TRIANGLES, command.offset, command.count)
            }

            command.shader.unbind()
        }
    }

    public dispose(): void {
        this.indexBuffer.dispose()
        this.vertexBuffer.dispose()
    }
}
