import { anchor } from "../drawable/Anchor";
import type { MouseEvent } from "../event/ViewMouseEventSystem";
import { color, type Color4 } from "../render/Color";
import { vector2 } from "../render/graphic/matrix/vec2";
import { easeOutQuint, easeOutElastic } from "../transition/ease";
import { SingleEvent } from "../util/event";
import { ColorView } from "./ColorView";
import { TextView } from "./TextView";
import { SizeMode } from "./View";
import { ViewGroup } from "./ViewGroup";

export class TextButton extends ViewGroup {

    public onClickListener = new SingleEvent<MouseEvent>();

    private textView: TextView;
    private buttonBackground: ColorView;

    public get text() {
        return this.textView.text;
    }

    public set text(value: string) {
        this.textView.text = value;
    }

    public get textColor() {
        return this.textView.color;
    }

    public set textColor(value: Color4) {
        this.textView.color = value;
    }

    public get textHeight() {
        return this.textView.height;
    }

    public set textHeight(value: number) {
        this.textView.height = value;
    }

    private normalColor: Color4 = color.fromHex(0x5933cc);
    //@ts-ignore
    private activeColor: Color4;
    //@ts-ignore
    private hoverColor: Color4;

    public set color(value: Color4) {
        super.color = value;
        this.updateColors(value);
        this.buttonBackground.color = value;
    }

    constructor(text: string = "") {
        super();

        this.origin = anchor.Center;
        this.isMouseEventEnabled = true;

        const buttonBackground = new ColorView(this.normalColor);
        {
            buttonBackground.size = SizeMode.fill();
            buttonBackground.origin = anchor.Center;
            buttonBackground.cornerRadius = 999;

            this.buttonBackground = buttonBackground;
        }

        const textView = new TextView();
        {
            textView.text = text;
            textView.size = vector2.fromValues(SizeMode.FILL_WIDTH, 20);
            textView.textAlignment = "center";
            textView.color = color.White;
            textView.origin = anchor.Center;
            textView.anchor = anchor.Center;
            textView.useTextViewHeight = true;

            this.textView = textView;
        }

        this.updateColors(this.normalColor);

        this.addViews([buttonBackground, textView]);
    }

    private updateColors(buttonColor: Color4) {
        this.normalColor = buttonColor;
        this.hoverColor = color.lum(buttonColor, .2)
        this.activeColor = color.lum(buttonColor, .4)
    }

    public onHover(_event: MouseEvent): void {
        this.buttonBackground.clearTransform()
            .colorTo(this.hoverColor, 800, easeOutQuint)
    }

    public onHoverLost(_event: MouseEvent): void {

        this.buttonBackground.clearTransform()
            .colorTo(this.normalColor, 800, easeOutQuint)
    }

    public onMouseDown(_event: MouseEvent): void {

        this.clearTransform()
            .scaleTo(vector2.fromValues(0.9, 0.9), 4000, easeOutQuint)
    }

    public onMouseUp(event: MouseEvent): void {
        this.onClickListener.invoke(event);

        this.clearTransform()
            .scaleTo(vector2.fromValues(1, 1), 1000, easeOutElastic)

        this.buttonBackground.clearTransform()
            .colorTo(this.activeColor, 40, easeOutQuint)
            .delay(40).colorTo(this.hoverColor, 800, easeOutQuint)
    }


    protected onDispose(): void {
        super.onDispose();
        this.onClickListener.removeAll();
    }

}
