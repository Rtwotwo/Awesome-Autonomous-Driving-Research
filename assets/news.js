const host = document.querySelector('#newsList');
const types = {'paper':'论文','technical-report':'技术报告','whitepaper':'白皮书'};
try {
  const response = await fetch('data/news.json');
  if (!response.ok) throw new Error('News unavailable');
  const entries = await response.json();
  host.replaceChildren();
  for (const item of entries.sort((a,b) => b.published.localeCompare(a.published)).slice(0, 12)) {
    const card = document.createElement('article'); card.className = 'news-card';
    const meta = document.createElement('p');
    meta.textContent = `${item.published} · ${types[item.type] || item.type}${item.company ? ' · ' + item.company : ''}${item.backfill ? ' · 历史补录' : ''}`;
    const title = document.createElement('h3'); const link = document.createElement('a');
    const url = new URL(item.url);
    if (url.protocol !== 'https:') throw new Error('Invalid source URL');
    link.href = url.href; link.textContent = item.title; link.target = '_blank'; link.rel = 'noopener noreferrer'; title.append(link);
    const summary = document.createElement('p'); summary.textContent = item.summary;
    const discovered = document.createElement('small'); discovered.textContent = `收录：${item.discovered}`;
    card.append(meta, title, summary, discovered); host.append(card);
  }
  if (!entries.length) host.textContent = '暂无已核验更新。';
} catch (error) { host.textContent = 'News 暂时无法加载，请查看每日归档。'; console.error(error); }
