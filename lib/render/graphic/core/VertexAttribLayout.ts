import type { int } from "../../../type";

export function byteCount(gl: WebGL2RenderingContext, type: number) {
    switch (type) {
        case gl.FLOAT: return 4;
        case gl.UNSIGNED_INT: return 4;
        case gl.UNSIGNED_BYTE: return 1
    }
    return 0
}

export class VertexAttribElement {
    constructor(
        public position: int,
        public type: number,
        public count: int,
        public normalized: boolean,
    ) {}
}

export class VertexAttribLayout {

    public elements: VertexAttribElement[] = []

    public byteStride: int = 0

    constructor(private gl: WebGL2RenderingContext) {}

    public pushFloat(position: int, componentCount: int) {
        const gl = this.gl
        const element
            = new VertexAttribElement(position, gl.FLOAT, componentCount, false)
        this.elements.push(element)
        this.byteStride += componentCount * byteCount(gl, gl.FLOAT)
    }

    public pushUbyte(position: int, componentCount: int) {
        const gl = this.gl
        const element
            = new VertexAttribElement(position, gl.UNSIGNED_BYTE, componentCount, true)
        this.elements.push(element)
        this.byteStride += componentCount * byteCount(gl, gl.UNSIGNED_BYTE)
    }

    public pushUint(position: int, componentCount: int) {
        const gl = this.gl
        const element
            = new VertexAttribElement(position, gl.UNSIGNED_INT, componentCount, false)
        this.elements.push(element)
        this.byteStride += componentCount * byteCount(gl, gl.UNSIGNED_INT)
    }
}
