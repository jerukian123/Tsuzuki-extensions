// ExtensionSDK/examples/NovelFire.js
// {"id":2,"ver":"1.0.0","libVer":"1.0.0","author":"lnreader","repo":"","dep":[]}

const BASE = 'https://novelfire.net';

function isCloudflarePage(html) {
    return html.includes('cf-browser-verification') ||
           html.includes('Just a moment') ||
           html.includes('cf_chl_opt') ||
           html.includes('Checking your browser');
}

function getDoc(url) {
    var res = fetch(url);
    var html = res.text();
    if (isCloudflarePage(html)) {
        cloudflareBypass(url);
        res = fetch(url);
        html = res.text();
    }
    if (!res.ok) {
        throw new Error('HTTP ' + res.status + ' fetching: ' + url);
    }
    var doc = Document(html);
    if (!doc) throw new Error('Failed to parse page at: ' + url);
    return doc;
}

function parseCards(doc) {
    var cards = doc.select('li.novel-item');
    return cards.map(function(card) {
        var n = Novel();
        var titleEl = card.selectFirst('h4.novel-title');
        n.title = titleEl ? titleEl.text().trim() : '';
        var linkEl = card.selectFirst('a');
        var href = linkEl ? linkEl.attr('href') : '';
        n.link = href.startsWith('http') ? href : BASE + href;
        var img = card.selectFirst('img');
        if (img) {
            var src = img.attr('data-src') || img.attr('src');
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
        var doc = getDoc(BASE + '/genre-all/sort-new/status-all/all-novel?page=' + page);
        return parseCards(doc);
    }),

    Listing('Popular', true, function(data) {
        var page = data[PAGE_INDEX] || 1;
        var doc = getDoc(BASE + '/genre-all/sort-popular/status-all/all-novel?page=' + page);
        return parseCards(doc);
    }),

    Listing('Latest Updates', true, function(data) {
        var page = data[PAGE_INDEX] || 1;
        var doc = getDoc(BASE + '/genre-all/sort-latest-release/status-all/all-novel?page=' + page);
        return parseCards(doc);
    }),
];

function statusFromLabel(label) {
    var s = (label || '').toUpperCase();
    if (s.includes('ONGOING'))   return 1;
    if (s.includes('COMPLETED')) return 2;
    if (s.includes('HIATUS'))    return 3;
    if (s.includes('DROPPED') || s.includes('ABANDONED')) return 4;
    return 0;
}

function parseNovel(url) {
    var doc = getDoc(url);

    var info = NovelInfo();
    info.link = url;

    var titleEl = doc.selectFirst('h1.novel-title');
    info.title = titleEl ? titleEl.text().trim() : '';

    var coverEl = doc.selectFirst('figure.cover img');
    if (coverEl) {
        var coverSrc = coverEl.attr('data-src') || coverEl.attr('src');
        info.coverURL = coverSrc ? (coverSrc.startsWith('http') ? coverSrc : BASE + coverSrc) : null;
    } else {
        info.coverURL = null;
    }

    var authorEl = doc.selectFirst('.author a');
    info.author = authorEl ? authorEl.text().trim() : null;

    var descEl = doc.selectFirst('.summary .content');
    info.description = descEl ? descEl.html() : null;

    var statusEl = doc.selectFirst('.header-stats strong.ongoing, .header-stats strong.completed, .header-stats strong.hiatus, .header-stats strong.dropped');
    info.status = statusFromLabel(statusEl ? statusEl.text().trim() : '');

    var genreEls = doc.select('.categories ul li a');
    info.genres = genreEls.map(function(el) { return el.text().trim(); });

    var allRows = [];
    var chapPage = 1;
    var PAGE_SIZE = 100;
    while (true) {
        var chaptersDoc = getDoc(url + '/chapters?page=' + chapPage);
        var rows = chaptersDoc.select('ul.chapter-list li');
        allRows = allRows.concat(rows);
        if (rows.length < PAGE_SIZE) break;
        chapPage++;
    }

    info.chapters = allRows.map(function(row, i) {
        var ch = NovelChapter();
        var linkEl = row.selectFirst('a');
        var href = linkEl ? linkEl.attr('href') : '';
        ch.link = href.startsWith('http') ? href : BASE + href;
        var titleEl = row.selectFirst('strong.chapter-title');
        ch.title = titleEl ? titleEl.text().trim() : '';
        var timeEl = row.selectFirst('time.chapter-update');
        ch.releaseDate = timeEl ? timeEl.attr('datetime') : null;
        ch.order = i;
        return ch;
    });

    return info;
}

function getPassage(url) {
    var doc = getDoc(url);
    var content = doc.selectFirst('#content');
    if (!content) throw new Error('Chapter content not found at: ' + url);
    return content.html();
}

function search(data) {
    var query = data[QUERY] || '';
    var page = data[PAGE_INDEX] || 1;
    var doc = getDoc(BASE + '/search?keyword=' + encodeURIComponent(query) + '&page=' + page);
    return parseCards(doc);
}
