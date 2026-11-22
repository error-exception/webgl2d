import { TextureAtlas, TextureRegin } from "./TextureAtlas";
import type { TextureSource } from "../core/Texture";
import type { Nullable } from "../../../type";

export class TextureAtlasParser {

    public static parse(
        gl: WebGL2RenderingContext,
        content: string,
        // 与 TextureAtlas / Texture 接受的源类型保持一致：TexImageSource 多一个 VideoFrame，
        // 而 Texture 并没有处理它，收窄到这里可以避免把 VideoFrame 传进来才在运行时炸。
        image: TextureSource
    ): Nullable<TextureAtlas> {
        const lines = content.split("\n").map(v => v.trimEnd())
        let regin: Nullable<TextureRegin> = null

        const atlas = new TextureAtlas(gl, image)

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i]
            if (line.startsWith(' ')) {
                const [prop, value] = line.split(':').map(v => v.trim())
                if (regin !== null) {
                    if (prop === 'x') {
                        regin.topLeft[0] = parseFloat(value)
                    } else if (prop === 'y') {
                        regin.topLeft[1] = parseFloat(value)
                    } else if (prop === 'width') {
                        regin.size[0] = parseFloat(value)
                    } else if (prop === 'height') {
                        regin.size[1] = parseFloat(value)
                    }
                }
            } else {
                regin = new TextureRegin(line.trim())
                atlas.addRegin(regin)
            }
        }
        atlas.initRegin()
        return atlas
    }
}
