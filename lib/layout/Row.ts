import { anchor } from "../drawable/Anchor"
import { Invalidation } from "../drawable/Invalidation"
import { Time } from "../render/Time"
import { ObjectTransition } from "../transition/Transition"
import { ViewGroup } from "../view/ViewGroup"
import type { View } from "../view/View"


/**
 * 横向排列容器：按 `anchor` 把子节点分到左/中/右三段。
 * 分桶策略与 `Column` 一致：每个布局周期从 `children` 重建，避免增量维护导致的顺序/归属错乱。
 */
export class Row extends ViewGroup {

    private readonly leftChildren: View[] = []

    private readonly centerChildren: View[] = []

    private readonly rightChildren: View[] = []

    private _gap: number = 0

    public set gap(gap: number) {
        this._gap = gap
        this.invalidate(Invalidation.Position)
    }

    public get gap(): number {
        return this._gap
    }

    private gapTransition = new ObjectTransition(this, "gap")

    public gapBegin(delay: number = 0) {
        this.gapTransition.setStartTime(Time.currentTime + delay)
        return this.gapTransition
    }

    private rebuildBuckets(): void {
        const left = this.leftChildren, center = this.centerChildren, right = this.rightChildren
        left.length = 0
        center.length = 0
        right.length = 0

        const children = this.children
        for (let i = 0; i < children.length; i++) {
            const child = children[i]
            const a = child.anchor
            if (anchor.isLeft(a)) {
                left.push(child)
            } else if (anchor.isHorizontalCenter(a)) {
                center.push(child)
            } else {
                right.push(child)
            }
        }
    }

    protected onLayoutChildren() {
        this.rebuildBuckets()

        const leftChildrenLen = this.leftChildren.length,
            centerChildrenLen = this.centerChildren.length,
            rightChildrenLen = this.rightChildren.length,
            leftChildren = this.leftChildren,
            centerChildren = this.centerChildren,
            rightChildren = this.rightChildren
        let i = 0

        // 计算各部分的宽度（包括间距）
        let leftWidth = 0, centerWidth = 0, rightWidth = 0

        for (i = 0; i < leftChildrenLen; i++) {
            leftWidth += leftChildren[i].width
            if (i < leftChildrenLen - 1) leftWidth += this.gap
        }

        for (i = 0; i < centerChildrenLen; i++) {
            centerWidth += centerChildren[i].width
            if (i < centerChildrenLen - 1) centerWidth += this.gap
        }

        for (i = 0; i < rightChildrenLen; i++) {
            rightWidth += rightChildren[i].width
            if (i < rightChildrenLen - 1) rightWidth += this.gap
        }

        const width = this.width, height = this.height,
            gap = this.gap

        let leftX = 0, centerX = 0, rightX = width

        // 布局左侧子元素
        for (i = 0; i < leftChildrenLen; i++) {
            const child = leftChildren[i]
            child.applyLayoutPosition(
                leftX,
                height * child.anchor[1] - child.height * child.anchor[1]
            )
            leftX += child.width + gap
        }

        // 布局右侧子元素（从右向左）
        for (i = rightChildrenLen - 1; i >= 0; i--) {
            const child = rightChildren[i]
            rightX -= child.width
            child.applyLayoutPosition(
                rightX,
                height * child.anchor[1] - child.height * child.anchor[1]
            )
            rightX -= gap
        }

        // 布局中间子元素
        centerX = (width - centerWidth) / 2
        for (i = 0; i < centerChildrenLen; i++) {
            const child = centerChildren[i]
            child.applyLayoutPosition(
                centerX,
                height * child.anchor[1] - child.height * child.anchor[1]
            )
            centerX += child.width + gap
        }
    }

    public onUpdate(): void {
        super.onUpdate()
        this.gapTransition.update(Time.currentTime)
    }

}
