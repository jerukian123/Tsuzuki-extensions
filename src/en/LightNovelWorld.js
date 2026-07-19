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
