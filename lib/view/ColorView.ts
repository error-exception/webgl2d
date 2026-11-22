
import type { Canvas } from "../render/canvas/Canvas";
import type { Color4 } from "../render/Color";
import { View } from "./View";

export class ColorView extends View {

    public cornerRadius = 0;

    constructor(color: Color4) {
        super();
        this.color = color;
    }

    public onDraw(canvas: Canvas): void {
        super.onDraw(canvas)

        const width = this.width
        const height = this.height
        const maxRadius = Math.min(width, height) / 2
        const radius = Math.min(this.cornerRadius, maxRadius)

        if (radius > 0) {
            canvas.drawRoundRect(0, 0, width, height, radius)
        } else {
            canvas.drawRect(0, 0, width, height)
        }
    }

}
