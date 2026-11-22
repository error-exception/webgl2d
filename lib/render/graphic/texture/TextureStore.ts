import { Texture, type TextureSource } from "../core/Texture";
import { TextureAtlasParser } from "./TextureAtlasParser";
import type { TextureAtlas } from "./TextureAtlas";
import { WebGLRenderer } from "../../WebGLRenderer";


export type TextureAtlasKey = "Icons-Atlas" |
    "Ascii-Normal-Text-Atlas" |
    "Ascii-Bold-Text-Atlas" |
    "Ascii-Italic-Text-Atlas" |
    "Ascii-Light-Text-Atlas"

export class TextureStore {

    private static map = new Map<string, Texture | TextureAtlas>()
    private static gl: WebGL2RenderingContext

    public static init(renderer: WebGLRenderer) {
        this.gl = renderer.gl
    }

    public static add(name: string, source: TextureSource) {
        const texture = new Texture(this.gl, source)
        this.map.set(name, texture)
    }

    public static addTexture(name: string, texture: Texture) {
        this.map.set(name, texture)
    }

    public static getTexture(name: string): Texture {
        return this.map.get(name) as Texture
    }

    public static getAtlas(name: string): TextureAtlas {
        return this.map.get(name) as TextureAtlas
    }

    public static create(image?: TextureSource) {
        return new Texture(this.gl, image)
    }

    public static async addTextureAtlas(name: string, atlasUrl: string, image: TextureSource, isUrl: boolean = true) {
        let text: string
        if (isUrl) {
            const response = await fetch(atlasUrl)
            text = await response.text()
        } else {
            text = atlasUrl
        }
        const atlas = TextureAtlasParser.parse(this.gl, text, image);
        if (atlas) {
            this.map.set(name, atlas)
        } else {
            throw new Error(`add texture atlas failed, name=${name}, url=${atlasUrl}`)
        }
    }

    public static dispose() {
        this.map.forEach(v => v.dispose())
    }

}