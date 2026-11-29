import { Coordinate2 } from "./Coordinate2";
import { Blend } from "./Blend";
import type { Nullable, int } from "../type";
import { ArrayStack } from "../util/Stack";
import type { Bindable } from "./graphic/core/Bindable";
import type { Disposable } from "./graphic/core/Disposable";
import type { IndexBuffer } from "./graphic/core/IndexBuffer";
import type { Shader } from "./graphic/core/Shader";
import type { Texture } from "./graphic/core/Texture";
import type { VertexArray } from "./graphic/core/VertexArray";
import type { VertexBuffer } from "./graphic/core/VertexBuffer";

export class Binds {

    private static shaders = new ArrayStack<Shader>()
    private static vertexArrays = new ArrayStack<VertexArray>()
    private static indexBuffers = new ArrayStack<IndexBuffer>()
    private static vertexBuffer = new ArrayStack<VertexBuffer>()
    private static orth = new ArrayStack<Float32Array>()

    public static currentTexture: Nullable<Texture> = null;
    private static currentBoundedTextureMap: Map<Texture, int> = new Map()
    private static textureUnits: Nullable<Texture>[]

    public static currentBlend = Blend.Normal;

    private static gl: WebGL2RenderingContext;

    public static init(gl: WebGL2RenderingContext) {
        this.gl = gl;
        const maxTextureUnits = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)
        this.textureUnits = new Array<Nullable<Texture>>(maxTextureUnits)
    }

    public static currentOrth(): Float32Array {
        return this.orth.peek()  ?? Coordinate2.orthographicProjectionMatrix4
    }

    public static setBlend(blend: Blend) {
        if (this.currentBlend === blend) {
            return
        }
        const gl = this.gl
        if (blend === Blend.Normal) {
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        } else if (blend === Blend.Additive) {
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
        }
        this.currentBlend = blend
    }

    private static pushBindable(stack: ArrayStack<Bindable & Disposable>, bindable: Bindable & Disposable) {
        const previous = stack.peek()
        stack.push(bindable)
        if (previous !== bindable) {
            bindable.bind()
        }
    }

    private static popBindable(stack: ArrayStack<Bindable>) {
        const current = stack.pop()
        const previous = stack.peek()
        if (current !== previous) {
            previous?.bind()
        }
        if (stack.size === 0) {
            current?.unbind()
        }
    }

    public static pushShader(shader: Shader): void {
        this.pushBindable(this.shaders, shader)
    }

    public static popShader() {
        this.popBindable(this.shaders)
    }

    public static pushVertexArray(va: VertexArray) {
        this.pushBindable(this.vertexArrays, va)
    }

    public static popVertexArray() {
        this.popBindable(this.vertexArrays)
    }

    public static pushVertexBuffer(vb: VertexBuffer) {
        this.pushBindable(this.vertexBuffer, vb)
    }

    public static popVertexBuffer() {
        this.popBindable(this.vertexBuffer)
    }

    // TODO: use texture unit to bind texture, to support multi-texture and batch rendering
    public static bindTexture(texture: Texture, unit: number = 0) {
        // 纹理上传（setTextureImage / setTextureVideo）会直接绑定并解绑 unit，
        // 这里的缓存在那种情况下无法感知，会跳过绑定导致采到空纹理。
        // 一次 bindTexture 的开销很小，直接无条件绑定，保证采样源一定正确。
        texture.bind(unit)
        this.textureUnits[unit] = texture
        this.currentBoundedTextureMap.set(texture, unit)
    }

    public static unbindTexture(texture: Texture) {
        const unit = this.currentBoundedTextureMap.get(texture)
        if (!unit) return
        texture.unbind()
        this.textureUnits[unit] = null
        this.currentBoundedTextureMap.delete(texture)
    }

    public static pushIndexBuffer(ib: IndexBuffer) {
        this.pushBindable(this.indexBuffers, ib)
    }

    public static popIndexBuffer() {
        this.popBindable(this.indexBuffers)
    }

    public static pushOrth(orth: Float32Array) {
        this.orth.push(orth)
    }

    public static popOrth() {
        this.orth.pop()
    }

    public static dispose() {
        this.currentTexture?.unbind()
        this.currentTexture?.dispose()
        this.textureUnits.forEach(val => val?.dispose())
        this.currentBoundedTextureMap.clear()

        const callback = (e: Bindable & Disposable): void => e.dispose()
        this.shaders.forEach(callback)
        this.vertexArrays.forEach(callback)
        this.vertexBuffer.forEach(callback)
        this.indexBuffers.forEach(callback)

        this.textureUnits.length = 0
        this.shaders.clear()
        this.vertexArrays.clear()
        this.vertexBuffer.clear()
        this.indexBuffers.clear()

    }

}
