import {
    Application,
    ColorView,
    Shaders,
    SizeMode,
    TextView,
    View,
    ViewGroup,
    anchor,
    triangle,
    vector2
} from "../lib"
import type { Canvas } from "../lib"

/** 演示 Default shader 的三角形路径（白图 + 纯色） */
class TriangleView extends View {

    public onDraw(canvas: Canvas): void {
        super.onDraw(canvas)

        const shape = triangle.create()
        const width = this.width
        const height = this.height

        vector2.set(shape.angle1, width * 0.5, 0)
        vector2.set(shape.angle2, width, height)
        vector2.set(shape.angle3, 0, height)

        canvas.drawTriangle(shape)
    }
}

/** 演示 Simple shader：逐顶点颜色、无纹理 */
class SimpleTriangleView extends View {

    public onDraw(canvas: Canvas): void {
        super.onDraw(canvas)

        const shape = triangle.create()
        const width = this.width
        const height = this.height

        vector2.set(shape.angle1, 0, height)
        vector2.set(shape.angle2, width, height)
        vector2.set(shape.angle3, width * 0.5, 0)

        // 只影响这一段登记的命令，restore 后回到原来的 shader
        canvas.save()
        canvas.useShader(Shaders.Simple)
        canvas.drawTriangle(shape)
        canvas.restore()
    }
}

/** 圆角裁剪容器：外层圆角 + 内层再套一层，用来验证嵌套模板掩码 */
function createClippedScene(): ViewGroup {
    const outer = new ViewGroup()
    outer.size = SizeMode.custom([440, 300])
    outer.anchor = anchor.Center
    outer.offsetX = -300
    outer.clipRadius = 56

    const inner = new ViewGroup()
    inner.size = SizeMode.fill()
    inner.clipRadius = 40

    const innerFill = new ColorView([0.15, 0.35, 0.85, 1])
    innerFill.size = SizeMode.fill()

    // 故意超出裁剪范围，用来看圆角有没有把四角切掉
    const innerCorner = new ColorView([0.95, 0.75, 0.20, 1])
    innerCorner.size = SizeMode.custom([240, 240])
    innerCorner.offsetX = -80
    innerCorner.offsetY = -80

    inner.addViewAt(innerFill, 0)
    inner.addViewAt(innerCorner, 1)
    outer.addViewAt(inner, 0)
    return outer
}

async function main() {
    const canvas = document.getElementById("canvas") as HTMLCanvasElement
    await Application.init(canvas)

    const root = Application.rootView

    const background = new ColorView([0.10, 0.12, 0.16, 1])
    background.size = SizeMode.fill()
    root.backgroundView = background

    // 所有演示内容放进 contentView，避免和 ScreenManager 的层抢位置
    const scene = new ViewGroup()
    scene.size = SizeMode.fill()
    root.contentView = scene

    scene.addViewAt(createClippedScene(), 0)

    const text = new TextView()
    text.text = "webgl2d 2D engine"
    text.textSize = 56
    text.color = [0.92, 0.94, 1, 1]
    text.size = SizeMode.custom([720, 80])
    text.offsetX = 100
    text.offsetY = 80
    scene.addViewAt(text, 1)

    // 故意把 Simple 三角形放在 Default 三角形之前：
    // 如果 withShader 没有恢复，后面的橙色三角形会沿用 Simple 的着色结果
    const simpleTriangleView = new SimpleTriangleView()
    simpleTriangleView.size = SizeMode.custom([180, 180])
    simpleTriangleView.anchor = anchor.Center
    simpleTriangleView.offsetX = 40
    simpleTriangleView.offsetY = 220
    simpleTriangleView.color = [0.30, 0.85, 0.55, 1]
    scene.addViewAt(simpleTriangleView, 2)

    const triangleView = new TriangleView()
    triangleView.size = SizeMode.custom([200, 200])
    triangleView.anchor = anchor.Center
    triangleView.offsetX = 280
    triangleView.offsetY = 20
    triangleView.color = [0.95, 0.35, 0.20, 1]
    scene.addViewAt(triangleView, 3)

    Application.run()
}

main().catch((error) => {
    console.error("[webgl2d] 启动失败:", error)
})
