// ExtensionSDK/examples/RoyalRoad.js
// {"id":1,"ver":"1.0.0","libVer":"1.0.0","author":"lnreader","repo":"","dep":[]}
//
// Canonical reference extension for LNReader.
// Primary idiom: GETDocument(url) for all GET requests.
// Use fetch(url, { method: 'POST', headers: {...} }) only when you need custom headers or POST.

const BASE = 'https://www.royalroad.com';

// Shared helper: extract Novel() objects from a parsed listing page.
// Accepts an already-parsed ElementHandle (not a URL) so listings can reuse it.
function parseCards(doc) {
    const cards = doc.select('.fiction-list-item');
    return cards.map(function(card) {
        const n = Novel();
        const titleEl = card.selectFirst('.fiction-title a');
        n.title = titleEl ? titleEl.text().trim() : '';
        n.link  = titleEl ? BASE + titleEl.attr('href') : '';
        const img = card.selectFirst('img');
        n.coverURL = img ? img.attr('src') : null;
        const authorEl = card.selectFirst('.author');
        n.author = authorEl ? authorEl.text().trim().replace(/^by\s+/i, '') : null;
        const tagEls = card.select('.tags a');
        n.genres = tagEls.map(function(t) { return t.text().trim(); });
        return n;
    });
}

// Scoped to .search-page to avoid picking up sidebar/recommendation cards.
function parseSearchCards(doc) {
    const container = doc.selectFirst('.search-page');
    if (!container) return [];
    return parseCards(container);
}

function statusFromLabel(label) {
    const s = (label || '').toUpperCase();
    if (s.includes('ONGOING'))   return 1; // PUBLISHING
    if (s.includes('COMPLETED')) return 2; // COMPLETED
    if (s.includes('HIATUS'))    return 3; // PAUSED
    if (s.includes('STUB'))      return 4; // ABANDONED
    return 0;                              // UNKNOWN
}

var listings = [
    Listing('Latest Updates', true, function(data) {
        const page = data[PAGE_INDEX] || 1;
        const doc = GETDocument(BASE + '/fictions/latest-updates?page=' + page);
        return parseCards(doc);
    }),

    Listing('Popular', true, function(data) {
        const page = data[PAGE_INDEX] || 1;
        const doc = GETDocument(BASE + '/fictions/best-rated?page=' + page);
        return parseCards(doc);
    }),

    Listing('New Releases', true, function(data) {
        const page = data[PAGE_INDEX] || 1;
        const doc = GETDocument(BASE + '/fictions/new-releases?page=' + page);
        return parseCards(doc);
    }),
];

function parseNovel(url) {
    const doc = GETDocument(url);

    const info = NovelInfo();
    const titleEl = doc.selectFirst('h1.font-white');
    info.title = titleEl ? titleEl.text().trim() : '';
    info.link  = url;

    const authorEl
    = doc.selectFirst('.fic-title a.font-white');
    info.author = authorEl ? authorEl.text().trim() : null;

    const coverEl = doc.selectFirst('.cover-art-container img');
    info.coverURL = coverEl ? coverEl.attr('src') : null;

    const descEl = doc.selectFirst('.description .hidden-content');
    info.description = descEl ? descEl.html() : null;

    const labelEls = doc.select('.label-sm');
    var statusText = '';
    labelEls.forEach(function(el) {
        var t = el.text().trim();
        if (t === 'ONGOING' || t === 'COMPLETED' || t === 'HIATUS' || t === 'STUB') {
            statusText = t;
        }
    });
    info.status = statusFromLabel(statusText);

    const rows = doc.select('.chapter-row');
    info.chapters = rows.map(function(row, i) {
        const ch = NovelChapter();
        const linkEl = row.selectFirst('td a');
        ch.title = linkEl ? linkEl.text().trim() : '';
        ch.link  = linkEl ? BASE + linkEl.attr('href') : '';
        const timeEl = row.selectFirst('time');
        ch.releaseDate = timeEl ? timeEl.attr('datetime') : null;
        ch.order = i;
        return ch;
    });

    return info;
}

function getPassage(url) {
    const doc = GETDocument(url);
    const content = doc.selectFirst('.chapter-inner.chapter-content');
    if (!content) throw new Error('Chapter content not found at: ' + url);
    return content.html();
}

function search(data) {
    const query = data[QUERY] || '';
    const page  = data[PAGE_INDEX] || 1;
    const doc = GETDocument(
        BASE + '/fictions/search?title=' + encodeURIComponent(query) + '&page=' + page
    );
    return parseSearchCards(doc);
}
