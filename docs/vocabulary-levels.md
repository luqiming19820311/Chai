# 词汇等级数据

`data/vocab-levels.json` 是浏览器运行时使用的紧凑累计等级索引，数字越小表示词汇越基础。

数据来源：

- 教育部《普通高中英语课程标准（2017 年版 2020 年修订）》附录 2：无星、单星、双星词分别对应义务教育、高中必修、选择性必修。
- [ECDICT](https://github.com/skywind3000/ECDICT) 的 `zk`、`gk`、`cet4`、`cet6`、`ky` 考试标签（MIT License）。
- 项目现有 `data/word-frequency.json`，作为“只标进阶”档位的最后一层常用词过滤。

生成命令：

```bash
python3 scripts/build-vocab-levels.py \
  --curriculum-pdf /path/to/high-school-standard.pdf \
  --ecdict-csv /path/to/ecdict.csv \
  --common-words data/word-frequency.json \
  --output data/vocab-levels.json
```

生成后的 JSON 随扩展离线打包；扩展运行时不会访问网络。
