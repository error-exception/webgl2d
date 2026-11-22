import {type Bindable} from "./Bindable";
import {type Disposable} from "./Disposable";

export class Shader implements Bindable, Disposable {

    private readonly rendererId: WebGLProgram
    private uniformLocationCache: Record<string, WebGLUniformLocation | null> = {}
    private attributeLocationCache: Record<string, number> = {}
    /**
     * 每个 uniform 最后一次真正上传的值。
     *
     * GL 的 uniform 状态属于 program，而多条绘制命令会共用同一个 program；
     * 缓存挂在 program（也就是 `Shader`）上而不是 uniform 对象上，
     * 否则换一条命令就会把上一条命令的值留在 program 里，导致整屏串色。
     */
    private uniformValueCache: Record<string, number | Float32Array | Int32Array> = {}

    constructor(
        private gl: WebGL2RenderingContext,
        vertexShader: string,
        fragmentShader: string
    ) {
        this.rendererId = createShader(gl, vertexShader, fragmentShader)
    }

    public bind() {
        this.gl.useProgram(this.rendererId)
    }

    public unbind() {
        this.gl.useProgram(null)
    }

    public dispose() {
        this.gl.deleteProgram(this.rendererId)
        this.uniformValueCache = {}
    }

    public setUniform1f(name: string, value: number) {
        if (!this.hasChanged(name, value)) return
        this.gl.uniform1f(this.getUniformLocation(name), value)
        this.uniformValueCache[name] = value
    }

    public setUniform2fv(name: string, value: Float32Array) {
        if (!this.hasChanged(name, value)) return
        this.gl.uniform2fv(this.getUniformLocation(name), value)
        this.uniformValueCache[name] = Float32Array.from(value)
    }

    public setUniform3fv(name: string, value: Float32Array) {
        if (!this.hasChanged(name, value)) return
        this.gl.uniform3fv(this.getUniformLocation(name), value)
        this.uniformValueCache[name] = Float32Array.from(value)
    }

    public setUniform4fv(name: string, value: Float32Array) {
        if (!this.hasChanged(name, value)) return
        this.gl.uniform4fv(this.getUniformLocation(name), value)
        this.uniformValueCache[name] = Float32Array.from(value)
    }

    public setUniform1i(name: string, value: number) {
        if (!this.hasChanged(name, value)) return
        this.gl.uniform1i(this.getUniformLocation(name), value)
        this.uniformValueCache[name] = value
    }

    public setUniform1iv(name: string, value: Int32List) {
        if (!this.hasChanged(name, value)) return
        this.gl.uniform1iv(this.getUniformLocation(name), value)
        this.uniformValueCache[name] = Int32Array.from(value)
    }

    public setUniformMatrix4fv(name: string, value: Float32Array) {
        if (!this.hasChanged(name, value)) return
        this.gl.uniformMatrix4fv(this.getUniformLocation(name), false, value)
        this.uniformValueCache[name] = Float32Array.from(value)
    }

    public setUniformMatrix3fv(name: string, value: Float32Array) {
        if (!this.hasChanged(name, value)) return
        this.gl.uniformMatrix3fv(this.getUniformLocation(name), false, value)
        this.uniformValueCache[name] = Float32Array.from(value)
    }

    public getUniformLocation(name: string): WebGLUniformLocation | null {
        const gl = this.gl
        if (name in this.uniformLocationCache) {
            return this.uniformLocationCache[name]
        }
        const uniformLocation = gl.getUniformLocation(this.rendererId, name);
        if (!uniformLocation) {
            console.log('Warning: uniform', name, 'does not exist!')
        }
        this.uniformLocationCache[name] = uniformLocation
        return uniformLocation
    }

    public getAttributeLocation(name: string): number {
        if (name in this.attributeLocationCache) {
            return this.attributeLocationCache[name]
        }
        const location = this.gl.getAttribLocation(this.rendererId, name)
        if (location === -1) {
            console.log('Warning: attribute', name, 'does not exist!')
        }
        this.attributeLocationCache[name] = location
        return location
    }

    /** 与上一次上传的值比较，相同则跳过这次 GL 调用。 */
    private hasChanged(name: string, value: number | ArrayLike<number>): boolean {
        const cached = this.uniformValueCache[name]
        if (cached === undefined) return true

        if (typeof value === "number") {
            return cached !== value
        }

        const previous = cached as ArrayLike<number>
        if (previous.length !== value.length) return true
        for (let i = 0; i < value.length; i++) {
            if (previous[i] !== value[i]) return true
        }
        return false
    }

}

function createShader(gl: WebGL2RenderingContext, vertexSrc: string, fragmentSrc: string): WebGLProgram {
    const program = gl.createProgram()
    if (!program) {
        throw new Error("create program error")
    }
    const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSrc)
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSrc)

    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.linkProgram(program)
    gl.validateProgram(program)

    gl.deleteShader(vertex)
    gl.deleteShader(fragment)

    return program

}

function compileShader(gl: WebGL2RenderingContext, type: GLenum, source: string): WebGLShader {
    const shader = gl.createShader(type)
    if (!shader) {
        throw new Error("create shader error")
    }
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.log(
            `Error compiling ${
                type === gl.VERTEX_SHADER ? "vertex" : "fragment"
            } shader:`
        );
        console.log(gl.getShaderInfoLog(shader));
    }
    return shader
}
