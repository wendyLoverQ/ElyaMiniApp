# MiniApp 开发规则

1. 只能在 `main` 分支开发、提交和推送，禁止新建或切换到其他开发分支。
2. 禁止通过 worktree、临时分支、集成分支或其他工作副本绕过本规则。
3. 每次开发、修复或更新任何 Mini App，必须在写代码或修改任何文件前，先确认当前分支为 `main`、`origin` 指向正式仓库 `wendyLoverQ/ElyaMiniApp`，检查并保留已有未提交改动，然后执行 `git pull --ff-only origin main` 拉取最新代码。即使上次已拉取或本地显示已同步，本次也不得跳过。拉取失败、分支分叉或存在冲突时，停止本次开发并说明原因；只在 `main` 上解决同步问题，同步成功后再开始修改。禁止覆盖或丢弃已有改动。
4. 清理已有分支前确认其提交和未提交改动已保留；清理后本地及远端均只保留 `main`，不得丢弃未完成的工作。
5. 新 APP 使用当前运行 Elya 的 bundled CLI 导入；已有 APP 必须通过 `elya-cli update skin <原资源ID> <update.json> --json` 原位更新。载荷为 `{"operation":"content","value":{"filePath":"新版完整目录绝对路径","packageVersion":"新的版本号","coverMode":"package"}}`。先 detect 和 get 确认对象，成功后再次 get 核对相同 ID 与版本。
6. 内容更新保留资源 ID、工坊 publication、桌宠绑定、分类、存档、设置和授权。禁止用删除再导入、手工覆盖安装目录或新 ID 副本代替更新；不支持更新或命令失败时如实报告。工坊订阅内容只能由作者更新同一发布条目，再由 Steam 分发；CLI 本地更新不等于发布。
