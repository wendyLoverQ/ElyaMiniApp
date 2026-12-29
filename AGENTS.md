# MiniApp 开发规则

1. 只能在 `main` 分支开发、提交和推送，禁止新建或切换到其他开发分支。
2. 禁止通过 worktree、临时分支、集成分支或其他工作副本绕过本规则。
3. 修改前确认当前分支为 `main` 并同步 `origin/main`，保留现有未提交改动；发生冲突时在 `main` 处理。
4. 清理已有分支前确认其提交和未提交改动已保留；清理后本地及远端均只保留 `main`，不得丢弃未完成的工作。
5. 新 APP 使用当前运行 Elya 的 bundled CLI 导入；已有 APP 必须通过 `elya-cli update skin <原资源ID> <update.json> --json` 原位更新。载荷为 `{"operation":"content","value":{"filePath":"新版完整目录绝对路径","packageVersion":"新的版本号","coverMode":"package"}}`。先 detect 和 get 确认对象，成功后再次 get 核对相同 ID 与版本。
6. 内容更新保留资源 ID、工坊 publication、桌宠绑定、分类、存档、设置和授权。禁止用删除再导入、手工覆盖安装目录或新 ID 副本代替更新；不支持更新或命令失败时如实报告。工坊订阅内容只能由作者更新同一发布条目，再由 Steam 分发；CLI 本地更新不等于发布。
