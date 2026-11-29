import { ScreenManager } from "../util/ScreenManager"
import { almostEquals } from "../util/misc"
import { MouseEventIntegrator } from "../event/MouseEventIntegrator"
import { MOUSE_KEY_LEFT, MOUSE_KEY_NONE, MOUSE_KEY_RIGHT, MouseState } from "../event/MouseState"
import type { Nullable } from "../type";
import { Coordinate2 } from "../render/Coordinate2"
import { PerformanceStatistics } from "../render/PerformanceStatistics"
import { Shaders } from "../render/graphic/shader/Shaders"
import { Textures } from "../render/graphic/texture/Textures"
import { TextureStore } from "../render/graphic/texture/TextureStore"
import { Time } from "../render/Time"
import { vector2 } from "../render/graphic/matrix/vec2"
import { WebGLRenderer } from "../render/WebGLRenderer"
import type { vec2 } from "../render/graphic/matrix/types"
import { RootView } from "../view/RootView"
import { loadAsciiTextAtlas } from "../render/graphic/texture/TextAtlas"
import { SingleEvent } from "../util/event";

export class Application {

    private static isDisposing = false
    private static prevTimestamp = -1
    private static _screenManager: Nullable<ScreenManager> = null
    private static _rootView: Nullable<RootView> = null
    private static _canvas: Nullable<HTMLCanvasElement> = null

    public static _renderer: Nullable<WebGLRenderer> = null
    public static webgl: Nullable<WebGL2RenderingContext> = null
    public static onLoaded: SingleEvent<void>
    public static onDispose: SingleEvent<void>

    private static resizeObserver: ResizeObserver

    static {
        this.onLoaded = new SingleEvent()
        this.onDispose = new SingleEvent()
    }

    public static get screenManager() {
        if (!this._screenManager) throw new Error("ScreenManager is null")
        return this._screenManager
    }

    public static get rootView() {
        if (!this._rootView) throw new Error("RootView is null")
        return this._rootView
    }

    public static get canvas() {
        if (!this._canvas) throw new Error("Canvas is null")
        return this._canvas;
    }

    public static get renderer() {
        if (!this._renderer) throw new Error("WebGLRenderer")
        return this._renderer
    }

    public static async init(canvas: HTMLCanvasElement) {
        this._canvas = canvas
        const gl = this.canvas.getContext('webgl2', {
            alpha: false,
            premultipliedAlpha: false,
            stencil: true
        })

        if (!gl) throw new Error("setup webgl2 context failed!")

        this.resizeObserver = new ResizeObserver(() => this.resizeCanvas())
        this.resizeObserver.observe(canvas)

        window.addEventListener('resize', () => this.resizeCanvas())
        this.webgl = gl
        await this.load(gl)
    }

    private static async load(gl: WebGL2RenderingContext) {
        this.resizeCanvas()

        const renderer = new WebGLRenderer(gl)
        Shaders.init(renderer)
        // Buffers.init(renderer)
        TextureStore.init(renderer)
        Textures.init()


        // 文字依赖 ASCII 图集，初始化时一次性生成，避免首帧绘制缺字形
        await loadAsciiTextAtlas()

        this._rootView = renderer.root   // 必须复用 renderer 的根视图，否则 Application 和 renderer 各持一棵树
        this._renderer = renderer
        this._screenManager = new ScreenManager(this.rootView)

        renderer.updateViewport()

        this.setupMouseEvent()

        const integrator = MouseEventIntegrator.getInstance()
        integrator.setRootView(this.rootView)
        integrator.initialize()
        this.onLoaded.invoke()
    }

    private static setupMouseEvent() {
        const canvas = this.canvas
        canvas.addEventListener('mousedown', this.mouseListener.mousedown, { passive: true })
        canvas.addEventListener('mousemove', this.mouseListener.mousemove, { passive: true })
        canvas.addEventListener('mouseup', this.mouseListener.mouseup, { passive: true })
    }

    private static resizeCanvas() {
        const canvas = this.canvas
        const realPixelWidth = canvas.clientWidth * window.devicePixelRatio
        const realPixelHeight = canvas.clientHeight * window.devicePixelRatio
        canvas.width = realPixelWidth
        canvas.height = realPixelHeight
        Coordinate2.setViewportByCanvas(canvas.clientWidth, canvas.clientHeight)
    }

    public static run() {
        requestAnimationFrame(this.renderFrame)
    }

    private static renderFrame = (timestamp: number) => {
        if (this.isDisposing) return

        requestAnimationFrame(this.renderFrame)
        // this.resetMemory()
        if (this.prevTimestamp < 0) {
            this.prevTimestamp = timestamp
        }
        const elapsed = timestamp - this.prevTimestamp
        this.prevTimestamp = timestamp

        if (almostEquals(elapsed, 0)) return

        Time.currentTime = timestamp
        Time.elapsed = elapsed

        if (!this.renderer) return

        PerformanceStatistics.beginFrame()
        this.renderer.clear()
        this.renderer.renderView()
        PerformanceStatistics.endFrame()
    }

    // private static resetMemory() {
    //     Vec2.reset()
    //     Mat3.reset()
    //     Color4.reset()
    // }

    private static mousePosition = vector2.create()

    private static mouseListener = {
        mousedown: (e: MouseEvent) => {
            const mousePosition = this.mousePosition
            vector2.set(mousePosition, e.x, e.y)
            this.handleMousePosition(mousePosition)
            let which: number = MOUSE_KEY_NONE
            if (e.button === 0)
                which = MOUSE_KEY_LEFT
            if (e.button === 2)
                which = MOUSE_KEY_RIGHT
            if (which !== MOUSE_KEY_NONE)
                MouseState.receiveMouseDown(which, mousePosition[0], mousePosition[1])
        },
        mouseup: (e: MouseEvent) => {
            const mousePosition = this.mousePosition
            vector2.set(mousePosition, e.x, e.y)
            this.handleMousePosition(mousePosition)
            let which: number = MOUSE_KEY_NONE
            if (e.button === 0)
                which = MOUSE_KEY_LEFT
            if (e.button === 2)
                which = MOUSE_KEY_RIGHT
            if (which !== MOUSE_KEY_NONE)
                MouseState.receiveMouseUp(which, mousePosition[0], mousePosition[1])
        },
        mousemove: (e: MouseEvent) => {
            const mousePosition = this.mousePosition
            vector2.set(mousePosition, e.x, e.y)
            this.handleMousePosition(mousePosition)
            MouseState.receiveMouseMove(mousePosition[0], mousePosition[1])
        }
    }

    private static handleMousePosition(position: vec2) {
        const windowWidth = window.innerWidth
        const windowHeight = window.innerHeight

        const width = Coordinate2.width
        const height = Coordinate2.height
        const scaleX = width / windowWidth
        const scaleY = height / windowHeight
        position[0] *= scaleX
        position[1] *= scaleY
    }

    public static dispose() {
        const canvas = this.canvas
        this.resizeObserver.unobserve(this.canvas)
        this.resizeObserver.disconnect()

        canvas.removeEventListener('mousedown', this.mouseListener.mousedown)
        canvas.removeEventListener('mousemove', this.mouseListener.mousemove)
        canvas.removeEventListener('mouseup', this.mouseListener.mouseup)
        this.renderer?.dispose()
        Shaders.dispose()
        TextureStore.dispose()
        Textures.dispose()

        this.onLoaded.removeAll()
        this.onDispose.invoke()
        this.onDispose.removeAll()

        // this.resetMemory()
        // Vec2H.reset()
        // Mat3H.reset()
        // Color4H.reset()
    }
}
