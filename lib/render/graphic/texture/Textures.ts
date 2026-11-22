
import { genTexture } from "../../GenTexture";
import { WebGLRenderer } from "../../WebGLRenderer";
import { Texture } from "../core/Texture";
import { vector2 } from "../matrix/vec2";


/**
 * Framework predefined textures
 */
export class Textures {

    /**
     * @deprecated 1x1 白图。内部绘制已改用 {@link Textures.Solid}（WhiteRound 的中央区域），
     * 因为按纹理合批时它会和圆角矩形切成两段。仅保留给外部兼容使用。
     */
    public static WhitePixel: Texture
    public static WhiteRound: Texture

    /**
     * 纯色填充使用的纹理：与 `WhiteRound` 是同一张纹理，
     * 取它中央的 `SOLID_UV` 区域即可得到完全不透明的白色。
     *
     * 复用同一张纹理是为了让矩形、圆角矩形、三角形共享同一个纹理绑定，
     * 相邻命令因此能合并成一次 draw call。
     */
    public static Solid: Texture

    /**
     * `Solid` 上用于纯色填充的 UV 区域（0~1，x/y/width/height）。
     *
     * WhiteRound 是半径 512 的圆，内接正方形半边长 = 512 / √2 ≈ 362 像素；
     * 这里取中心 ±102 像素（0.4 * 1024 / 2），四角离圆心约 145 像素，完全落在不透明区域内部。
     */
    public static readonly SOLID_UV = { x: 0.3, y: 0.3, width: 0.4, height: 0.4 }

    public static init(renderer: WebGLRenderer) {
        this.WhitePixel = new Texture(renderer.gl)
        // 白色必须是 255；写成 1 会被当成 1/255，整屏几乎全黑
        this.WhitePixel.texImage2DPixels(new Uint8Array([255, 255, 255, 255]), 1, 1)

        this.WhiteRound = genTexture(renderer.gl, vector2.fromValues(1024, 1024), (context) => {
            context.clearRect(0, 0, 1024, 1024)
            context.fillStyle = "white"
            context.roundRect(0, 0, 1024, 1024, 512)
            context.fill()
        })
        // 与 WhiteRound 共用纹理对象：只有同一个 Texture 实例才能让命令合并
        this.Solid = this.WhiteRound
    }

    public static dispose() {
        this.WhitePixel.dispose()
        this.WhiteRound.dispose()
    }
}
