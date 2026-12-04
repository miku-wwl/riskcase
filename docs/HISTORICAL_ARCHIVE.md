# 历史工程归档

精简前的 412 个跟踪文件已在 GitHub 按原始 Blob 逐一恢复并校验。

- [带注释标签 `archive/pre-learning-slim-2026-12-05`](https://github.com/miku-wwl/riskcase/tree/archive/pre-learning-slim-2026-12-05)
- [固定源码 `70b848e79fda3dc78009148719f9bfc9a0310949`](https://github.com/miku-wwl/riskcase/tree/70b848e79fda3dc78009148719f9bfc9a0310949)
- [归档 Release 与逐文件 SHA-256 清单](https://github.com/miku-wwl/riskcase/releases/tag/archive/pre-learning-slim-2026-12-05)

## 现行教材与学习入口

- [93 页教材](../manual/dist/RiskCase-Financial-Risk-Management-Engineering-Textbook.pdf)和[应用架构与运行说明](../README.md)。

## 历史材料

- [127-page Round 3 textbook](https://github.com/miku-wwl/riskcase/blob/2177004a39a534ee1796b8391a590763cce62fc2/manual/dist/RiskCase-Financial-Risk-Management-Engineering-Textbook.pdf)。
- [完整教材资产与构建工具](https://github.com/miku-wwl/riskcase/tree/70b848e79fda3dc78009148719f9bfc9a0310949/manual)，按 [Round 4 出版提交的重建说明](https://github.com/miku-wwl/riskcase/blob/70b848e79fda3dc78009148719f9bfc9a0310949/manual/README.md) 获取固定前端源码。
- [Round 2 工程资料](https://github.com/miku-wwl/riskcase/tree/70b848e79fda3dc78009148719f9bfc9a0310949/docs/round-2)及 [Round 3 工程与性能证据](https://github.com/miku-wwl/riskcase/tree/70b848e79fda3dc78009148719f9bfc9a0310949/docs/round-3)。

在现有仓库中建立单独的历史检出后，可以按原版文档读取源码及实验材料。需要核对原始 Git 字节时，可用文件清单中的 Blob ID 执行 `git cat-file blob <id>`。

```sh
git fetch origin tag archive/pre-learning-slim-2026-12-05
git worktree add --detach ../riskcase-history 70b848e79fda3dc78009148719f9bfc9a0310949
```

本轮状态为 `HISTORICAL_EVIDENCE_PRESERVED` 和 `HISTORICAL_EXPERIMENTS_NOT_RERUN`。已归档的历史安全发现以原报告为准。
