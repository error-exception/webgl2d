import { DisposableScheduler } from "./RenderScheduler";
import { Binds } from './Binds';
import { Coordinate2 } from "./Coordinate2";
import { Canvas } from "./canvas/Canvas";
import { type Disposable } from "./graphic/core/Disposable";
import type { Nullable } from "../type";
import { RootView } from "../view/RootView";
import { SizeMode } from "../view/View";

export class WebGLRenderer implements Disposable {

    public readonly MAX_TEXTURE_IMAGE_UNITS = 16
    public readonly MAX_VERTEX_ATTRIBS = 16
    public readonly MAX_VERTEX_UNIFORM_VECTORS = 1024
    public readonly MAX_ELEMENTS_VERTICES = 1024

    private isViewportChanged: boolean = true

    public onDispose: Nullable<() => void> = null

    public readonly gl: WebGL2RenderingContext

    constructor(gl: WebGL2RenderingContext) {
        this.gl = gl
        gl.enable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST)
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0, 0, 0, 0);

        const maxVertexAttribs = gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
        console.log("Max vertex attributes: " + maxVertexAttribs);

        const maxVertexUniformVectors = gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS);
        console.log("Max vertex uniform vectors: " + maxVertexUniformVectors);

        const maxVertexAttribStride = gl.getParameter(gl.MAX_ELEMENTS_VERTICES);
        console.log("Max elements vertices : " + maxVertexAttribStride);

        const maxTextureUnits = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)
        console.log('Max texture units: ' + maxTextureUnits);

        this.MAX_ELEMENTS_VERTICES = maxVertexAttribStride
        this.MAX_TEXTURE_IMAGE_UNITS = maxTextureUnits
        this.MAX_VERTEX_ATTRIBS = maxVertexAttribs
        this.MAX_VERTEX_UNIFORM_VECTORS = maxVertexUniformVectors

        Coordinate2.onWindowResize.add(() => {
            this.isViewportChanged = true
        })

        Binds.init(gl)
    }

    /**
     *
     * @param x
     * @param y
     * @param width
     * @param height
     */
    public setViewport(x: number, y: number, width: number, height: number) {
        this.gl.viewport(x, y, width, height);
    }

    public clear() {
        const gl = this.gl
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
    }

    public updateViewport() {
        if (this.isViewportChanged) {
            this.isViewportChanged = false
            const resolution = Coordinate2.resolution
            this.setViewport(0, 0, resolution[0], resolution[1])
            this.root.onWindowResize()
        }
    }

    /**
     * @deprecated
     */
    public root = new RootView().apply((t) => {
        t.size = SizeMode.fill();
    })

    /**
     * @deprecated
     */
    private canvas: Nullable<Canvas> = null

    /**
     * @deprecated
     */
    public renderView() {
        this.updateViewport()
        this.clear()
        let canvas = this.canvas
        if (!canvas) {
            canvas = new Canvas(this)
            this.canvas = canvas
        }

        this.root.update()
        this.root.draw(canvas)

        // 命令累积了一帧，统一提交后把 buffer/命令清空，供下一帧复用
        canvas.nativeDraw()
        canvas.reset()

        DisposableScheduler.execute()
    }

    public draw() {
        // TODO:
    }


    public dispose() {

        this.onDispose?.()
        this.onDispose = null
        // dispose root view
        this.root.dispose()
        Binds.dispose()
        this.canvas?.dispose()
    }

}
