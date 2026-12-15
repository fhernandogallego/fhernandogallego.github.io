document.querySelector('#year').textContent = String(new Date().getFullYear());

const spanish = document.documentElement.lang === 'es';
const scholarDataUrl = '/data/scholar.json';
const normalizeTitle = value => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const publicationList = document.querySelector('.publication-list');
const publicationSort = document.querySelector('#publication-sort');

const sortPublications = order => {
  if (!publicationList) return;
  const rows = [...publicationList.querySelectorAll('.publication')];
  rows.sort((left, right) => {
    const primary = order === 'year'
      ? Number(right.dataset.year || 0) - Number(left.dataset.year || 0)
      : Number(right.dataset.citations || 0) - Number(left.dataset.citations || 0);
    if (primary) return primary;
    const secondary = order === 'year'
      ? Number(right.dataset.citations || 0) - Number(left.dataset.citations || 0)
      : Number(right.dataset.year || 0) - Number(left.dataset.year || 0);
    if (secondary) return secondary;
    return left.textContent.localeCompare(right.textContent, document.documentElement.lang);
  });
  rows.forEach(row => publicationList.append(row));
};

publicationSort?.addEventListener('change', event => sortPublications(event.target.value));

fetch(scholarDataUrl, { cache: 'no-store' })
  .then(response => {
    if (!response.ok) throw new Error(`Scholar data unavailable: ${response.status}`);
    return response.json();
  })
  .then(data => {
    [
      'total_citations',
      'citations_5y',
      'hindex',
      'hindex5y',
      'i10index',
      'i10index5y',
      'citations_current_year'
    ].forEach(key => {
      if (data[key] === null || data[key] === undefined) return;
      document.querySelectorAll(`[data-scholar="${key}"]`).forEach(element => {
        element.textContent = new Intl.NumberFormat(document.documentElement.lang).format(data[key]);
      });
    });
    if (data.updated_at) {
      const date = data.updated_at.slice(0, 10);
      document.querySelectorAll('[data-scholar-updated]').forEach(element => {
        element.dateTime = date;
        element.textContent = date;
      });
    }
    const publicationsById = new Map((data.publications || []).map(paper => [paper.author_pub_id, paper]));
    const publicationsByTitle = new Map((data.publications || []).map(paper => [normalizeTitle(paper.title), paper]));
    document.querySelectorAll('[data-publication-count]').forEach(element => {
      element.textContent = new Intl.NumberFormat(document.documentElement.lang).format(publicationsById.size);
    });
    document.querySelectorAll('.publication').forEach(publication => {
      const title = publication.querySelector('[itemprop="headline"]')?.textContent;
      const paper = publicationsById.get(publication.dataset.scholarId) || (title ? publicationsByTitle.get(normalizeTitle(title)) : null);
      if (!paper || paper.citations === null || paper.citations === undefined) return;
      publication.dataset.citations = paper.citations;
      let citations = publication.querySelector('[data-scholar-citations]');
      if (!citations) {
        citations = document.createElement('span');
        citations.className = 'citation-live';
        citations.dataset.scholarCitations = '';
        publication.querySelector('.pub-citations a')?.append(citations);
      }
      citations.textContent = new Intl.NumberFormat(document.documentElement.lang).format(paper.citations);
    });
    sortPublications(publicationSort?.querySelector('input:checked')?.value || 'citations');
  })
  .catch(error => console.info(error.message));

// Keep all entries accessible when JavaScript is unavailable.
const archive = document.querySelector('.archive');
if (archive) {
  const groups = [...archive.querySelectorAll('.year-group, .project-group')];
  const byYear = !!archive.querySelector('.year-group');
  const filters = document.createElement('div');
  filters.className = 'archive-filters';
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', archive.getAttribute('aria-label'));
  const all = spanish ? (byYear ? 'Todos los años' : 'Todos') : (byYear ? 'All years' : 'All');
  for (const group of [null, ...groups]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = group ? group.querySelector('h2').textContent : all;
    button.setAttribute('aria-pressed', String(!group));
    button.addEventListener('click', () => {
      for (const item of groups) item.hidden = !!group && item !== group;
      for (const choice of filters.children) choice.setAttribute('aria-pressed', String(choice === button));
    });
    filters.append(button);
  }
  archive.before(filters);
}
