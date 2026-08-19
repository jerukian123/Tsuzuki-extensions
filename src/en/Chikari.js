// ExtensionSDK/examples/Chikari.js
// {"id":3,"ver":"1.0.0","libVer":"1.0.0","author":"lnreader","repo":"","dep":[]}

// Chikari hosts both comics and novels. The site's HTML is client-hydrated —
// listing pages, search results and chapter pages all render empty shells — so
// this extension talks to the JSON API instead of scraping the DOM. The
// /api/novels/* endpoints are novel-only, so the site's "Content Preference"
// cookie is irrelevant here: comics can never leak into these results.

const BASE = 'https://chikari.moe';
const CHAPTER_PAGE_SIZE = 100;
const LISTING_PAGE_SIZE = 24;
const SEARCH_LIMIT = 20;

function getJSON(path) {
    var res = fetch(BASE + path);
    if (!res.ok) {
        throw new Error('HTTP ' + res.status + ' fetching: ' + path);
    }
    var data = res.json();
    if (!data) throw new Error('Failed to parse JSON at: ' + path);
    return data;
}

// Both the browse and search endpoints return the same novel shape, but browse
// wraps it in {items,total,limit,offset} while search returns a bare array.
function itemsOf(payload) {
    if (!payload) return [];
    return Array.isArray(payload) ? payload : (payload.items || []);
}

function novelLink(slug) {
    return BASE + '/novels/' + slug;
}

function statusFromLabel(label) {
    var s = (label || '').toUpperCase();
    if (s.includes('RELEASING') || s.includes('ONGOING')) return 1;
    if (s.includes('COMPLETED') || s.includes('FINISHED')) return 2;
    if (s.includes('HIATUS') || s.includes('PAUSED'))      return 3;
    if (s.includes('DROPPED') || s.includes('CANCELLED'))  return 4;
    return 0;
}

function parseCards(payload) {
    return itemsOf(payload).map(function(item) {
        var n = Novel();
        n.title = item.title || '';
        n.link = novelLink(item.slug);
        n.coverURL = item.cover_url || null;
        n.author = null;
        n.status = statusFromLabel(item.status);
        n.genres = [];
        return n;
    });
}

function listNovels(sort, page) {
    var offset = (page - 1) * LISTING_PAGE_SIZE;
    return parseCards(getJSON(
        '/api/novels?limit=' + LISTING_PAGE_SIZE + '&offset=' + offset + '&sort=' + sort
    ));
}

var listings = [
    Listing('Popular', true, function(data) {
        return listNovels('popular', data[PAGE_INDEX] || 1);
    }),

    Listing('Latest', true, function(data) {
        return listNovels('latest', data[PAGE_INDEX] || 1);
    }),
];

// Novel URLs look like https://chikari.moe/novels/<slug>; the API is keyed by slug.
function slugFromURL(url) {
    var parts = url.split('?')[0].split('#')[0].split('/').filter(function(p) { return p; });
    var idx = parts.indexOf('novels');
    if (idx === -1 || idx + 1 >= parts.length) {
        throw new Error('Could not extract novel slug from: ' + url);
    }
    return parts[idx + 1];
}

function parseNovel(url) {
    var slug = slugFromURL(url);
    var meta = getJSON('/api/novels/' + slug);

    var info = NovelInfo();
    info.link = novelLink(slug);
    info.title = meta.title || '';
    info.coverURL = meta.cover_url || null;
    info.description = meta.description || null;
    info.status = statusFromLabel(meta.status);

    var authors = meta.authors || [];
    info.author = authors.length ? (authors[0].name || authors[0]) : null;

    info.genres = (meta.genres || []).map(function(g) { return g.name || g; });

    // The chapter feed is newest-first and paginated; walk it to the end, then
    // flip to ascending so chapter order matches reading order.
    var all = [];
    var offset = 0;
    while (true) {
        var payload = getJSON(
            '/api/novels/' + slug + '/chapters?limit=' + CHAPTER_PAGE_SIZE + '&offset=' + offset
        );
        var batch = payload.items || [];
        all = all.concat(batch);
        offset += CHAPTER_PAGE_SIZE;
        if (batch.length < CHAPTER_PAGE_SIZE || offset >= (payload.total || 0)) break;
    }
    all.reverse();

    info.chapters = all.map(function(row, i) {
        var ch = NovelChapter();
        ch.title = row.title ? ('Chapter ' + row.number + ' - ' + row.title)
                             : ('Chapter ' + row.number);
        ch.link = novelLink(slug) + '/' + row.number;
        ch.releaseDate = row.created_at || null;
        ch.order = i;
        return ch;
    });

    return info;
}

// Chapter bodies come back as plain text with blank-line paragraph breaks, but
// the reader renders HTML — wrap each paragraph so spacing survives parsing.
function textToHTML(body) {
    return body
        .split(/\n\s*\n/)
        .map(function(p) { return p.trim(); })
        .filter(function(p) { return p.length > 0; })
        .map(function(p) {
            var escaped = p
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/\n/g, '<br>');
            return '<p>' + escaped + '</p>';
        })
        .join('\n');
}

function getPassage(url) {
    var slug = slugFromURL(url);
    var parts = url.split('?')[0].split('#')[0].split('/').filter(function(p) { return p; });
    var number = parts[parts.length - 1];

    var bundle = getJSON(
        '/api/novels/' + slug + '/chapters-bundle?numbers=' + encodeURIComponent(number)
    );
    if (!bundle || !bundle.length) {
        throw new Error('Chapter not found at: ' + url);
    }

    var chapter = bundle[0];
    // Recent releases sit behind a paywall and return an empty body; say so
    // plainly rather than handing the reader a blank page.
    if (chapter.locked) {
        throw new Error('Chapter ' + number + ' is locked and requires an account on chikari.moe.');
    }
    if (chapter.missing || !chapter.body) {
        throw new Error('Chapter content not found at: ' + url);
    }

    return textToHTML(chapter.body);
}

// The search endpoint is a typeahead: it ignores offset/page/skip entirely and
// caps out at 20 matches. Returning the same rows for every page would make an
// infinite-scrolling caller repeat results forever, so serve page 1 and stop.
function search(data) {
    var query = data[QUERY] || '';
    var page = data[PAGE_INDEX] || 1;
    if (page > 1) return [];
    return parseCards(getJSON(
        '/api/novels/search?q=' + encodeURIComponent(query) + '&limit=' + SEARCH_LIMIT
    ));
}
