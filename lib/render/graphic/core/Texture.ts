import {type Disposable} from "./Disposable";
import {type Bindable} from "./Bindable";
import { almostEquals } from "../../../util/misc";

export const ImageFormat = {
    PNG: 1,
    JPEG: 2
}

export type TextureSource = ImageBitmap | ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement | OffscreenCanvas;

export class Texture implements Disposable, Bindable {

    private static blankData = new Uint8Array([0, 0, 0, 0]);
    public readonly rendererId: WebGLTexture;
    public imageWidth: number = 0;
    public imageHeight: number = 0;

    constructor(
        private gl: WebGL2RenderingContext,
        image: TextureSource | null = null,
        format: number = ImageFormat.PNG
    ) {
        const texture = gl.createTexture();
        if (!texture) throw new Error("create texture error");

        this.rendererId = texture;
        gl.bindTexture(gl.TEXTURE_2D, texture);

        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            1,
            1,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            Texture.blankData
        );
        gl.bindTexture(gl.TEXTURE_2D, null);
        if (image !== null) {
            gl.bindTexture(gl.TEXTURE_2D, texture);

            this.imageWidth = image.width;
            this.imageHeight = image.height;
            const glFormat = this.getFormat(format)
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                glFormat,
                image.width,
                image.height,
                0,
                glFormat,
                gl.UNSIGNED_BYTE,
                image
            );
            gl.bindTexture(gl.TEXTURE_2D, null);
        }
    }

    public texImage2DPixels(
        data: Uint8Array,
        width: number,
        height: number,
        format: number = ImageFormat.PNG
    ) {
        const glFormat = this.getFormat(format), gl = this.gl;
        // 必须先绑定到当前单元：否则 texImage2D 报 INVALID_OPERATION，且上传被丢弃
        gl.bindTexture(gl.TEXTURE_2D, this.rendererId);
        gl.texImage2D(gl.TEXTURE_2D, 0, glFormat, width, height, 0, glFormat, gl.UNSIGNED_BYTE, data);
        gl.bindTexture(gl.TEXTURE_2D, null);
        this.imageWidth = width;
        this.imageHeight = height;
    }

    public texImage2D(image: ImageBitmap, format: number = ImageFormat.PNG) {
        const gl = this.gl;
        this.imageWidth = image.width;
        this.imageHeight = image.height;
        const glFormat = this.getFormat(format)
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            glFormat,
            image.width,
            image.height,
            0,
            glFormat,
            gl.UNSIGNED_BYTE,
            image
        );
    }

    private getFormat(imageFormat: number = ImageFormat.PNG) {
        if (imageFormat === ImageFormat.JPEG) {
            return this.gl.RGB
        }
        return this.gl.RGBA
    }

    public setTextureImage(image: ImageBitmap, format: number = ImageFormat.PNG) {
        const gl = this.gl;
        gl.bindTexture(gl.TEXTURE_2D, this.rendererId);
        this.texImage2D(image, format)
        gl.bindTexture(gl.TEXTURE_2D, null);
    }

    public setTextureVideo(video: HTMLVideoElement) {
        const width = video.videoWidth;
        const height = video.videoHeight;
        if (width <= 0 || height <= 0) return

        const gl = this.gl;
        gl.bindTexture(gl.TEXTURE_2D, this.rendererId);
        // 注意：这里刻意用 texImage2D 而不是 texSubImage2D。
        // 实测 4K 视频源上 texSubImage2D 反而慢约 5 倍（ANGLE 对视频源走的是
        // texImage2D 的快路径），换之前请先用压测页对比。
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            video
        );
        this.imageWidth = width;
        this.imageHeight = height;
        gl.bindTexture(gl.TEXTURE_2D, null);
    }

    public setTextureVideoFrame(video: VideoFrame) {
        const width = video.displayWidth;
        const height = video.displayHeight;
        if (width <= 0 || height <= 0) return

        const gl = this.gl;
        gl.bindTexture(gl.TEXTURE_2D, this.rendererId);
        // 注意：这里刻意用 texImage2D 而不是 texSubImage2D。
        // 实测 4K 视频源上 texSubImage2D 反而慢约 5 倍（ANGLE 对视频源走的是
        // texImage2D 的快路径），换之前请先用压测页对比。
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            video
        );
        this.imageWidth = width;
        this.imageHeight = height;
        gl.bindTexture(gl.TEXTURE_2D, null);
    }

    public setTextureSize(width: number, height: number) {
        if (almostEquals(width, this.imageWidth) && almostEquals(height, this.imageHeight)) {
            return
        }
        const gl = this.gl;
        gl.bindTexture(gl.TEXTURE_2D, this.rendererId);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindTexture(gl.TEXTURE_2D, null);
        this.imageWidth = width;
        this.imageHeight = height;
    }

    public bind(slot: GLenum = 0) {
        const gl = this.gl;
        gl.activeTexture(gl.TEXTURE0 + slot);
        gl.bindTexture(gl.TEXTURE_2D, this.rendererId);
    }

    public unbind() {
        const gl = this.gl;
        gl.bindTexture(gl.TEXTURE_2D, null);
    }

    public dispose() {
        this.gl.deleteTexture(this.rendererId);
    }
}
