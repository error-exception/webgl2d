import { Texture } from '../core/Texture';
import { type Disposable } from '../core/Disposable';

export class TextureGroup implements Disposable {

    private textureMap = new Map<string, Texture>()

    public add(name: string, texture: Texture) {
        this.textureMap.set(name, texture)
    }

    public get(name: string): Texture {
        const texture = this.textureMap.get(name)
        if (!texture) throw new Error(`Cannot find texture with name=${name}`)

        return texture;
    }

    public dispose() {
        const values = this.textureMap.values()
        for (const value of values) {
            value.dispose()
        }
        this.textureMap.clear()
    }

}
