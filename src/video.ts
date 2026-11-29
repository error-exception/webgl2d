import { anchor, Application, ColorView, SizeMode, VideoView, ViewGroup } from "../lib";

/**
 * 通过 dev server 的 `/api` 代理取流：用相对路径保证与页面同源，
 * 否则 WebGL 上传跨域视频会因为污染画布而直接失败。
 */
const STREAM_URL = "/api/fs/stream?path=L2hvbWUvZXJyb3IvLnZhci9hcHAvY29tLnZhbHZlc29mdHdhcmUuU3RlYW0vZGF0YS9TdGVhbS9zdGVhbWFwcHMvd29ya3Nob3AvY29udGVudC80MzE5NjAvMjkwMTYyNzIzNC_lpKLoirHngasg55m-6ay844GC44KE44KBIOOAkE9yaWdpbmFs44CRIDRLIEVkaXQgNjBGUFMubXA0"

const v = document.createElement('video')
{
    // 顺序很重要：这些属性要在 src 之前设置
    // v.muted = true              // 静音才允许自动播放
    // v.playsInline = true        // iOS 不强制全屏
    // v.autoplay = true
    // v.preload = 'auto'
    // v.loop = true
    v.src = STREAM_URL
    // v.currentTime = 1

    v.style.cssText = 'width: 100%; height: 100%'

    v.addEventListener('error', () => {
        console.error('[video] load error', v.error?.code, v.error?.message)
    })
}

async function main() {
    const canvas = document.getElementById('canvas') as HTMLCanvasElement
    canvas.style.width = '100%'
    canvas.style.height = '100%'

    // 自动播放被策略拦下时，再退回点击播放
    canvas.addEventListener('click', () => {
        if (v.paused) v.play()
     })
    v.addEventListener('canplay', () => { void v.play().catch(() => {}) })
    // document.body.appendChild(v)

    await Application.init(canvas)
    const root = Application.rootView

    const background = new ColorView([0.10, 0.12, 0.16, 1])
    background.size = SizeMode.fill()
    root.backgroundView = background

    const box = new ViewGroup()
    box.size = SizeMode.fill()
    {
        const video = new VideoView()
        video.size = SizeMode.fill()
        video.anchor = anchor.TopLeft
        video.objectFit = 'cover'
        video.video = v
        box.addView(video)
    }

    root.contentView = box
    Application.run()

}

main()
