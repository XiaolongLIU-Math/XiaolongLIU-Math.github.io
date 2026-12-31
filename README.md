# Xiaolong Liu · 数学主页

[查看主页](https://xiaolongliu-math.github.io/)　[Notes](https://xiaolongliu-math.github.io/notes/)　[Links](https://xiaolongliu-math.github.io/links/)

网站由 GitHub Actions 生成静态 HTML。要更新论文、报告和笔记，编辑下表中的文件即可。每个文件开头都有简短注释。

| 内容 | 编辑位置 |
| --- | --- |
| 个人简介、研究兴趣、邮箱、CV | [index.html](index.html) |
| 论文、合作者、状态、摘要 | [content/papers.toml](content/papers.toml) |
| 学术报告和讲义 | [content/talks.toml](content/talks.toml) |
| 笔记与其他写作 | [content/notes.toml](content/notes.toml) |
| 资源、个人主页、工具、朋友 | [content/links.toml](content/links.toml) |
| 搜索引擎使用的姓名、身份、机构 | [content/profile.json](content/profile.json) |
| 页眉、页脚、印章和导航 | [templates/layout.html](templates/layout.html) |
| 画作与集字题记 | [credits.html](credits.html) |
| 字体、颜色、手机排版 | [assets/style.css](assets/style.css) |

## 在 GitHub 网页上编辑

1. 点击上表里的文件，再点铅笔图标。选择 **Edit in place** 时可直接编辑。
2. 在合适的位置复制下方模板。保留双层方括号，替换示例值，删除不需要的可选行。行首的 `#` 表示注释。
3. 检查改动后点 **Commit changes**。提交到 `main` 会触发现有的 **Publish academic homepage** 工作流，成功后才会更新网站。

以下模板中的年份、编号和网址只用于示范，发布前请替换。

## 增加一篇论文

复制到 [papers.toml](content/papers.toml) 第一个 `[[paper]]` 之前。论文自动按年份从新到旧分组，同一年只显示一次年份。同年内按文件顺序显示。

```toml
[[paper]]
title = 'Title of the paper about $X$'
authors = ["Xiaolong Liu"]
year = 2026
pages = 30
arxiv = "2601.00001"
# status = "Submitted"
# journal = "Journal name, volume (year), pages"
# journal_url = "https://example.org/article"
abstract = '''
First paragraph. Let \(X\) be a smooth variety over $\CC$.

Second paragraph.
'''
```

- 填一次 `arxiv`，自动生成 arXiv 摘要页和直接 PDF 链接。不带 `arXiv:` 前缀。
- 多名作者按论文顺序写入 `authors = ["Author One", "Xiaolong Liu"]`。
- 只有状态或期刊信息确定后，再取消行首注释。期刊与链接分开填写，删掉不再适用的 `status` 即可。
- 如果论文没有 arXiv 编号，删除 `arxiv` 行，使用 `pdf = "https://example.org/paper.pdf"`。页数可以省略。
- 可直接写 `$...$`、`\(...\)`、`$$...$$`、`\[...\]`。保留宏 `\CC`、`\RR`、`\ZZ`。页面生成时由本地 KaTeX 排版，同时保留 MathML。[支持的命令](https://katex.org/docs/supported)
- 含反斜线的题名用单引号。若同时含英文撇号，请用三枚单引号包住，例如 `title = '''A student's note on $\CC$'''`。摘要段落之间空一行。

## 增加一场报告

复制到 [talks.toml](content/talks.toml)。日期填一次，使用不加引号的 `YYYY-MM-DD`，系统会倒序分年。可直接写 `Invited talk`。

```toml
[[talk]]
date = 2026-12-09
title = 'Title of the talk'
event = "Invited talk"
# event_url = "https://example.org/workshop"
# kind = "Short talk"
venue = "Name of university or institute"
# venue_url = "https://example.org/"
# institution = "Parent institution"
city = "Beijing, China"
# slides = "https://example.org/notes.pdf"
# slides_label = "Lecture notes"
```

报告标题、书本图标、地点图标由模板排版。`venue` 填具体场地或机构，`institution` 可补充上级单位。网址从浏览器地址栏复制，不要在 `https`、点号或斜线前加反斜线。讲义链接的默认名称是 Slides。

## 增加一份笔记

在 [notes.toml](content/notes.toml) 的 `writings` 链接下方、第一个 `[[note]]` 之前粘贴。笔记按文件顺序显示。

```toml
[[note]]
year = "2026"
title = 'Title of the notes'
pdf = "https://example.org/notes.pdf"
# remark = "In Chinese"
```

## 预览和发布

本地需要 Python 3.11 或更新版本、Node.js 18 或更新版本。项目已附排版程序、字体与图像，无需下载依赖或配置密钥。在此项目根目录执行

```sh
python3 scripts/build.py
python3 -m http.server 8775 --bind 127.0.0.1 --directory _site
```

打开 [本机预览](http://127.0.0.1:8775/)。改过内容后再执行第一行并刷新。`_site` 是生成结果，编辑源文件才能让改动长期生效。

- 构建会先完成所有页面和公式的检查，成功后再替换本地输出。错误信息中的 TOML 文件名及条目编号可用来定位问题。
- 现有 [Pages 工作流](.github/workflows/pages.yml) 使用 `python3 scripts/build.py`。它会传入公开网址，生成规范链接、个人与论文结构化数据、`robots.txt` 和 `sitemap.xml`。
- 保留根目录的 Google 验证文件。修改页面内容无需重做所有权验证。
- `chunqiu-jingwei/` 是独立项目。构建只原样复制，不注入数学站的头部、脚本或样式。

## 图像与排版来源

- 背景取自南京博物院藏明徐渭《雜花圖》卷的芭蕉局部，取景见[之境美术馆整卷图版](https://zhijing.art/xuwei-za-hua-tu.html)。用原画裁切、降低纸色与墨色浓度。未重绘。肖像沿用原站照片。
- 姓名是集字。「劉」取[《劉明仲墨竹賦》刻帖题首](https://m.zitiewang.com/shufa/huang4276.htm)，载于清刻《黃文節公法書石刻》，题首书者未单独确证。「曉」「龍」取[国立故宫博物院藏黄庭坚《松風閣詩》卷](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P)中「曉見寒溪」「蛟龍纏」，[图版](https://m.zitiewang.com/shufa/song50593.htm)。三个字取自不同位置，已去底并调整字距。
- 朱印沿用哈佛燕京图书馆藏《金石韻府》的[「劉」字](https://codh.rois.ac.jp/tensho/unicode/U%2B5289/#TE00001)，[原图](https://codh.rois.ac.jp/tensho/book/TE00001/characters/U+5289/U+5289_TE00001_0087_1_X2894_Y1980.jpg)来自『篆書字体データセット』（国文学研究資料館が複数の機関から収集／CODH・DHII加工）[doi:10.20676/00000390](https://doi.org/10.20676/00000390)。从朱笔提取、调色并配边，印章和衍生图标按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 分享。
- 字体记录与授权文件在 [assets/fonts](assets/fonts/)。公式由项目内的 KaTeX 排版，见 [MIT 许可](assets/math/KATEX-LICENSE.txt)。
