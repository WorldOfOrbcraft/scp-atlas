// Credits and licence: every SCP Wiki page the atlas draws on with its authors, link, revision and revision time;
// the geographic data; what the licence asks of reusers.
import {loadFullPack, useAsync} from '../data/load'
import {SourceLine} from '../credits'
import {t, type Language} from '../i18n'

export default function CreditsPage({language}: {language: Language}) {
  const {value: pack, error} = useAsync(loadFullPack, [])
  document.title = `${t('credits', language)} · ${t('title', language)}`
  const wiki = (pack?.sources ?? []).filter(s => s.publisher === 'SCP Wiki').sort((a, b) => a.title.localeCompare(b.title, 'en', {numeric: true}))
  const other = (pack?.sources ?? []).filter(s => s.publisher !== 'SCP Wiki')
  return (
    <article className="entry">
      <h1>{t('credits', language)}</h1>
      {language === 'zh' ? <>
        <p>本站是非官方、非商业的爱好者项目，与 SCP Wiki 及其工作人员无关联。SCP 基金会是 SCP Wiki 社区的协作虚构作品。</p>
        <p>站上所有设定内容均由本站用自己的话概述，衍生自 SCP Wiki（<a href="https://scp-wiki.wikidot.com" rel="noopener">scp-wiki.wikidot.com</a>），
          以 <a href="https://creativecommons.org/licenses/by-sa/3.0/" rel="noopener">CC BY-SA 3.0</a> 授权。再利用时须保留下列署名并沿用同一许可。
          本站不使用 SCP Wiki 的任何图片、徽标或字体。站点代码以 MIT 许可发布。</p>
        <p>SCP Wiki 没有统一正史：不同页面可能互相矛盾。本站逐条注明所依据的页面，矛盾之处并列而不取舍。地图上的点由编者按原文所述真实地名定位，并注明定位精度。</p>
      </> : <>
        <p>This is an unofficial, non-commercial fan project, not affiliated with the SCP Wiki or its staff. The SCP Foundation is the collaborative fiction of the SCP Wiki community.</p>
        <p>All setting content here is summarised in the site's own words from the SCP Wiki (<a href="https://scp-wiki.wikidot.com" rel="noopener">scp-wiki.wikidot.com</a>) and is licensed
          under <a href="https://creativecommons.org/licenses/by-sa/3.0/" rel="noopener">CC BY-SA 3.0</a>. Reuse must keep the credits below and the same licence. The site uses no images, logos or fonts from the SCP Wiki. The site's code is MIT-licensed.</p>
        <p>The SCP Wiki has no single canon: pages may disagree. Each entry names the pages it rests on, and disagreements are shown side by side. Points on the map are placed by the editors on the real place a page names, with the precision recorded.</p>
      </>}
      <h2>{t('measured', language)}</h2>
      <ul className="plain">{other.map(s => <SourceLine key={s.id} source={s} language={language} />)}</ul>
      <h2>SCP Wiki <span className="muted small">{wiki.length}</span></h2>
      {error && <p className="empty">{String(error)}</p>}
      {!pack && !error && <p className="empty">{t('loading', language)}</p>}
      <ul className="plain credits">{wiki.map(s => <SourceLine key={s.id} source={s} language={language} />)}</ul>
    </article>
  )
}
