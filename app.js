// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// supabase接続
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// const { version } = require("react");

// constは再代入できない変数を定義するためのキーワードです。
const SUPABASE_URL='https://ojscuymcpevxksbyknpr.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_h6q3zbNKQAzKSBn5_Uj-Wg_QvYso6ZU';
// supabaseはすでに読み込んだ部品が使う名前のため、別名使用
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
// ブラウザf12コンソールから確認
console.log('接続の準備ができました',sb);
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 書誌検索
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// isbnチェック
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function validateIsbn(input) {
    // 1. 全角を半角に直して、ハイフンと空白を取る
    const s = input.normalize('NFKC').replace(/[-\s]/g, '');

    // 2. 13桁の数字か
    if (!/^\d{13}$/.test(s)) {
        return { isbn: null, error: '13桁の数字で入力してください' };
    }

    // 3. 978 か 979 で始まるか
    if (!s.startsWith('978') && !s.startsWith('979')) {
        return { isbn: null, error: '978 または 979 で始まるISBNを入力してください' };
    }

    // 4. チェックディジットが合っているか
    let sum = 0;
    for (let i = 0; i < 12; i++) {
        sum += Number(s[i]) * (i % 2 === 0 ? 1 : 3);
    }
    const check = (10 - (sum % 10)) % 10;
    if (check !== Number(s[12])) {
        return { isbn: null, error: 'ISBNが正しくありません（チェックディジットが一致しません）' };
    }

    return { isbn: s, error: null };
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// isbnで検索 openBD
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
async function fetchBookFromOpenBD(isbn) {
    const res = await fetch(`https://api.openbd.jp/v1/get?isbn=${isbn}`);
    if (!res.ok) throw new Error(`openBD: ${res.status}`);   // 通信は成功したが、エラーの返事
    const json = await res.json();
    const item = json[0];
    if (!item) return null;          // 収録されていない本は null

    const s = item.summary;
    return {
        isbn: s.isbn,
        title: s.title,
        author: s.author,
        publisher: s.publisher,
        releaseDate: parsePubdate(s.pubdate),
        coverUrl: s.cover || null,   // 空の文字なら null にそろえる
        source: 'openbd'
    };
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 国会図書館（NDLサーチ）で検索。openBD に無い・仮タイトルのときの予備
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
async function fetchBookFromNDL(isbn) {
    const res = await fetch(`https://ndlsearch.ndl.go.jp/api/opensearch?isbn=${isbn}`);
    if (!res.ok) throw new Error(`NDL: ${res.status}`);   // 429 は回数制限
    const xml = new DOMParser().parseFromString(await res.text(), 'text/xml');
    const item = xml.getElementsByTagName('item')[0];
    if (!item) return null;

    // タグ名で探して、中の文字を返す（無ければ null）
    const pick = (tag) => item.getElementsByTagName(tag)[0]?.textContent.trim() || null;
    return {
        isbn,
        title: pick('dc:title'),
        author: pick('dc:creator'),
        publisher: pick('dc:publisher'),
        releaseDate: parseLooseDate(pick('dc:date') ?? pick('dcterms:issued')),
        coverUrl: null,    // NDL は表紙を返さない
        source: 'ndl'
    };
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// Google Books API で検索（openBD・NDL に無かったときの予備）
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
async function fetchBookFromGoogleBooks(isbn) {
    const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`);
    if (!res.ok) throw new Error(`GoogleBooks: ${res.status}`);
    const json = await res.json();
    const info = json.items?.[0]?.volumeInfo;
    if (!info) return null;

    // Google Books の表紙 URL は http のことがあるので https に寄せ、高画質化パラメータを調整
    const rawThumb = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || null;
    const coverUrl = rawThumb
        ? rawThumb.replace(/^http:\/\//, 'https://').replace('&edge=curl', '')
        : null;

    return {
        isbn,
        title: info.title ?? null,
        author: Array.isArray(info.authors) ? info.authors.join(' / ') : (info.authors ?? null),
        publisher: info.publisher ?? null,
        releaseDate: parseLooseDate(info.publishedDate),
        coverUrl,
        source: 'googlebooks'
    };
}

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// '2025.8' や '2025-08' のような、ゆれのある日付を YYYY-MM-DD にする
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function parseLooseDate(str) {
    const m = str?.match(/^(\d{4})(?:\D+(\d{1,2}))?(?:\D+(\d{1,2}))?/);
    if (!m) return null;
    return `${m[1]}-${(m[2] ?? '1').padStart(2, '0')}-${(m[3] ?? '1').padStart(2, '0')}`;
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// pubdateの文字をdate型に入る形にする
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function parsePubdate(str) {
    if (!str || !/^\d+$/.test(str)) return null;   // 空、または数字以外は null
    //8桁の場合2024-04-15
    if (str.length === 8) {
        return `${str.slice(0, 4)}-${str.slice(4, 6)}-${str.slice(6, 8)}`;
    }
    // 6桁の場合2024-04-01
    if (str.length === 6) {
        return `${str.slice(0, 4)}-${str.slice(4, 6)}-01`;
    }
    //4桁の場合2024-01-01
    if (str.length === 4) {
        return `${str}-01-01`;
    }
    return null;
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝


// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 表紙の予備
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ISBN-13 → ISBN-10（Amazon の画像 URL に使う。979 始まりには ISBN-10 が無い）
function isbn13to10(isbn13) {
    if (!isbn13.startsWith('978')) return null;
    const core = isbn13.slice(3, 12);
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += (10 - i) * Number(core[i]);
    const check = (11 - (sum % 11)) % 11;
    return core + (check === 10 ? 'X' : String(check));
}

// 表紙の候補（優先順位の高い順）
function coverCandidates(isbn13) {
    const urls = [`https://img.hanmoto.com/bd/img/${isbn13}.jpg`,
        `https://ndlsearch.ndl.go.jp/thumbnail/${isbn13}.jpg`, // ← 追加（国立国会図書館）
    ];
    const isbn10 = isbn13to10(isbn13);
    if (isbn10) {
        urls.push(`https://images-na.ssl-images-amazon.com/images/P/${isbn10}.09.LZZZZZZZ.jpg`);
    }
    urls.push(`https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg?default=false`);
    return urls;
}

// その URL が、本物の画像として読み込めるか（true / false）
function probeImage(url, timeoutMs = 2000) {
    return new Promise((resolve) => {
        const img = new Image();
        const timer = setTimeout(() => finish(false), timeoutMs);   // 待ちすぎ防止
        function finish(ok) {
            clearTimeout(timer);
            img.onload = img.onerror = null;
            resolve(ok);
        }
        img.onload = () => finish(img.naturalWidth > 10 && img.naturalHeight > 10);  // 1px の空画像ははじく
        img.onerror = () => finish(false);
        img.referrerPolicy = 'no-referrer';   // 「どのページから来たか」を送らない
        img.src = url;
    });
}

// 表紙の URL を探す。見つからなければ null
async function findCoverUrl(isbn) {
    const urls = coverCandidates(isbn);
    // 宿題A：urls の全部を同時に probeImage する。結果は true / false の配列
    //        const results = await Promise.all( ... );
    const results = await Promise.all(urls.map(probeImage));
    // 宿題B：results の中で、最初に true になった位置を探し、
    //        その位置の urls を返す。1つも無ければ null
    const index = results.findIndex(Boolean);
    return index === -1 ? null : urls[index];   // 番号ではなく、その位置の URL を返す
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// isbn検索
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const isbnSearchForm = document.getElementById('isbn-search-form');
const addBookMessage = document.getElementById('add-book-message');
const bookPreview = document.getElementById('book-preview');
let bookDraft = null;   // 検索で取れた本の情報（F-5 の登録で使う）
const bookRegisterForm = document.getElementById('book-register-form');

// プレビューと登録欄を片付ける
function clearBookPreview() {
    bookDraft = null;
    bookPreview.hidden = true;
    bookRegisterForm.hidden = true;
}
//書誌追加モーダル閉じたとき、プレビューと登録欄を片付ける→書誌追加モーダルコメントアウト済み
// document.getElementById('add-book-modal').addEventListener('close', clearBookPreview);

//検索ボタン押したとき
isbnSearchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearBookPreview();//
    addBookMessage.textContent = '';
    // 1. ISBNを確かめる
    const { isbn, error } = validateIsbn(document.getElementById('isbn-input').value);
    if (error) {
        showError(addBookMessage,error);
        return;
    }
    // 2. 検索する
    try {
        const book = await fetchBook(isbn);   // fetchBookFromOpenBD から変更
        if (book === null){ 
            showError(addBookMessage,'このISBNは、見つかりませんでした')
            return;
        };
        if (!book.coverUrl) book.coverUrl = await findCoverUrl(isbn);
        bookDraft = book;
        renderBookPreview(book);//書誌情報を表示する
    } catch (err) {
        console.error(err);
        showError(addBookMessage,'通信に失敗しました',err)
    }
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 「（仮）」「(仮)」が付いたタイトルか
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const isProvisional = (title) => /[（(]仮[）)]/.test(title ?? '');


async function fetchBook(isbn) {
    const book = await fetchBookFromOpenBD(isbn);
    if (book && !isProvisional(book.title)) return book;

    let ndl = null;
    let ndlError = null;
    try {
        ndl = await fetchBookFromNDL(isbn);
    } catch (err) {
        console.error(err);
        ndlError = err;
    }

    let gb = null;
    let gbError = null;
    if (!book && !ndl) {
        try {
            gb = await fetchBookFromGoogleBooks(isbn);
        } catch (err) {
            console.error(err);
            gbError = err;
        }
    }

    if (book) {
        if (!ndl) return book;
        return {
            ...book,
            title: ndl.title || book.title,
            author: book.author || ndl.author,
            publisher: book.publisher || ndl.publisher,
            releaseDate: book.releaseDate || ndl.releaseDate,
            coverUrl: book.coverUrl || ndl.coverUrl,
            source: 'openbd+ndl'
        };
    }

    if (ndl) return ndl;
    if (gb) return gb;

    if (ndlError && gbError) throw ndlError;
    return null;
}





// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 「NO IMAGE」の表示を作る（表紙が無いとき、読み込めないときに使う。シリーズ一覧でも使い回せる）
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function createNoImage() {
    const el = document.createElement('span');
    el.className = 'no-image';
    el.textContent = 'NO IMAGE';
    return el;
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝　

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 検索結果表示（書誌情報反映）
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function renderBookPreview(book) {
    // 文字の部分（値が無いときは、行ごと空にする）
    document.getElementById('preview-title').textContent = book.title ?? '';
    document.getElementById('preview-author').textContent = book.author ? `著者：${book.author}` : '';
    document.getElementById('preview-publisher').textContent = book.publisher ? `出版社：${book.publisher}` : '';
    // 発売日は、年月までの精度なので、年月だけ表示する（2024-04-01 → 2024-04）
    document.getElementById('preview-release-date').textContent =
        book.releaseDate ? `発売日：${book.releaseDate.slice(0, 7)}` : '';
    // 表紙
    const coverEl = document.getElementById('preview-cover');
    coverEl.replaceChildren();
    if (book.coverUrl) {
        const img = document.createElement('img');
        img.src = book.coverUrl;
        img.alt = book.title ?? '';
        // URL が切れていて読み込めなかったときは、NO IMAGE に差し替える
        img.addEventListener('error', () => {
            coverEl.replaceChildren(createNoImage());
        });
        coverEl.appendChild(img);
    } else {
        coverEl.appendChild(createNoImage());
    }
    document.getElementById('register-book-message').textContent='';
    bookPreview.hidden = false;   // プレビューを表示する
    bookRegisterForm.hidden = false;//書誌登録フォームを表示
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 書誌登録フォーム　登録（books,entires1件ずつ追加）
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
bookRegisterForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!bookDraft) return;

    const draft = bookDraft;
    const message = document.getElementById('register-book-message');
    const button = e.submitter;   // 押されたボタン
    message.textContent = '';
    button.disabled = true;       // 二度押し防止
    try {
        // 1. books に登録して、できた行の id を受け取る
        const { data: book, error: bookError } = await sb.from('books').insert({
            isbn: draft.isbn,
            // 宿題A：残りの列（左がDBの列名、右がJSの値）
            title: draft.title,
            author: draft.author,
            publisher: draft.publisher,
            release_date: draft.releaseDate,
            cover_url: draft.coverUrl,
            category: bookRegisterForm.querySelector('input[name="book-category"]:checked').value,// 画面の選択を読む
            source: draft.source
        }).select('id').single();
        //エラー時処理
        if (bookError) {
            console.error(bookError);
            // 宿題B：23505 なら「この本は登録済みです」、
            //        それ以外は「本の登録に失敗しました」を message に出す
            if (bookError.code === '23505') {
                showError(message,'この本は登録済みです',bookError);
            } else {
                showError(message, '本の登録に失敗しました',bookError);
            }
            return;
        }
        // 2. entries に登録する
        const { error: entryError } = await sb.from('entries').insert({
            // 宿題C：どの本か、所持の状態、購入日
            book_id: book.id,
            acquisition: '所持',
            purchase_date:todayInJapan()
        });
        //エラー時処理
        if (entryError) {
            console.error(entryError);
            // 本だけが残らないように、1 で作った行を消す
            const { error: undoError } = await sb.from('books').delete().eq('id', book.id);
            if (undoError) console.error(undoError);
            showError(message, '登録に失敗しました', entryError);
            return;
        }
        // 成功：続けて次の本を登録できるように、モーダルは開いたままにする
        clearBookPreview();
        isbnSearchForm.reset();
        loadBooks();
        loadEntries();
        showToast('✅ 本を登録しました');
    } finally {
        button.disabled = false;  // 途中で return しても、必ず実行される
    }
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 本画面カメラなど
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const bookModeBar = document.getElementById('book-mode');
const cameraArea = document.getElementById('camera-area');
const scanStatus = document.getElementById('scan-status');

function setBookMode(mode) {
    clearBookPreview();
    addBookMessage.textContent = '';
    isbnSearchForm.hidden = mode !== 'isbn';
    cameraArea.hidden = mode !== 'camera';
    bookModeBar.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    if (mode !== 'camera') {
        stopCamera();
        return;
    }
    scanStatus.textContent = 'バーコードの上の段を、白い枠に入れてください';
    startCamera(onIsbnRead).catch((err) => {
        console.error(err);
        showError(scanStatus, 'カメラを起動できません。ISBN入力を使ってください', err);
    });
}

function onIsbnRead(isbn) {
    scanStatus.textContent = '読み取りました。もう一度読むには「カメラ」を押してください';
    // 宿題A：isbn を入力欄（isbn-input）に入れる
    document.getElementById('isbn-input').value=isbn;
    // 宿題B：isbnSearchForm.requestSubmit() で、検索ボタンを押したのと同じ動きにする
    isbnSearchForm.requestSubmit();
}

// 宿題C：bookModeBar のクリックで、押されたボタンの data-mode を setBookMode に渡す
//        （下のタブの切り替えと同じ形です）
bookModeBar.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return; //余白などを押したときは何もしない
    //ボタンのdata-modeを読む
    const name =button.dataset.mode;
    //画面を切り替え
    setBookMode(name);
});


// アプリが裏に回ったらカメラを止める
document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopCamera();
});

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～







// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// 共通関数
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 日本時間の今日を 'YYYY-MM-DD' で返す
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function todayInJapan() {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
}

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// エラーメッセージと詳細を指定パーツに出力する
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function showError(target, userMessage, error) {
    target.textContent = userMessage; //中身を入れ替える
    if (!error) return; //errorが無ければ終了
    //部品作成
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '詳細';
    //エラー内容を表示用に作成
    const pre = document.createElement('pre');
    pre.textContent = [error.code, error.message, error.hint, error.details]
        .filter(Boolean)    //からの項目を除く
        .join('\n');        //改行して繋ぐ
    //作った部品を別の部品の中に入れる
    details.appendChild(summary);
    details.appendChild(pre);
    target.appendChild(details);
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// トースト通知を表示する関数(表示位置などはcssで対応)
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
//使い方；showToast('表示文言',表示種類（success(初期値),error,warning))
function showToast(message, type = 'success') {
//------------------------------------------------
//既存のトースト通知があれば削除（意図せず残っている可能性に対処するため）
//------------------------------------------------
//現在表示中のトースト通知をすべて捕捉（削除対象）
const existingToasts = document.querySelectorAll('.toast');
//捕捉したトースト通知をすべて0.3秒後に削除※ミリ秒単位
existingToasts.forEach(t => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
});
//------------------------------------------------
//表示するトースト通知を作成
//------------------------------------------------
const toast = document.createElement('div');
//class名を作成　success,error,warningのいずれか入る
toast.className = `toast toast-${type}`;
// メッセージを代入
toast.textContent = message;
// bodyの一番最後にtoastを子として付け足す（表示）
document.body.appendChild(toast);
// show クラスを追加（CSSで opacity: 1 になる）ふわっと表示させるための0.1秒
setTimeout(() => {
    toast.classList.add('show');
}, 10);
//------------------------------------------------
//表示トーストを削除
//------------------------------------------------
  // トーストクリックで0.3秒後削除
toast.addEventListener('click', () => {
    toast.classList.remove('show');
    setTimeout(() => {
    toast.remove();
    }, 300);
    });
  // 3秒後に表示トースト削除
    setTimeout(() => {
        if (toast.parentNode) {
            toast.classList.remove('show');
            setTimeout(() => {
                if (toast.parentNode) toast.remove();
            }, 300);
        }
    }, 3000);
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝




// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// 状態変化、画面切り替え
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ログイン状態に応じた画面表示切替
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのlogin-sectionとapp-sectionを取得する
const loginSection = document.getElementById('login-section');
const appSection = document.getElementById('app-section');
const hamburgerMenu =document.getElementById('hamburger-menu-button')
const headerTitle =document.getElementById('header-title');//アプリタイトル部
// ログインの状態が変わるときに呼ばれる関数
sb.auth.onAuthStateChange((event, session) => {
    console.log(event);//何が起きているか観察する用
    // ログイン時はアプリ画面を表示、ログアウト時はログイン画面を表示
    if (session) {
        setTimeout(loadSeries, 0);//シリーズデータ取得・描写※１呼吸置いてから実行
        setTimeout(loadBooks, 0);
        setTimeout(loadEntries, 0);
        // アプリ画面表示
        loginSection.hidden = true;
        hamburgerMenu.hidden = false;
        appSection.hidden = false;
        headerTitle.textContent='シリーズ一覧'
    }else {
        // ログアウト時データ削除
        seriesList = [];//シリーズデータ
        renderSeriesList();//シリーズデータ描写（描写済み画面の破棄）
        booksList = [];
        renderBooksList(); 
        entriesList = []; 
        renderEntriesList();
        stopCamera();//カメラの停止
        // ログイン画面表示
        loginSection.hidden = false;
        hamburgerMenu.hidden = true;
        appSection.hidden = true;
        headerTitle.textContent='本棚'
    }
    });
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～








// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ボタンクリック処理
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～


// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ログインボタン
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのlogin-form、messageを取得する
const loginForm = document.getElementById('login-form');
const loginMessage = document.getElementById('login-message');
//ログインフォームのsubmit(ログイン)ボタンが押されたとき発動
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault(); //ページの再読み込みを止める
    // フォームから入力されたメールアドレスとパスワードを取得する
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    // ログインを試みる awaitは非同期処理の完了を待つためのキーワード
    // data=ログイン成功時にセッション情報やユーザー情報が入る
    // error＝ログイン失敗時にエラー情報が入る
    const { data, error } = await sb.auth.signInWithPassword({ email, password});
    // 結果表示　errorがあればログイン失敗、なければ成功
    if (error) {
        console.error(error);
        showError(loginMessage,'ログインに失敗しました',error)
        document.getElementById('password').value = ''; //パスワード欄を空にする
        showToast('⚠️ エラー：ログインに失敗しました', 'warning');
    }
    else {
        loginMessage.textContent = '';//メッセージ欄を空欄にする
        loginForm.reset(); //フォームの入力内容をリセットする
        showToast('✅ 正常：ログインに成功しました');
    }
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ログアウトボタン
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのlogout-buttonを取得する
const logoutButton = document.getElementById('logout-button');
logoutButton.addEventListener('click', async () => {
    // 開いているダイアログがあればすべて閉じる
    document.querySelectorAll('dialog[open]').forEach((dialog) => {
        dialog.close();
    });
    await sb.auth.signOut();//ログアウト実施
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ダイアログ開くボタン共通
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
document.querySelectorAll('.open-modal-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const targetid =btn.dataset.modalTarget;
        const modal = document.getElementById(targetid)
        if (modal) {
            switch(targetid) {
                case "edit-series-modal"://シリーズ詳細画面から項目をモーダルへコピー
                document.getElementById('edit-series-id').value=currentSeriesId
                const series =seriesList.find((s) => s.id === currentSeriesId)
                document.getElementById('edit-series-name').value=series.name;
                document.getElementById('edit-series-memo').value=series.memo;
            };
            modal.showModal();
        }
    });
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ダイアログキャンセルボタン共通
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
document.querySelectorAll('.close-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const dialog = e.target.closest('dialog');
        if (dialog) { dialog.close(); }
    });
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ダイアログ以外のエリアのクリック共通→ダイアログ閉じる
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
        const rect = dialog.getBoundingClientRect();
        const clickedInside =
            event.clientX >= rect.left &&
            event.clientX <= rect.right &&
            event.clientY >= rect.top &&
            event.clientY <= rect.bottom;
    // ダイアログの枠（青いエリア）の外側をクリックしたときだけ閉じる
        if (!clickedInside) {
        dialog.close();
        }
        });
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// dialog.close()で発動：フォームがあればリセット
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('close', () => {
        dialog.querySelectorAll('form').forEach((form) => form.reset());
        dialog.querySelectorAll('.error-message').forEach((el) => { el.textContent = ''; });
    });
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 戻るボタン共通
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
document.querySelectorAll('.back-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        if (btn.id === 'back-to-list-btn') showSeriesListView();//シリーズ詳細画面→一覧画面
        // 画面が増えたら、ここに足す
    });
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～










// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// 
//                                  　シリーズ関連
// 
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// 一覧表示関数　データ取得ー１件データ作成ー画面への描写　※登録処理成功後などにload~()を使用する
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズデータ取得
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 配列準備、html要素取得
let seriesList = [];//シリーズ一覧保持配列
const seriesListEl =document.getElementById('series-list');//シリーズリスト表示用
const seriesEmptyEl =document.getElementById('series-empty');//シリーズ一覧データなしの場合表示
// データ取得関数
async function loadSeries() {
    const { data, error } = await sb.from('series').select('id,name,memo').order('name');
    if (error) {
        console.error(error);
        showToast('⚠️ エラー：シリーズの取得に失敗しました','warning');
        return;
    }else{
        seriesList = data;//シリーズデータセット
        renderSeriesList(); //読み込んだデータを画面へ描写する関数を呼び出し
        if (currentSeriesId) renderSeriesDetailView();//詳細画面を開いているとき＝currentSeriesIdに値があるとき、詳細画面描写
    }};
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ１件データ作成 
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function createSeriesItem(series){
    // 内側から作成し、一番外側のliに入れる
    // シリーズ名
    const nameSpan =document.createElement('span');
    nameSpan.className ='series-name';
    nameSpan.textContent =series.name;
    // ボタンで一つの塊とする
    const button =document.createElement('button');
    button.type ='button'
    button.className ='series-item';
    button.dataset.id =series.id;//取得データのidをbuttonのdata-id属性に持たせる
    // ボタンの中にシリーズ名を入れる
    button.appendChild(nameSpan);
    //メモがある場合（空欄でない場合）メモ要素作成・入れる
    if (series.memo) {
        const memoSpan =document.createElement('span');
        memoSpan.className='series-memo';
        memoSpan.textContent=series.memo;
        button.appendChild(memoSpan);
    };
    // １件データとしてliにボタンを入れる
    const li =document.createElement('li');
    li.appendChild(button);
    return li; // 作成した１件データとしてliを返す
};
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ一覧画面描写
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function renderSeriesList() {
    seriesListEl.replaceChildren();//画面描写している一覧を空にする
    // 取得データが１件もなければ空案内する
    seriesEmptyEl.hidden =seriesList.length > 0;
    // 取得データを先頭から１件ずつ取り出して処理
    seriesList.forEach((series) => {
        const item = createSeriesItem(series);//１件データ作成
        seriesListEl.appendChild(item);//作成したデータを画面の一覧に追加
    });
};
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ一覧クリック共通→シリーズ詳細画面表示
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const seriesListView = document.getElementById('series-list-view');//シリーズ一覧画面
const seriesDetailView = document.getElementById('series-detail-view');//シリーズ詳細画面
let currentSeriesId = null;//一覧ボタンクリック時に渡すシリーズid
// 
seriesListEl.addEventListener('click', (e) => {
    //e.target=クリック部品、.closest()=押された部品から親に向かって検索。()のクラスを持つ最初の部品(=button)を返す
    const button = e.target.closest('.series-item');//検索するのはクラスなので注意
    if (!button) return; //余白などを押したときは何もしない
    //各ボタンに持たせたidからシリーズデータを検索
    const id =button.dataset.id;
    const series =seriesList.find((s) => s.id === id);//配列から条件に合う最初の１件を探す
    if (!series) return;//シリーズ１件データが取得できなければ終了
    currentSeriesId = id;
    seriesListView.hidden = true;
    seriesDetailView.hidden = false;
    headerTitle.textContent='シリーズ詳細'//アプリタイトル部変更
    renderSeriesDetailView();//シリーズ詳細画面を描写
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ詳細画面描写
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function renderSeriesDetailView() {
    const series = seriesList.find((s) => s.id === currentSeriesId);
    if (!series) {
        showSeriesListView();
        return;
    }
    document.getElementById('detail-series-name').textContent = series.name;
    document.getElementById('detail-series-memo').textContent = series.memo;

    const seriesBooksListEl = document.getElementById('detail-series-books');
    const seriesBooksEmptyEl = document.getElementById('detail-series-books-empty');
    if (seriesBooksListEl) {
        seriesBooksListEl.replaceChildren();
        const relatedBooks = booksList.filter((b) => b.series_id === series.id);
        if (seriesBooksEmptyEl) seriesBooksEmptyEl.hidden = relatedBooks.length > 0;
        relatedBooks.forEach((book) => {
            seriesBooksListEl.appendChild(createBookItem(book));
        });
    }
};
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 入力に応じた画面切り替え
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const views = {
    series:  { el: seriesListView, title: 'シリーズ一覧' },
    books:   { el: document.getElementById('books-view'), title: '本' },
    entries: { el: document.getElementById('entries-view'), title: '本棚' }
};
const tabBar = document.getElementById('tab-bar');

function showView(name) {
    currentSeriesId = null;
    seriesDetailView.hidden = true;
    // 宿題A：3つの画面のうち、name のものだけ表示する
    views.books.el.hidden = name !== 'books';
    views.series.el.hidden = name !== 'series';
    views.entries.el.hidden = name !== 'entries';
    // 宿題B：タイトルを差し替える
    headerTitle.textContent=views[name].title
    tabBar.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.view === name);
    });
    isbnSearchForm.reset();
    if (name === 'books') {
        setBookMode('camera');
    } else {
        stopCamera();
        clearBookPreview();
    };
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ一覧画面の表示
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function showSeriesListView() {
    showView('series');
    loadSeries();
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// タブバーボタンクリック
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
tabBar.addEventListener('click', (e) => {
    // 宿題C：押されたボタンを closest で探して、showView を呼ぶ
    //        series のときは showSeriesListView を呼ぶ
    const button = e.target.closest('button');
    if (!button) return; //余白などを押したときは何もしない
    //ボタンのdata-viewを読む
    const name =button.dataset.view;
    //画面を切り替え
    if (name === 'series') {
        showSeriesListView();
    } else if (name === 'books') {
        showView('books');
        loadBooks();
    } else if (name === 'entries') {
        showView('entries');
        loadEntries();
    } else {
        showView(name);
    }
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ詳細編集ボタン　※ダイアログ開くボタン共通で実行
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ編集モーダル-更新ボタン
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのseries-form、series-messageを取得する
const editSeriesForm = document.getElementById('edit-series-form');
const editSeriesMessage = document.getElementById('edit-series-message');
// submitイベント→シリーズ更新ボタンが押されたときに発動
editSeriesForm.addEventListener('submit', async (e) => {
    e.preventDefault(); //ページの再読み込みを止める
    // フォームから入力されたシリーズ名、メモを取得する。
    const id = document.getElementById('edit-series-id').value;//モーダル展開前に代入済みのid値取得
    const name = document.getElementById('edit-series-name').value.trim();
    const memo =document.getElementById('edit-series-memo').value.trim();
    // .eqはwhereのこと。該当idのレコードにupdate実施
    const { error } = await sb.from('series').update({ name: name, memo}).eq('id',id);
    // 結果表示　errorがあれば更新失敗、なければ成功
    if (error) {
        if (error.code === '23505') { // 23505は一意制約違反のエラーコード
            console.error(error);
            showError(editSeriesMessage, 'このシリーズはすでに登録されています', error);
            showToast('⚠️ エラー：このシリーズはすでに登録されています', 'warning');
        }
        else { 
            console.error(error);
            showError(editSeriesMessage, 'シリーズの更新に失敗しました', error);
            showToast('⚠️ エラー：シリーズの更新に失敗しました', 'warning');
        }
    } else {
        editSeriesForm.reset(); //フォームの入力内容をリセットする
        editSeriesMessage.textContent=''//フォームのメッセージ欄を空欄に
        editSeriesForm.querySelector('.close-btn').click();//閉じるボタンクリック
        loadSeries();//シリーズデータ再取得
        showToast('✅ 正常：シリーズの更新に成功しました');
    }
    });
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ削除ボタン　（シリーズ詳細画面
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
document.getElementById('delete-series-btn').addEventListener('click', async () => {
    const series = seriesList.find((s) => s.id === currentSeriesId);
    if (!series) return;
    // 確認 → キャンセルなら return
    if (!confirm(`「${series.name}」を削除しますか？\n（このシリーズの本は残ります。\nシリーズとの関係だけが外れます）`)) return;
        const {error}=await sb.from('series').delete().eq('id', currentSeriesId);//削除
        if (error) {
            console.error(error);
            showToast('⚠️ エラー：シリーズの削除に失敗しました', 'warning');//削除失敗
            return;
        } else {
            showToast('✅ シリーズを削除しました');//削除成功
            loadSeries();
        }
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ登録ボタン
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのseries-form、series-messageを取得する
const addSeriesForm = document.getElementById('add-series-form');
const addSeriesMessage = document.getElementById('add-series-message');
// submitイベント→シリーズ追加ボタンが押されたときに発動
addSeriesForm.addEventListener('submit', async (e) => {
    e.preventDefault(); //ページの再読み込みを止める
    // フォームから入力されたシリーズ名を取得する。trim()は前後の空白を削除するメソッドです。
    const name = document.getElementById('add-series-name').value.trim();
    const memo =document.getElementById('add-series-memo').value.trim();
    // name列に、変数nameの値を挿入する。insert()はデータベースにデータを追加するメソッドです。
    const { error } = await sb.from('series').insert({ name: name, memo});
    // 結果表示　errorがあれば追加失敗、なければ成功
    if (error) {
        if (error.code === '23505') { // 23505は一意制約違反のエラーコードです。
            showError(addSeriesMessage, 'このシリーズはすでに登録されています', error);
            showToast('⚠️ エラー：このシリーズはすでに登録されています', 'warning');
        }
        else { 
            console.error(error);
            showError(addSeriesMessage, 'シリーズの登録に失敗しました', error);
            showToast('⚠️ エラー：シリーズの登録に失敗しました', 'warning');
        }
    }
    else {
        loadSeries();//シリーズデータ再取得
        addSeriesMessage.textContent = '';//エラーメッセージを空欄に
        addSeriesForm.reset(); //フォームの入力内容をリセットする
        addSeriesForm.querySelector('.close-btn').click();//モーダルを閉じるボタン
        showToast('✅ 正常：シリーズの登録に成功しました');
    }
    });
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～











// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// 
//                                  　タグ関連
// 
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// タグ登録モーダル-登録ボタン
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのtags-form、tags-messageを取得する
const addTagsForm = document.getElementById('add-tags-form');
const addTagsMessage = document.getElementById('add-tags-message');
// submitイベント→タグ追加ボタンが押されたときに発動
addTagsForm.addEventListener('submit', async (e) => {
    e.preventDefault(); //ページの再読み込みを止める
    // フォームから入力されたタグ名を取得する。trim()は前後の空白を削除するメソッドです。
    const name = document.getElementById('add-tags-name').value.trim();
    // name列に、変数nameの値を挿入する。insert()はデータベースにデータを追加するメソッドです。
    const { error } = await sb.from('tags').insert({ name: name});
    // 結果表示　errorがあれば追加失敗、なければ成功
    if (error) {
        if (error.code === '23505') { // 23505は一意制約違反のエラーコードです。
            showError(addTagsMessage, 'このタグはすでに登録されています', error);
            showToast('⚠️ エラー：このタグはすでに登録されています', 'warning');
        }
        else { 
            console.error(error);
            showError(addTagsMessage, 'タグの登録に失敗しました', error);
            showToast('⚠️ エラー：タグの登録に失敗しました', 'warning');
        }
    }
    else {
        addTagsForm.reset(); //フォームの入力内容をリセットする
        addTagsMessage.textContent =''//メッセージ欄を空欄にする
        addTagsForm.querySelector('.close-btn').click();//閉じるボタンクリック
        showToast('✅ 正常：タグの登録に成功しました');
    }
    });
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝























let booksList = [];
const booksListEl = document.getElementById('books-list');
const booksEmptyEl = document.getElementById('books-empty');

async function loadBooks() {
    const { data, error } = await sb
        .from('books')
        .select('id, isbn, title, author, publisher, cover_url, series_id, volume')
        .order('created_at', { ascending: false });

    if (error) {
        console.error(error);
        showToast('⚠️ エラー：本の取得に失敗しました', 'warning');
        return;
    }
    booksList = data;
    renderBooksList();
}

function createBookItem(book) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'book-item';
    button.dataset.id = book.id;

    button.appendChild(createCoverElement(book.cover_url, book.title));

    const infoDiv = document.createElement('div');
    infoDiv.className = 'book-info';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'book-title';
    titleSpan.textContent = book.volume ? `${book.title} (${book.volume}巻)` : book.title;
    infoDiv.appendChild(titleSpan);

    if (book.author) {
        const authorSpan = document.createElement('span');
        authorSpan.className = 'book-author';
        authorSpan.textContent = book.author;
        infoDiv.appendChild(authorSpan);
    }

    button.appendChild(infoDiv);

    const li = document.createElement('li');
    li.appendChild(button);
    return li;
}

function renderBooksList() {
    if (!booksListEl || !booksEmptyEl) return;
        booksListEl.replaceChildren();
        booksEmptyEl.hidden = booksList.length > 0;
        booksList.forEach((book) => {
            booksListEl.appendChild(createBookItem(book));
        });
}
// 本棚一覧画面
let entriesList = [];
const entriesListEl = document.getElementById('entries-list');
const entriesEmptyEl = document.getElementById('entries-empty');

async function loadEntries() {
    const { data, error } = await sb
        .from('entries')
        .select(`
            id,
            book_id,
            acquisition,
            signed,
            progress,
            rating,
            storage_location,
            memo,
            books (
                id,
                title,
                author,
                cover_url,
                volume,
                category
            )
        `)
        .order('created_at', { ascending: false });

    if (error) {
        console.error(error);
        showToast('⚠️ エラー：本棚の取得に失敗しました', 'warning');
        return;
    }
    entriesList = data;
    renderEntriesList();
}

function createEntryItem(entry) {
    const book = entry.books || {};

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'entry-item';
    button.dataset.id = entry.id;

    button.appendChild(createCoverElement(book.cover_url, book.title));

    const infoDiv = document.createElement('div');
    infoDiv.className = 'entry-info';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'entry-title';
    titleSpan.textContent = book.title || 'タイトル不明';
    infoDiv.appendChild(titleSpan);

    // 進捗や置き場所があればサブ情報として表示
    const metaText = [entry.progress, entry.storage_location].filter(Boolean).join(' / ');
    if (metaText) {
        const metaSpan = document.createElement('span');
        metaSpan.className = 'entry-meta';
        metaSpan.textContent = metaText;
        infoDiv.appendChild(metaSpan);
    }

    button.appendChild(infoDiv);

    const li = document.createElement('li');
    li.appendChild(button);
    return li;
}

function renderEntriesList() {
    if (!entriesListEl || !entriesEmptyEl) return;

    const filteredEntries = currentAcquisitionFilter === 'all'
        ? entriesList
        : entriesList.filter((entry) => entry.acquisition === currentAcquisitionFilter);

    entriesListEl.replaceChildren();
    entriesEmptyEl.hidden = filteredEntries.length > 0;

    filteredEntries.forEach((entry) => {
        entriesListEl.appendChild(createEntryItem(entry));
    });
}

// シリーズ詳細画面での本一覧表示
function renderSeriesDetailView() {
    const series = seriesList.find((s) => s.id === currentSeriesId);
    if (!series) {
        showSeriesListView();
        return;
    }
    document.getElementById('detail-series-name').textContent = series.name;
    document.getElementById('detail-series-memo').textContent = series.memo;

    const seriesBooksListEl = document.getElementById('detail-series-books');
    const seriesBooksEmptyEl = document.getElementById('detail-series-books-empty');
    if (seriesBooksListEl) {
        seriesBooksListEl.replaceChildren();
        const relatedBooks = booksList.filter((b) => b.series_id === series.id);
        if (seriesBooksEmptyEl) seriesBooksEmptyEl.hidden = relatedBooks.length > 0;
        relatedBooks.forEach((book) => {
            seriesBooksListEl.appendChild(createBookItem(book));
        });
    }
}

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 書影要素を作る共通部品（createNoImage() に寄せた版）
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function createCoverElement(coverUrl, title) {
    if (!coverUrl) {
        return createNoImage();
    }

    const img = document.createElement('img');
    img.className = 'book-cover';
    img.src = coverUrl;
    img.alt = title ?? '';
    img.loading = 'lazy';

    // URLが切れていて読み込めなかったときは、NO IMAGE に差し替える
    img.addEventListener('error', () => {
        img.replaceWith(createNoImage());
    }, { once: true });

    return img;
}

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 本棚画面（entries-view）内のサブタブ切り替え（「本棚」／「本」）
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const shelfSubTabs = document.getElementById('shelf-sub-tabs');
const shelfEntriesPanel = document.getElementById('shelf-entries-panel');
const shelfBooksPanel = document.getElementById('shelf-books-panel');

function setShelfSubTab(tabName) {
    if (!shelfEntriesPanel || !shelfBooksPanel) return;
    shelfEntriesPanel.hidden = tabName !== 'entries';
    shelfBooksPanel.hidden = tabName !== 'books';

    shelfSubTabs?.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.shelfTab === tabName);
    });

    if (tabName === 'entries') {
        loadEntries();
    } else if (tabName === 'books') {
        loadBooks();
    }
}

shelfSubTabs?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-shelf-tab]');
    if (!btn) return;
    setShelfSubTab(btn.dataset.shelfTab);
});




// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 本棚一覧クリック → 編集モーダルを開く
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
let currentEntryId = null;
const PROGRESS_CHOICES = ['未分類', '未読', '読書中', '読了', '中断'];

entriesListEl?.addEventListener('click', (e) => {
    const button = e.target.closest('.entry-item');
    if (!button) return;

    const id = button.dataset.id;
    const entry = entriesList.find((item) => item.id === id);
    if (!entry) return;

    currentEntryId = id;

    const bookTitleEl = document.getElementById('edit-entry-book-title');
    if (bookTitleEl) {
        bookTitleEl.textContent = entry.books?.title ?? '';
    }

    document.getElementById('edit-entry-id').value = entry.id;
    const currentAcquisition = entry.acquisition || '未分類';
    document.querySelectorAll('input[name="edit-entry-acquisition-choice"]').forEach((radio) => {
    radio.checked = radio.value === currentAcquisition;
});
    document.getElementById('edit-entry-signed').checked = Boolean(entry.signed);

    const choiceRadios = document.querySelectorAll('input[name="edit-entry-progress-choice"]');
    const customInput = document.getElementById('edit-entry-progress-custom');
    const currentProgress = (entry.progress ?? '').trim() || '未分類';

    if (PROGRESS_CHOICES.includes(currentProgress)) {
        choiceRadios.forEach((radio) => {
            radio.checked = radio.value === currentProgress;
        });
        customInput.value = '';
    } else {
        choiceRadios.forEach((radio) => {
            radio.checked = false;
        });
        customInput.value = currentProgress;
    }

    document.getElementById('edit-entry-location').value = entry.storage_location ?? '';
    document.getElementById('edit-entry-memo').value = entry.memo ?? '';
    document.getElementById('edit-entry-message').textContent = '';

    document.getElementById('edit-entry-modal')?.showModal();
});

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 本棚編集モーダル - 更新ボタン
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const editEntryForm = document.getElementById('edit-entry-form');
const editEntryMessage = document.getElementById('edit-entry-message');

editEntryForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    editEntryMessage.textContent = '';

    const id = document.getElementById('edit-entry-id').value;
    const selectedAcquisitionRadio = document.querySelector('input[name="edit-entry-acquisition-choice"]:checked');
    const acquisition = selectedAcquisitionRadio ? selectedAcquisitionRadio.value : '未分類';
    const signed = document.getElementById('edit-entry-signed').checked;

    // フリー文入力ありなら選択を無視、無ければ選択を使う（空欄不可）
    const customProgress = document.getElementById('edit-entry-progress-custom').value.trim();
    const selectedRadio = document.querySelector('input[name="edit-entry-progress-choice"]:checked');
    const selectedProgress = selectedRadio ? selectedRadio.value : '';

    const progress = customProgress || selectedProgress;

    if (!progress) {
        showError(editEntryMessage, '読書状況を選択するか、フリー文を入力してください');
        return;
    }

    const storage_location = document.getElementById('edit-entry-location').value.trim() || null;
    const memo = document.getElementById('edit-entry-memo').value.trim() || null;

    const updatePayload = {
        acquisition,
        signed,
        progress,
        storage_location,
        memo,
    };

    if (progress === '読了' && typeof todayInJapan === 'function') {
        updatePayload.finished_at = todayInJapan();
    }

    const { error } = await sb
        .from('entries')
        .update(updatePayload)
        .eq('id', id);

    if (error) {
        console.error(error);
        showError(editEntryMessage, '本棚情報の更新に失敗しました', error);
        showToast('⚠️ エラー：本棚情報の更新に失敗しました', 'warning');
    } else {
        editEntryMessage.textContent = '';
        editEntryForm.querySelector('.close-btn')?.click();
        loadEntries();
        showToast('✅ 正常：本棚情報を更新しました');
    }
});




// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 本棚（entries）所持状態 ＋ 分類フィルター
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
let currentAcquisitionFilter = 'all';
let currentCategoryFilter = 'all';

const entryAcquisitionFilterEl = document.getElementById('entry-acquisition-filter');
const entryCategoryFilterEl = document.getElementById('entry-category-filter');

function setAcquisitionFilter(acquisition) {
    currentAcquisitionFilter = acquisition || 'all';
    entryAcquisitionFilterEl?.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.acquisition === currentAcquisitionFilter);
    });
    renderEntriesList();
}

function setCategoryFilter(category) {
    currentCategoryFilter = category || 'all';
    entryCategoryFilterEl?.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.category === currentCategoryFilter);
    });
    renderEntriesList();
}

entryAcquisitionFilterEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-acquisition]');
    if (!btn) return;
    setAcquisitionFilter(btn.dataset.acquisition);
});

entryCategoryFilterEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-category]');
    if (!btn) return;
    setCategoryFilter(btn.dataset.category);
});

function renderEntriesList() {
    if (!entriesListEl || !entriesEmptyEl) return;

    const filteredEntries = entriesList.filter((entry) => {
        const matchAcquisition = currentAcquisitionFilter === 'all'
            || entry.acquisition === currentAcquisitionFilter;
        const bookCategory = entry.books?.category;
        const matchCategory = currentCategoryFilter === 'all'
            || bookCategory === currentCategoryFilter;
        return matchAcquisition && matchCategory;
    });

    entriesListEl.replaceChildren();
    entriesEmptyEl.hidden = filteredEntries.length > 0;

    filteredEntries.forEach((entry) => {
        entriesListEl.appendChild(createEntryItem(entry));
    });
}

function matchesCategory(entry, categoryFilter) {
    if (categoryFilter === 'all') return true;
    const bookCategory = entry.books?.category;
    if (categoryFilter === 'その他') {
        return bookCategory === 'その他' || !bookCategory;
    }
    return bookCategory === categoryFilter;
}

function matchesAcquisition(entry, acquisitionFilter) {
    if (acquisitionFilter === 'all') return true;
    return entry.acquisition === acquisitionFilter;
}

function updateEntryFilterCounts() {
    // 1. 所持状態タブの件数（現在の分類フィルターを反映した件数）
    const baseByCategory = entriesList.filter((entry) =>
        matchesCategory(entry, currentCategoryFilter)
    );

    entryAcquisitionFilterEl?.querySelectorAll('button[data-acquisition]').forEach((btn) => {
        const acq = btn.dataset.acquisition;
        const count = acq === 'all'
            ? baseByCategory.length
            : baseByCategory.filter((entry) => entry.acquisition === acq).length;
        const countEl = btn.querySelector('.count');
        if (countEl) countEl.textContent = `(${count})`;
    });

    // 2. 分類タブの件数（現在の所持状態フィルターを反映した件数）
    const baseByAcquisition = entriesList.filter((entry) =>
        matchesAcquisition(entry, currentAcquisitionFilter)
    );

    entryCategoryFilterEl?.querySelectorAll('button[data-category]').forEach((btn) => {
        const cat = btn.dataset.category;
        const count = cat === 'all'
            ? baseByAcquisition.length
            : baseByAcquisition.filter((entry) => matchesCategory(entry, cat)).length;
        const countEl = btn.querySelector('.count');
        if (countEl) countEl.textContent = `(${count})`;
    });
}

function renderEntriesList() {
    if (!entriesListEl || !entriesEmptyEl) return;

    updateEntryFilterCounts();

    const filteredEntries = entriesList.filter((entry) =>
        matchesAcquisition(entry, currentAcquisitionFilter)
        && matchesCategory(entry, currentCategoryFilter)
    );

    entriesListEl.replaceChildren();
    entriesEmptyEl.hidden = filteredEntries.length > 0;

    filteredEntries.forEach((entry) => {
        entriesListEl.appendChild(createEntryItem(entry));
    });
}















// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 版の表示と、最新に更新するボタン（スマホで最新版を確認するため）
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const APP_VERSION = '2026-12-14';   // push するたびに、ここを書き換える
const now =new Date()
document.getElementById('app-version').textContent = `確認日時：${now.toLocaleString('ja-JP')} `;
// ,ver.${APP_VERSION}
async function refreshApp() {
    const refreshBtn = document.getElementById('refresh-btn');
    refreshBtn.disabled = true;
    refreshBtn.textContent = '更新中…';
    try {
        // 自分のファイルを、キャッシュを使わずに取り直す（取り直した内容が、キャッシュに入る）
        const urls = ['./', 'index.html', 'style.css', 'app.js', 'camera.js'];
        await Promise.all(urls.map((u) => fetch(u, { cache: 'reload' })));
    } catch (err) {
        console.error(err);   // 失敗しても、再読み込みはする
    }
    location.reload();
}
//更新を確認ボタン
document.getElementById('refresh-btn').addEventListener('click', refreshApp);

