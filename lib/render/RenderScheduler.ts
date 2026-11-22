import type { Disposable } from "./graphic/core/Disposable";

export class DisposableScheduler {

    private static disposables: Disposable[] = []

    public static schedule(disposable: Disposable) {
        this.disposables.push(disposable)
    }

    public static execute() {
        if (this.disposables.length <= 0) {
            return
        }
        const disposables = this.disposables
        for (let i = 0; i < disposables.length; i++) {
            disposables[i].dispose()
        }
        disposables.length = 0
    }

}
