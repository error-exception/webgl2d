import type { Bindable } from "./Bindable";
import type { Disposable } from "./Disposable";

export class UniformBuffer implements Disposable, Bindable {

  private readonly rendererId: WebGLBuffer

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly usage: GLenum,
  ) {
    const buffer = gl.createBuffer();

    if (!buffer) {
      throw new Error("create vertex buffer error")
    }

    this.rendererId = buffer;
  }

  public bind(): void {
    this.gl.bindBuffer(this.gl.UNIFORM_BUFFER, this.rendererId)
  }

  public bufferData(data: ArrayBuffer) {
    this.gl.bufferData(this.gl.UNIFORM_BUFFER, data, this.usage)
  }

  public unbind(): void {
      this.gl.bindBuffer(this.gl.UNIFORM_BUFFER, null)
  }

  public dispose(): void {
    this.gl.deleteBuffer(this.rendererId);
  }

}