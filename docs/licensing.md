# Licensing / 许可

Checked 2026-12-11 against the SCP Wiki's own pages. 2026-12-11 对照 SCP Wiki 原页核对。

## Conclusion / 结论

The SCP Wiki's text is licensed CC BY-SA 3.0, which allows anyone to make and publish derivative works, provided each
work is credited and the derivative is released under the same licence. This atlas is such a derivative: every
summary it shows is written for the site in its own words, credits the page it draws on (title, authors, link,
revision and the date of that revision), and is released under CC BY-SA 3.0. The repository is public. It uses no
images from the wiki at all, so the separate image rules and the SCP-173 likeness restriction do not come into play.

SCP Wiki 文本以 CC BY-SA 3.0 授权，允许任何人制作并发布衍生作品，条件是逐条署名、衍生作品沿用同一许可。本站即此类衍生作品：
所有条目概述都是本站用自己的话写成，逐条署明所依据页面（标题、作者、链接、修订号及修订日期），并以 CC BY-SA 3.0 发布。
仓库公开。本站不使用 Wiki 上的任何图片，因此图片单独许可的规则以及 SCP-173 形象的限制不涉及本站。

## Sources read / 核对的原文

| Page | URL | Read | robots.txt |
|---|---|---|---|
| Licensing Guide | https://scp-wiki.wikidot.com/licensing-guide | 2026-12-11 | allowed |
| Image Use Policy | https://scp-wiki.wikidot.com/image-use-policy | 2026-12-11 | allowed |
| Site Rules (§ II.7, AI-generated content) | https://scp-wiki.wikidot.com/site-rules (revision 101, last edited 2026-11-24) | 2026-12-11 | allowed |

`https://scp-wiki.wikidot.com/licensing-master-list` and `https://scp-wiki.wikidot.com/ai-generated-content-policy`
returned 404 on that day; neither page exists under those names.

## robots.txt / robots.txt 核对

Checked 2026-12-11, before relying on each host; a host that refuses AI agents would not be fetched at all.
2026-12-11 核对；凡拒绝 AI 代理的来源一律不抓取。

| Host | robots.txt | Result | Use |
|---|---|---|---|
| SCP Wiki | https://scp-wiki.wikidot.com/robots.txt | allowed — `User-agent: *` disallows only nested paging paths (`/*/p/*/p/` and the like) and one named crawler (`voltron`); nothing for ClaudeBot, no wildcard AI refusal, no `ai-train=no` | article pages and footers, read one at a time with a pause (`scripts/sources/fetch.ts`) |
| Crom API | https://api.crom.avn.sh/robots.txt | none — 404 (no robots.txt) | attribution metadata (authors, rewriters, translators) through its GraphQL endpoint |
| Natural Earth | https://www.naturalearthdata.com/robots.txt | allowed — only `/wp-admin/` disallowed | none fetched from the site: the boundaries come from the `world-atlas` npm package, the Chinese names from the Natural Earth 5.1.2 release files |

## Key terms (short quotes) / 关键条款（短引）

Text licence (page footer): "Unless otherwise stated, the content of this page is licensed under Creative Commons
Attribution-ShareAlike 3.0 License."

Attribution must include (Licensing Guide): "The name of the work referenced", "The author's name, or whatever they
wish to be known as", and "A link back to the source material." For general ideas — the Foundation itself, a Group
of Interest — the guide asks for credit to the wiki; for a specific article, credit to that article and the wiki.

Share-alike (Licensing Guide): "you MUST release your work under CC-BY-SA 3.0. You simply can't change the license to
something else." and "It is not enough to simply attribute the SCP Foundation."

Commercial use (Licensing Guide): "You can sell the remixes you make based on the SCP Foundation." The exception is
the original SCP-173 image, based on Izumi Kato's *Untitled 2004*, which the guide says "SHOULD NOT BE USED FOR
COMMERCIAL PURPOSES".

Images (Image Use Policy): images are licensed one by one and listed in each page's licensing box; all-rights-reserved,
NC and ND images are not allowed on the wiki, and "Images that are AI generated are not allowed, unless otherwise
stated."

AI-generated content (Site Rules § II.7.1): "The use of generative machine learning models to generate or edit user
facing content is banned." The rule names where it applies: "the SCP Foundation Wiki, the associated forums, or any
official Sandbox". It says nothing about derivative works published elsewhere, and the CC BY-SA licence on the text
cannot add such a condition.

## How this site complies / 本站如何遵守

- **Same licence for content.** Everything under `content/` and every text the site shows from it is CC BY-SA 3.0
  (see `LICENSE.md`). The site's code is MIT; the two are kept apart in `LICENSE.md`.
  **内容同许可**：`content/` 下的一切及站上由其生成的文字均为 CC BY-SA 3.0；代码为 MIT，二者在 `LICENSE.md` 中分开写明。
- **Credit per entry.** Each entry lists the page(s) it is based on with the title, every author the wiki's
  attribution metadata names (read through the Crom API, which indexes it), a link, the revision number and the
  time that revision was made. `content/sources.json` holds these records; the site prints them under every entry
  and on the credits page. **逐条署名**：每个条目列出依据页面的标题、全部作者、链接、修订号与修订时间。
- **Own words.** Summaries are written for the site and do not reproduce passages of the articles; short quotations
  are limited to place names and designations as the pages state them. **用自己的话写**，不整段搬运。
- **No images, logos or fonts from the wiki.** The site draws its own map and uses no SCP logo, no wiki image, and so
  nothing from the SCP-173 likeness. **不托管任何 Wiki 图片、徽标或字体。**
- **Unofficial and non-commercial.** Every page says the site is an unofficial fan project, not affiliated with the
  SCP Wiki, and carries no advertising or sales. (CC BY-SA would allow sales; the site chooses not to.)
  **每页声明非官方、非商业。**
- **Canon is plural.** The SCP Wiki has no single canon. Where pages disagree, the site shows each page's version
  with its own credit and marks the disagreement, rather than choosing one silently.
- **AI rule respected where it applies.** The site's summaries are drafted with machine help and checked against the
  pages by its editors. Nothing is posted to the SCP Wiki, its forums or sandboxes, which is where § II.7 applies.

## Geographic base data / 地理底图

Country boundaries come from Natural Earth 1:50m Admin 0 (version 4.1.0, public domain), as redistributed by the
`world-atlas` package (ISC licence, © Michael Bostock). Chinese country names come from the `NAME_ZH` field of Natural
Earth 5.1.2 (public domain). These are measured geographic data and are labelled so on the map, apart from the
setting's facilities and events, which are fiction taken from the wiki.
国界取自 Natural Earth 1:50m（公有领域），经 `world-atlas`（ISC）再分发；中文国名取自 Natural Earth 5.1.2 的 NAME_ZH。

The Great Britain mainland and southern coastal islands use the 1:10m Admin 0 geometry from the same
`world-atlas` release. The 12 southern Britain reference points use the Natural Earth 5.1.2
[Populated Places](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/)
release. Each point identifies its row by `NE_ID`. Names and representative coordinates are the only
fields displayed. The layer provides real-world context for the Cornwall records.

大不列颠岛及南部近岸岛屿采用同一 `world-atlas` 版本的 1:10m 几何。新增的 12 个英国南部
参照点取自 Natural Earth 5.1.2 的地名数据，详情中列出来源记录的 `NE_ID`、双语地名和代表点坐标。
这些是测量地理数据，地图上与虚构的站点和事件分开标注。

Coordinates of facilities and events are placed by the editors on the real place the wiki page names (a city, a
county, a park); the page's own wording is kept beside each point, and the precision of the placement is recorded.
站点与事件的坐标由编者按 Wiki 原文所述的真实地名定位，旁附原文地名与定位精度。
