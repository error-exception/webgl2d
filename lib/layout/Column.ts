import { anchor } from "../drawable/Anchor"
import { Invalidation } from "../drawable/Invalidation"
import { Time } from "../render/Time"
import { ObjectTransition } from "../transition/Transition"
import { ViewGroup } from "../view/ViewGroup"
import type { View } from "../view/View"


/**
 * 纵向排列容器：按 `anchor` 把子节点分到上/中/下三段。
 *
 * 分桶在每个布局周期从 `children` **重建**，而不是在增删时增量维护：
 * 增量维护有两个隐患——`anchor` 在加入后再改不会换桶；`addViewAt` 插入时桶里的
 * 顺序与 `children` 不一致（绘制顺序与布局顺序分叉）。重建只发生在失效时，成本可忽略。
 */
export class Column extends ViewGroup {

    private readonly topChildren: View[] = []
    private readonly middleChildren: View[] = []
    private readonly bottomChildren: View[] = []

    public _gap: number = 0

    public set gap(value: number) {
        this._gap = value;
        this.invalidate(Invalidation.Position);
    }

    public get gap() {
        return this._gap;
    }

    private gapTransition = new ObjectTransition(this, "gap")

    public gapBegin(delay: number = 0) {
        this.gapTransition.setStartTime(Time.currentTime + delay)
        return this.gapTransition
    }

    private rebuildBuckets(): void {
        const top = this.topChildren, middle = this.middleChildren, bottom = this.bottomChildren
        top.length = 0
        middle.length = 0
        bottom.length = 0

        const children = this.children
        for (let i = 0; i < children.length; i++) {
            const child = children[i]
            const a = child.anchor
            if (anchor.isTop(a)) {
                top.push(child)
            } else if (anchor.isVerticalCenter(a)) {
                middle.push(child)
            } else {
                bottom.push(child)
            }
        }
    }

    protected onLayoutChildren() {
        this.rebuildBuckets()

        const topChildrenLen = this.topChildren.length,
            middleChildrenLen = this.middleChildren.length,
            bottomChildrenLen = this.bottomChildren.length,
            topChildren = this.topChildren,
            middleChildren = this.middleChildren,
            bottomChildren = this.bottomChildren;

        let i = 0;

        let topHeight = 0, middleHeight = 0, bottomHeight = 0;

        for (i = 0; i < topChildrenLen; i++) {
            topHeight += topChildren[i].height
            if (i < topChildrenLen - 1) topHeight += this.gap
        }

        for (i = 0; i < middleChildrenLen; i++) {
            middleHeight += middleChildren[i].height
            if (i < middleChildrenLen - 1) middleHeight += this.gap
        }

        for (i = 0; i < bottomChildrenLen; i++) {
            bottomHeight += bottomChildren[i].height
            if (i < bottomChildrenLen - 1) bottomHeight += this.gap
        }

        const width = this.width, height = this.height, gap = this.gap;

        let topY = 0, middleY = 0, bottomY = height;

        for (i = 0; i < topChildrenLen; i++) {
            const child = topChildren[i];
            child.applyLayoutPosition(
                width * child.anchor[0] - child.width * child.anchor[0],
                topY
            )
            topY += child.height + gap
        }

        for (i = bottomChildrenLen - 1; i >= 0; i--) {
            const child = bottomChildren[i];
            bottomY -= child.height;
            child.applyLayoutPosition(
                width * child.anchor[0] - child.width * child.anchor[0],
                bottomY
            )
            bottomY -= gap
        }

        // 纵向居中：用 height 而不是 width（旧实现误用了 width）
        middleY = (height - middleHeight) / 2;
        for (i = 0; i < middleChildrenLen; i++) {
            const child = middleChildren[i];
            child.applyLayoutPosition(
                width * child.anchor[0] - child.width * child.anchor[0],
                middleY
            )
            middleY += child.height + gap
        }

    }

    public onUpdate(): void {
        super.onUpdate();
        this.gapTransition.update(Time.currentTime)
    }

}
