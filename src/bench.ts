import {
    Application,
    ColorView,
    SizeMode,
    View,
    ViewGroup,
} from "../lib"
import type { Canvas, Color4 } from "../lib"

/**
 * 压测页：`/bench.html?mode=canvas&n=2000`、`/bench.html?mode=views&n=1000`。
 *
 * - `canvas`：一个视图内用 immediate 模式画 N 个矩形/圆角矩形，测顶点吞吐；
 * - `views`：N 个 ColorView 组成的树，额外包含布局与变换成本。
 *
 * 结果写入 `window.__bench` 与页面左上角，方便自动化读取。
 */

const MEASURE_MS = 4000
const WARMUP_MS = 1000

const palette: Color4[] = [
    [0.95, 0.35, 0.20, 1],
    [0.30, 0.85, 0.55, 1],
    [0.25, 0.45, 0.95, 1],
    [0.95, 0.75, 0.20, 1],
    [0.85, 0.30, 0.75, 1],
    [0.20, 0.80, 0.90, 1],
    [0.92, 0.92, 0.98, 1],
    [0.45, 0.50, 0.60, 1],
]

type ShapeMode = "mixed" | "rect" | "round"

class StressCanvasView extends View {

    public count = 0
    /** true 时所有图元同色，用来观察相邻命令合并的效果 */
    public mono = false
    /** 图元类型；纯 rect 时同一状态可以整帧合并成一次 draw call */
    public shape: ShapeMode = "mixed"

    public onDraw(canvas: Canvas): void {
        const count = this.count
        const width = this.width
        const height = this.height
        const mono = this.mono
        const shape = this.shape

        if (mono) canvas.setColor(palette[0])

        for (let i = 0; i < count; i++) {
            const x = (i * 37) % width
            const y = (i * 71) % height
            const size = 6 + (i % 6) * 3
            if (!mono) canvas.setColor(palette[i & 7])

            if (shape === "round" || (shape === "mixed" && (i & 3) === 0)) {
                canvas.drawRoundRect(x, y, size * 2, size * 2, size * 0.5)
            } else {
                canvas.drawRect(x, y, size, size)
            }
        }
    }
}

function buildCanvasStress(scene: ViewGroup, count: number, mono: boolean, shape: ShapeMode): void {
    const view = new StressCanvasView()
    view.count = count
    view.mono = mono
    view.shape = shape
    view.size = SizeMode.fill()
    scene.addViewAt(view, 0)
}

function buildViewStress(scene: ViewGroup, count: number, mono: boolean): void {
    for (let i = 0; i < count; i++) {
        const view = new ColorView(mono ? palette[0] : palette[i & 7])
        const size = 10 + (i % 6) * 4
        view.size = SizeMode.custom([size, size])
        view.offsetX = (i * 37) % 1200
        view.offsetY = (i * 71) % 800
        view.cornerRadius = (i & 3) === 0 ? 6 : 0
        scene.addViewAt(view, i)
    }
}

interface GlStats {
    drawElements: number
    drawArrays: number
    bufferData: number
    bufferSubData: number
    uploadBytes: number
}

/** 包一层 GL 调用统计；返回还原函数，避免压测结束后继续影响引擎。 */
function wrapGl(gl: WebGL2RenderingContext): { stats: GlStats, restore: () => void } {
    const stats: GlStats = {
        drawElements: 0, drawArrays: 0, bufferData: 0, bufferSubData: 0, uploadBytes: 0,
    }
    const restoreTasks: Array<() => void> = []

    const wrap = (name: string, onCall: (args: unknown[]) => void) => {
        const target = gl as unknown as Record<string, (...args: unknown[]) => unknown>
        const original = target[name]
        target[name] = function (...args: unknown[]) {
            onCall(args)
            return original.apply(gl, args)
        }
        restoreTasks.push(() => {
            target[name] = original
        })
    }

    wrap("drawElements", () => { stats.drawElements++ })
    wrap("drawArrays", () => { stats.drawArrays++ })
    wrap("bufferData", () => { stats.bufferData++ })
    wrap("bufferSubData", (args) => {
        stats.bufferSubData++
        const source = args[2] as { byteLength?: number } | undefined
        if (source && typeof source.byteLength === "number") {
            stats.uploadBytes += source.byteLength
        }
    })

    return {
        stats,
        restore: () => {
            for (let i = 0; i < restoreTasks.length; i++) {
                restoreTasks[i]()
            }
        },
    }
}

function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
}

async function main(): Promise<void> {
    const params = new URLSearchParams(location.search)
    const mode = params.get("mode") ?? "canvas"
    const count = Number(params.get("n") ?? "2000")
    const mono = params.get("mono") === "1"
    const shape = (params.get("shape") ?? "mixed") as ShapeMode

    const canvas = document.getElementById("canvas") as HTMLCanvasElement
    const hud = document.getElementById("hud") as HTMLElement

    await Application.init(canvas)

    const root = Application.rootView
    const background = new ColorView([0.10, 0.12, 0.16, 1])
    background.size = SizeMode.fill()
    root.backgroundView = background

    const scene = new ViewGroup()
    scene.size = SizeMode.fill()
    root.contentView = scene

    if (mode === "views") {
        buildViewStress(scene, count, mono)
    } else {
        buildCanvasStress(scene, count, mono, shape)
    }

    Application.run()

    const gl = Application.webgl!
    const renderer = Application.renderer!
    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info")
    const device = debugInfo
        ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
        : String(gl.getParameter(gl.RENDERER))

    // 预热：让对象池、流区域、纹理都稳定下来
    await sleep(WARMUP_MS)

    let frames = 0
    let cpuTotalMs = 0

    const originalRenderView = renderer.renderView
    renderer.renderView = function () {
        const startedAt = performance.now()
        originalRenderView.call(this)
        cpuTotalMs += performance.now() - startedAt
        frames++
    }

    const wrapped = wrapGl(gl)
    const startedAt = performance.now()
    await sleep(MEASURE_MS)
    const seconds = (performance.now() - startedAt) / 1000

    wrapped.restore()
    renderer.renderView = originalRenderView

    const stats = wrapped.stats
    const result = {
        mode,
        count,
        mono,
        shape,
        frames,
        seconds: Number(seconds.toFixed(2)),
        fps: Number((frames / seconds).toFixed(1)),
        cpuMs: Number((cpuTotalMs / Math.max(frames, 1)).toFixed(2)),
        drawCalls: Number(((stats.drawElements + stats.drawArrays) / Math.max(frames, 1)).toFixed(1)),
        uploadKbPerFrame: Number((stats.uploadBytes / Math.max(frames, 1) / 1024).toFixed(1)),
        bufferDataPerFrame: Number((stats.bufferData / Math.max(frames, 1)).toFixed(2)),
        device,
    }

    console.log("[bench]", JSON.stringify(result))
    hud.textContent = [
        `mode      ${result.mode}`,
        `count     ${result.count}`,
        `fps       ${result.fps}`,
        `cpu/frame ${result.cpuMs} ms`,
        `draw/fr   ${result.drawCalls}`,
        `upload/fr ${result.uploadKbPerFrame} KB`,
        `device    ${result.device}`,
    ].join("\n")

    ;(window as unknown as { __bench: unknown }).__bench = { done: true, ...result }
}

main().catch((error) => {
    console.error("[bench] 启动失败:", error)
    ;(window as unknown as { __bench: unknown }).__bench = { done: true, error: String(error) }
})
