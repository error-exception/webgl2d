import {type Bindable} from "./Bindable";
import {type Disposable} from "./Disposable";

export class IndexBuffer implements Bindable, Disposable {

    private readonly rendererId: WebGLBuffer

    constructor(
        private gl: WebGL2RenderingContext,
        data: Uint32Array | null = null,
        private usage: GLenum = gl.STATIC_DRAW
    ) {
        const buffer = gl.createBuffer()
        if (!buffer) throw new Error('create index buffer error')

        this.rendererId = buffer
        this.bind()

        if (data !== null)
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, usage)

        this.unbind()
    }

    public bufferData(data: Uint32Array) {
        const gl = this.gl
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, this.usage)
    }

    /** 只分配存储、不写入数据；用于扩容时重建 ELEMENT_ARRAY_BUFFER。 */
    public reserve(byteLength: number) {
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, byteLength, this.usage)
    }

    /** 写入一段索引，不重新分配存储；调用前需要先绑定。 */
    public bufferSubData(dstByteOffset: GLintptr, srcData: ArrayBufferView) {
        this.gl.bufferSubData(this.gl.ELEMENT_ARRAY_BUFFER, dstByteOffset, srcData)
    }

    public bind() {
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.rendererId)
    }

    public unbind() {
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, null)
    }

    public dispose() {
        this.gl.deleteBuffer(this.rendererId)
    }

}
