// {"id":3,"ver":"1.0.0","libVer":"1.0.0","author":"lnreader","repo":"","dep":[]}

const BASE = 'https://lightnovelworld.org';

function parseCards(doc) {
    var cards = doc.select('.recommendation-card');
    return cards.map(function(card) {
        var n = Novel();
        var linkEl = card.selectFirst('a.card-cover-link');
        var href = linkEl ? linkEl.attr('href') : '';
        n.link = href.startsWith('http') ? href : BASE + href;
        var titleEl = card.selectFirst('h3.card-title');
        n.title = titleEl ? titleEl.text().trim() : '';
        var img = card.selectFirst('.card-cover img');
        if (img) {
            var src = img.attr('src');
            n.coverURL = src ? (src.startsWith('http') ? src : BASE + src) : null;
        } else {
            n.coverURL = null;
        }
        n.author = null;
        n.genres = [];
        return n;
    });
}

var listings = [
    Listing('New', true, function(data) {
        var page = data[PAGE_INDEX] || 1;
        var doc = GETDocument(BASE + '/genre-all/?order=new&page=' + page);
        return parseCards(doc);
    }),

    Listing('Popular', true, function(data) {
        var page = data[PAGE_INDEX] || 1;
        var doc = GETDocument(BASE + '/genre-all/?order=popular&page=' + page);
        return parseCards(doc);
    }),
];

function search(data) {
    var query = data[QUERY] || '';
    var page = data[PAGE_INDEX] || 1;
    var doc = GETDocument(BASE + '/search/?q=' + encodeURIComponent(query) + '&page=' + page);
    return parseCards(doc);
}

function statusFromLabel(label) {
    var s = (label || '').toUpperCase();
    if (s.includes('ONGOING'))   return 1;
    if (s.includes('COMPLETED')) return 2;
    if (s.includes('HIATUS'))    return 3;
    if (s.includes('DROPPED') || s.includes('ABANDONED')) return 4;
    return 0;
}

function parseNovel(url) {
    var doc = GETDocument(url);

    var info = NovelInfo();
    info.link = url;

    var titleEl = doc.selectFirst('h1.novel-title');
    info.title = titleEl ? titleEl.text().trim() : '';

    var coverEl = doc.selectFirst('img.novel-cover');
    if (coverEl) {
        var coverSrc = coverEl.attr('src');
        info.coverURL = coverSrc ? (coverSrc.startsWith('http') ? coverSrc : BASE + coverSrc) : null;
    } else {
        info.coverURL = null;
    }

    var authorEl = doc.selectFirst('.novel-author .author-link');
    info.author = authorEl ? authorEl.text().trim() : null;

    var descEl = doc.selectFirst('.summary-section .summary-content');
    info.description = descEl ? descEl.html() : null;

    var statusEl = doc.selectFirst('.status-badge');
    info.status = statusFromLabel(statusEl ? statusEl.text().trim() : '');

    var genreEls = doc.select('.genre-tags span.genre-tag');
    info.genres = genreEls.map(function(el) { return el.text().trim(); });

    var novelBase = url.endsWith('/') ? url : url + '/';
    var allRows = [];
    var chapPage = 1;
    var PAGE_SIZE = 50;
    while (true) {
        var chaptersDoc = GETDocument(novelBase + 'chapters/?page=' + chapPage);
        var rows = chaptersDoc.select('.chapter-card');
        allRows = allRows.concat(rows);
        if (rows.length < PAGE_SIZE) break;
        chapPage++;
    }

    info.chapters = allRows.map(function(row, i) {
        var ch = NovelChapter();
        var numEl = row.selectFirst('.chapter-number');
        var chapterNumber = numEl ? numEl.text().trim() : String(i + 1);
        ch.link = novelBase + 'chapter/' + chapterNumber + '/';
        var titleEl = row.selectFirst('.chapter-info h3.chapter-title');
        ch.title = titleEl ? titleEl.text().trim() : '';
        var timeEl = row.selectFirst('.chapter-info p.chapter-time');
        ch.releaseDate = timeEl ? timeEl.text().trim() : null;
        ch.order = i;
        return ch;
    });

    return info;
}

function getPassage(url) {
    var doc = GETDocument(url);
    var content = doc.selectFirst('#chapterText');
    if (!content) throw new Error('Chapter content not found at: ' + url);
    // Only <p> tags are selected (not a blacklist of ad/script elements) because the app's
    // DOMBridge has no remove() method; non-<p> structural content (e.g. <hr>, <blockquote>)
    // is intentionally dropped as a side effect.
    var paragraphs = content.select('p');
    return paragraphs.map(function(p) { return '<p>' + p.html() + '</p>'; }).join('');
}
