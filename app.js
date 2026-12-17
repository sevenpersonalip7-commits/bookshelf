// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// Supabase 接続・共通設定
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const SUPABASE_URL = 'https://ojscuymcpevxksbyknpr.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_h6q3zbNKQAzKSBn5_Uj-Wg_QvYso6ZU';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const PROGRESS_CHOICES = ['未分類', '未読', '読書中', '読了', '中断'];
const ENTRY_SORT_STORAGE_KEY = 'bookshelf_entry_sort_v1';
const DEFAULT_ENTRY_SORT = { key: 'created_at', order: 'desc' };

const SORT_ORDER_LABELS = {
    created_at:   { desc: '↓ 新しい順', asc: '↑ 古い順' },
    title:        { asc: '↑ 昇順',     desc: '↓ 降順' },
    author:       { asc: '↑ 昇順',     desc: '↓ 降順' },
    release_date: { desc: '↓ 新しい順', asc: '↑ 古い順' },
};

const DEFAULT_ORDER_BY_KEY = {
    created_at: 'desc',
    title: 'asc',
    author: 'asc',
    release_date: 'desc',
};

const jaCollator = new Intl.Collator('ja', { numeric: true, sensitivity: 'base' });

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 共通ユーティリティ（日付・通知・エラー・書影）
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function todayInJapan() {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
}

function showError(target, userMessage, error) {
    if (!target) return;
    target.textContent = userMessage;
    if (!error) return;

    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '詳細';

    const pre = document.createElement('pre');
    pre.textContent = [error.code, error.message, error.hint, error.details]
        .filter(Boolean)
        .join('\n');

    details.appendChild(summary);
    details.appendChild(pre);
    target.appendChild(details);
}

function showToast(message, type = 'success') {
    document.querySelectorAll('.toast').forEach((t) => {
        t.classList.remove('show');
        setTimeout(() => t.remove(), 300);
    });

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('show');
    }, 10);

    const removeToast = () => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    };

    toast.addEventListener('click', removeToast);
    setTimeout(() => {
        if (toast.parentNode) removeToast();
    }, 3000);
}

function createNoImage() {
    const el = document.createElement('span');
    el.className = 'no-image';
    el.textContent = 'NO IMAGE';
    return el;
}

function createCoverElement(coverUrl, title) {
    if (!coverUrl) {
        return createNoImage();
    }

    const img = document.createElement('img');
    img.className = 'book-cover';
    img.src = coverUrl;
    img.alt = title ?? '';
    img.loading = 'lazy';
    img.addEventListener('error', () => {
        img.replaceWith(createNoImage());
    }, { once: true });

    return img;
}

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 認証・画面切り替え・モーダル共通
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const loginSectionEl = document.getElementById('login-section');
const appSectionEl = document.getElementById('app-section');
const hamburgerMenuBtn = document.getElementById('hamburger-menu-button');
const headerTitleEl = document.getElementById('header-title');
const tabBarEl = document.getElementById('tab-bar');

const views = {
    series:  { el: document.getElementById('series-list-view'), title: 'シリーズ一覧' },
    books:   { el: document.getElementById('books-view'), title: '本' },
    entries: { el: document.getElementById('entries-view'), title: '本棚' },
};

function showView(name) {
    currentSeriesId = null;
    if (seriesDetailViewEl) seriesDetailViewEl.hidden = true;

    views.books.el.hidden = name !== 'books';
    views.series.el.hidden = name !== 'series';
    views.entries.el.hidden = name !== 'entries';

    headerTitleEl.textContent = views[name].title;
    tabBarEl?.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.view === name);
    });

    isbnSearchFormEl?.reset();
    if (name === 'books') {
        setBookMode('camera');
    } else {
        stopCamera();
        clearBookPreview();
    }
}

sb.auth.onAuthStateChange((event, session) => {
    console.log(event);
    if (session) {
        setTimeout(loadSeries, 0);
        setTimeout(loadBooks, 0);
        setTimeout(loadEntries, 0);
        setTimeout(loadTagsAndSeriesTags, 0);
        loginSectionEl.hidden = true;
        hamburgerMenuBtn.hidden = false;
        appSectionEl.hidden = false;
        headerTitleEl.textContent = 'シリーズ一覧';
    } else {
        currentSeriesId = null;
        seriesList = [];
        renderSeriesList();
        booksList = [];
        renderBooksList();
        entriesList = [];
        renderEntriesList();
        stopCamera();
        loginSectionEl.hidden = false;
        hamburgerMenuBtn.hidden = true;
        appSectionEl.hidden = true;
        headerTitleEl.textContent = '本棚';
    }
});

// ログイン・ログアウト
const loginFormEl = document.getElementById('login-form');
const loginMessageEl = document.getElementById('login-message');
const logoutButtonEl = document.getElementById('logout-button');

loginFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const { error } = await sb.auth.signInWithPassword({ email, password });

    if (error) {
        console.error(error);
        showError(loginMessageEl, 'ログインに失敗しました', error);
        document.getElementById('password').value = '';
        showToast('⚠️ エラー：ログインに失敗しました', 'warning');
    } else {
        loginMessageEl.textContent = '';
        loginFormEl.reset();
        showToast('✅ 正常：ログインに成功しました');
    }
});

logoutButtonEl?.addEventListener('click', async () => {
    document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
    await sb.auth.signOut();
});

// タブバー切り替え
tabBarEl?.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;

    const name = button.dataset.view;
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

// ダイアログ開閉・リセット・戻る操作
document.querySelectorAll('.open-modal-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        const targetId = btn.dataset.modalTarget;
        const modal = document.getElementById(targetId);
        if (!modal) return;

        if (targetId === 'add-series-modal') {
    tagPickerState.add = { selectedIds: new Set(), searchText: '' };
    renderTagPicker('add')};
    if (targetId === 'edit-tags-modal') {populateEditTagSelect()};

    if (targetId === 'edit-series-modal') {
        const series = seriesList.find((s) => s.id === currentSeriesId);
        if (series) {
            document.getElementById('edit-series-id').value = currentSeriesId;
            document.getElementById('edit-series-name').value = series.name;
            document.getElementById('edit-series-memo').value = series.memo ?? '';
            document.getElementById('edit-series-completed').checked = Boolean(series.is_completed);
            tagPickerState.edit = {
                selectedIds: new Set(seriesTagMap.get(currentSeriesId) || []),
                searchText: '',
            };
            renderTagPicker('edit');
        }
    }
        modal.showModal();
        lockBodyScroll();
    });
});

// app.js の dialog 共通処理のあたりに追加・修正
function lockBodyScroll() {
    document.body.classList.add('modal-open');
}

function unlockBodyScroll() {
    // 他のモーダルが開いていなければ解除
    if (!document.querySelector('dialog[open]')) {
        document.body.classList.remove('modal-open');
    }
}

document.querySelectorAll('.close-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
        e.target.closest('dialog')?.close();
    });
});

document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
        const rect = dialog.getBoundingClientRect();
        const clickedInside =
            event.clientX >= rect.left &&
            event.clientX <= rect.right &&
            event.clientY >= rect.top &&
            event.clientY <= rect.bottom;
        if (!clickedInside) dialog.close();
    });

    dialog.addEventListener('close', () => {
        dialog.querySelectorAll('form').forEach((form) => form.reset());
        dialog.querySelectorAll('.error-message').forEach((el) => { el.textContent = ''; });
        unlockBodyScroll();
    });
});

document.querySelectorAll('.back-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        if (btn.id === 'back-to-list-btn') showSeriesListView();
    });
});

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 書誌検索・本の登録・カメラ連携
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const isbnSearchFormEl = document.getElementById('isbn-search-form');
const addBookMessageEl = document.getElementById('add-book-message');
const bookPreviewEl = document.getElementById('book-preview');
const bookRegisterFormEl = document.getElementById('book-register-form');
const bookModeBarEl = document.getElementById('book-mode');
const cameraAreaEl = document.getElementById('camera-area');
const scanStatusEl = document.getElementById('scan-status');

let bookDraft = null;
const isProvisional = (title) => /[（(]仮[）)]/.test(title ?? '');

function validateIsbn(input) {
    const s = input.normalize('NFKC').replace(/[-\s]/g, '');
    if (!/^\d{13}$/.test(s)) {
        return { isbn: null, error: '13桁の数字で入力してください' };
    }
    if (!s.startsWith('978') && !s.startsWith('979')) {
        return { isbn: null, error: '978 または 979 で始まるISBNを入力してください' };
    }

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

function parseLooseDate(str) {
    const m = str?.match(/^(\d{4})(?:\D+(\d{1,2}))?(?:\D+(\d{1,2}))?/);
    if (!m) return null;
    return `${m[1]}-${(m[2] ?? '1').padStart(2, '0')}-${(m[3] ?? '1').padStart(2, '0')}`;
}

function parsePubdate(str) {
    if (!str || !/^\d+$/.test(str)) return null;
    if (str.length === 8) return `${str.slice(0, 4)}-${str.slice(4, 6)}-${str.slice(6, 8)}`;
    if (str.length === 6) return `${str.slice(0, 4)}-${str.slice(4, 6)}-01`;
    if (str.length === 4) return `${str}-01-01`;
    return null;
}

async function fetchBookFromOpenBD(isbn) {
    const res = await fetch(`https://api.openbd.jp/v1/get?isbn=${isbn}`);
    if (!res.ok) throw new Error(`openBD: ${res.status}`);
    const json = await res.json();
    const item = json[0];
    if (!item) return null;

    const s = item.summary;
    return {
        isbn: s.isbn,
        title: s.title,
        author: s.author,
        publisher: s.publisher,
        releaseDate: parsePubdate(s.pubdate),
        coverUrl: s.cover || null,
        source: 'openbd',
    };
}

async function fetchBookFromNDL(isbn) {
    const res = await fetch(`https://ndlsearch.ndl.go.jp/api/opensearch?isbn=${isbn}`);
    if (!res.ok) throw new Error(`NDL: ${res.status}`);
    const xml = new DOMParser().parseFromString(await res.text(), 'text/xml');
    const item = xml.getElementsByTagName('item')[0];
    if (!item) return null;

    const pick = (tag) => item.getElementsByTagName(tag)[0]?.textContent.trim() || null;
    return {
        isbn,
        title: pick('dc:title'),
        author: pick('dc:creator'),
        publisher: pick('dc:publisher'),
        releaseDate: parseLooseDate(pick('dc:date') ?? pick('dcterms:issued')),
        coverUrl: null,
        source: 'ndl',
    };
}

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

    if (!ndl) {
        if (!book && ndlError) throw ndlError;
        return book;
    }
    if (!book) return ndl;

    return {
        ...book,
        title: ndl.title,
        author: book.author || ndl.author,
        publisher: book.publisher || ndl.publisher,
        releaseDate: book.releaseDate || ndl.releaseDate,
        coverUrl: book.coverUrl || ndl.coverUrl,
        source: 'openbd+ndl',
    };
}

function isbn13to10(isbn13) {
    if (!isbn13.startsWith('978')) return null;
    const core = isbn13.slice(3, 12);
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += (10 - i) * Number(core[i]);
    const check = (11 - (sum % 11)) % 11;
    return core + (check === 10 ? 'X' : String(check));
}

function coverCandidates(isbn13) {
    const urls = [
        `https://img.hanmoto.com/bd/img/${isbn13}.jpg`,
        `https://ndlsearch.ndl.go.jp/thumbnail/${isbn13}.jpg`,
    ];
    const isbn10 = isbn13to10(isbn13);
    if (isbn10) {
        urls.push(`https://images-na.ssl-images-amazon.com/images/P/${isbn10}.09.LZZZZZZZ.jpg`);
    }
    urls.push(`https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg?default=false`);
    return urls;
}

function probeImage(url, timeoutMs = 7000) {
    return new Promise((resolve) => {
        const img = new Image();
        const timer = setTimeout(() => finish(false), timeoutMs);
        function finish(ok) {
            clearTimeout(timer);
            img.onload = img.onerror = null;
            resolve(ok);
        }
        img.onload = () => finish(img.naturalWidth > 10 && img.naturalHeight > 10);
        img.onerror = () => finish(false);
        img.referrerPolicy = 'no-referrer';
        img.src = url;
    });
}

async function findCoverUrl(isbn) {
    const urls = coverCandidates(isbn);
    const results = await Promise.all(urls.map(probeImage));
    const index = results.findIndex(Boolean);
    return index === -1 ? null : urls[index];
}

function clearBookPreview() {
    bookDraft = null;
    if (bookPreviewEl) bookPreviewEl.hidden = true;
    if (bookRegisterFormEl) bookRegisterFormEl.hidden = true;
}

function renderBookPreview(book) {
    document.getElementById('preview-title').textContent = book.title ?? '';
    document.getElementById('preview-author').textContent = book.author ? `著者：${book.author}` : '';
    document.getElementById('preview-publisher').textContent = book.publisher ? `出版社：${book.publisher}` : '';
    document.getElementById('preview-release-date').textContent =
        book.releaseDate ? `発売日：${book.releaseDate.slice(0, 7)}` : '';

    const coverEl = document.getElementById('preview-cover');
    coverEl.replaceChildren();
    if (book.coverUrl) {
        const img = document.createElement('img');
        img.src = book.coverUrl;
        img.alt = book.title ?? '';
        img.addEventListener('error', () => {
            coverEl.replaceChildren(createNoImage());
        });
        coverEl.appendChild(img);
    } else {
        coverEl.appendChild(createNoImage());
    }

    document.getElementById('register-book-message').textContent = '';
    bookPreviewEl.hidden = false;
    bookRegisterFormEl.hidden = false;
}

isbnSearchFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearBookPreview();
    addBookMessageEl.textContent = '';

    const { isbn, error } = validateIsbn(document.getElementById('isbn-input').value);
    if (error) {
        showError(addBookMessageEl, error);
        return;
    }

    try {
        const book = await fetchBook(isbn);
        if (!book) {
            showError(addBookMessageEl, 'このISBNは、見つかりませんでした');
            return;
        }
        if (!book.coverUrl) book.coverUrl = await findCoverUrl(isbn);
        bookDraft = book;
        renderBookPreview(book);
    } catch (err) {
        console.error(err);
        showError(addBookMessageEl, '通信に失敗しました', err);
    }
});

bookRegisterFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!bookDraft) return;

    const draft = bookDraft;
    const messageEl = document.getElementById('register-book-message');
    const button = e.submitter;
    messageEl.textContent = '';
    button.disabled = true;

    try {
        const { data: book, error: bookError } = await sb.from('books').insert({
            isbn: draft.isbn,
            title: draft.title,
            author: draft.author,
            publisher: draft.publisher,
            release_date: draft.releaseDate,
            cover_url: draft.coverUrl,
            category: bookRegisterFormEl.querySelector('input[name="book-category"]:checked').value,
            source: draft.source,
        }).select('id').single();

        if (bookError) {
            console.error(bookError);
            const msg = bookError.code === '23505' ? 'この本は登録済みです' : '本の登録に失敗しました';
            showError(messageEl, msg, bookError);
            return;
        }

        const { error: entryError } = await sb.from('entries').insert({
            book_id: book.id,
            acquisition: '所持',
            purchase_date: todayInJapan(),
        });

        if (entryError) {
            console.error(entryError);
            const { error: undoError } = await sb.from('books').delete().eq('id', book.id);
            if (undoError) console.error(undoError);
            showError(messageEl, '登録に失敗しました', entryError);
            return;
        }

        clearBookPreview();
        isbnSearchFormEl.reset();
        loadBooks();
        loadEntries();
        showToast('✅ 本を登録しました');
    } finally {
        button.disabled = false;
    }
});

function setBookMode(mode) {
    clearBookPreview();
    if (addBookMessageEl) addBookMessageEl.textContent = '';
    if (isbnSearchFormEl) isbnSearchFormEl.hidden = mode !== 'isbn';
    if (cameraAreaEl) cameraAreaEl.hidden = mode !== 'camera';

    bookModeBarEl?.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    if (mode !== 'camera') {
        stopCamera();
        return;
    }

    scanStatusEl.textContent = 'バーコードの上の段を、白い枠に入れてください';
    startCamera(onIsbnRead).catch((err) => {
        console.error(err);
        showError(scanStatusEl, 'カメラを起動できません。ISBN入力を使ってください', err);
    });
}

function onIsbnRead(isbn) {
    scanStatusEl.textContent = '読み取りました。もう一度読むには「カメラ」を押してください';
    document.getElementById('isbn-input').value = isbn;
    isbnSearchFormEl?.requestSubmit();
}

bookModeBarEl?.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    setBookMode(button.dataset.mode);
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopCamera();
});

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ関連（一覧・詳細・登録・編集・削除）
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
let seriesList = [];
let currentSeriesId = null;

const seriesListEl = document.getElementById('series-list');
const seriesEmptyEl = document.getElementById('series-empty');
const seriesListViewEl = document.getElementById('series-list-view');
const seriesDetailViewEl = document.getElementById('series-detail-view');
const addSeriesFormEl = document.getElementById('add-series-form');
const addSeriesMessageEl = document.getElementById('add-series-message');
const editSeriesFormEl = document.getElementById('edit-series-form');
const editSeriesMessageEl = document.getElementById('edit-series-message');

async function loadSeries() {
    const { data, error } = await sb
        .from('series')
        .select('id, name, memo, is_completed, created_at')
        .order('created_at', { ascending: false });

    if (error) {
        console.error(error);
        showToast('⚠️ エラー：シリーズの取得に失敗しました', 'warning');
        return;
    }
    seriesList = data || [];
    renderSeriesList();
    if (currentSeriesId) renderSeriesDetailView();
}

function createSeriesItem(series) {
    const earliestBook = getEarliestVolumeBook(series.id);

    // 左側：タイトル / 巻数・完結 / メモ
    const mainInfoDiv = document.createElement('div');
    mainInfoDiv.className = 'series-main-info';

    const titleEl = document.createElement('div');
    titleEl.className = 'series-name';
    titleEl.textContent = series.name;
    mainInfoDiv.appendChild(titleEl);

    const statusMetaEl = document.createElement('div');
    statusMetaEl.className = 'series-status-meta';
    const volSummary = getSeriesVolumeSummary(series.id);
    const completedLabel = series.is_completed ? '完結' : '続刊中';
    statusMetaEl.textContent = `${volSummary}、${completedLabel}`;
    mainInfoDiv.appendChild(statusMetaEl);

    const memoEl = document.createElement('div');
    memoEl.className = 'series-memo-line';
    memoEl.textContent = series.memo || '';
    mainInfoDiv.appendChild(memoEl);

    // 右側：画像（一番若い巻の表紙）
    const coverEl = createSeriesCoverElement(earliestBook, series.name);
    coverEl.classList.add('series-right-cover');

    // 下段（画像の下までスペースを取る）：タグ
    const tagsRow = document.createElement('div');
    tagsRow.className = 'series-tags-row';
    const tagIds = seriesTagMap.get(series.id) || [];
    if (tagIds.length > 0) {
        const tagById = new Map(tagsList.map((t) => [t.id, t.name]));
        tagIds.forEach((id) => {
            const label = tagById.get(id);
            if (!label) return;
            const chip = document.createElement('span');
            chip.className = 'tag-chip';
            chip.textContent = label;
            tagsRow.appendChild(chip);
        });
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'series-item';
    button.dataset.id = series.id;
    button.appendChild(mainInfoDiv);
    button.appendChild(coverEl);
    button.appendChild(tagsRow);

    const li = document.createElement('li');
    li.appendChild(button);
    return li;
}

function renderSeriesList() {
    if (!seriesListEl || !seriesEmptyEl) return;

    renderSeriesTagFilterBar();

    const filtered = seriesList.filter((series) => matchesSeriesTag(series, currentSeriesTagFilter));
    const sorted = sortSeries(filtered);

    seriesListEl.replaceChildren();
    seriesEmptyEl.hidden = sorted.length > 0;
    sorted.forEach((series) => {
        seriesListEl.appendChild(createSeriesItem(series));
    });
}

function renderSeriesVolumes(series, relatedBooks) {
    const volumesListEl = document.getElementById('detail-series-volumes');
    const volumesEmptyEl = document.getElementById('detail-series-volumes-empty');
    if (!volumesListEl || !volumesEmptyEl) return;

    volumesListEl.replaceChildren();

    // volume が数値として入っている本を集計（同巻に複数冊あっても保持）
    const booksByVol = new Map();
    let maxIntVolume = 0;

    relatedBooks.forEach((book) => {
        if (book.volume === null || book.volume === undefined || book.volume === '') return;
        const num = Number(book.volume);
        if (Number.isNaN(num)) return;

        if (!booksByVol.has(num)) booksByVol.set(num, []);
        booksByVol.get(num).push(book);

        if (Number.isInteger(num) && num > maxIntVolume) {
            maxIntVolume = num;
        }
    });

    if (booksByVol.size === 0 && series.is_completed) {
        volumesEmptyEl.hidden = false;
        return;
    }
    volumesEmptyEl.hidden = true;

    // 1巻〜最大巻数まで順番にアイコン生成（未完結なら次巻 maxIntVolume + 1 も追加）
    const endVolume = series.is_completed ? maxIntVolume : Math.max(maxIntVolume + 1, 1);
    const renderedNums = new Set();

    for (let v = 1; v <= endVolume; v++) {
        renderedNums.add(v);
        const matchedBooks = booksByVol.get(v) || [];
        const isOwned = matchedBooks.length > 0;
        const isNext = !isOwned && !series.is_completed && v === maxIntVolume + 1;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('role', 'listitem');
        btn.className = `volume-chip ${isOwned ? 'is-owned' : isNext ? 'is-next' : 'is-missing'}`;
        btn.textContent = isNext ? `${v}巻(次)` : `${v}巻`;

        if (isOwned) {
            btn.addEventListener('click', () => {
                // 同一巻に複数冊ある場合は先頭（必要なら後で選択UI拡張可）の本データ編集を開く
                openEditBookModal(matchedBooks[0].id);
            });
        } else {
            btn.addEventListener('click', () => {
                showToast(`${v}巻はまだ所持していません`, 'warning');
            });
        }

        volumesListEl.appendChild(btn);
    }

    // 0.5巻などの小数巻があれば後ろに補足表示
    Array.from(booksByVol.keys())
        .filter((num) => !renderedNums.has(num))
        .sort((a, b) => a - b)
        .forEach((num) => {
            const matchedBooks = booksByVol.get(num);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.setAttribute('role', 'listitem');
            btn.className = 'volume-chip is-owned';
            btn.textContent = `${num}巻`;
            btn.addEventListener('click', () => openEditBookModal(matchedBooks[0].id));
            volumesListEl.appendChild(btn);
        });
}

function renderSeriesEntries(relatedBooks) {
    const seriesEntriesListEl = document.getElementById('detail-series-entries');
    const seriesEntriesEmptyEl = document.getElementById('detail-series-entries-empty');
    if (!seriesEntriesListEl || !seriesEntriesEmptyEl) return;

    seriesEntriesListEl.replaceChildren();

    const bookIdSet = new Set(relatedBooks.map((b) => b.id));
    const relatedEntries = entriesList.filter((entry) => bookIdSet.has(entry.book_id));

    seriesEntriesEmptyEl.hidden = relatedEntries.length > 0;
    relatedEntries.forEach((entry) => {
        // 既存の createEntryItem(entry) を再利用し、クリックで既存の本棚編集モーダルが開く
        seriesEntriesListEl.appendChild(createEntryItem(entry));
    });
}


function renderSeriesDetailView() {
    const series = seriesList.find((s) => s.id === currentSeriesId);
    if (!series) {
        showSeriesListView();
        return;
    }

    document.getElementById('detail-series-name').textContent = series.name;
    document.getElementById('detail-series-memo').textContent = series.memo ?? '';

    const statusBadgeEl = document.getElementById('detail-series-status');
    if (statusBadgeEl) {
        statusBadgeEl.textContent = series.is_completed ? '完結' : '連載・続刊中';
        statusBadgeEl.classList.toggle('is-completed', Boolean(series.is_completed));
    }

    renderSeriesDetailTags(series.id);

    const relatedBooks = booksList.filter((b) => b.series_id === series.id);
    renderSeriesVolumes(series, relatedBooks);
    renderSeriesEntries(relatedBooks);
}

function showSeriesListView() {
    showView('series');
    loadSeries();
}


seriesListEl?.addEventListener('click', (e) => {
    const button = e.target.closest('.series-item');
    if (!button) return;

    const series = seriesList.find((s) => s.id === button.dataset.id);
    if (!series) return;

    currentSeriesId = series.id;
    seriesListViewEl.hidden = true;
    seriesDetailViewEl.hidden = false;
    headerTitleEl.textContent = 'シリーズ詳細';
    renderSeriesDetailView();
});

// シリーズフォーム登録ボタン
addSeriesFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('add-series-name').value.trim();
    const memo = document.getElementById('add-series-memo').value.trim();
    const is_completed = Boolean(document.getElementById('add-series-completed')?.checked);

    // 検索欄に残っている文言があれば未登録確認
    const pendingTagText = (tagPickerState.add.searchText || '').trim();
    if (pendingTagText) {
        const tag = await confirmAndCreateTag(pendingTagText);
        if (tag) {
            tagPickerState.add.selectedIds.add(tag.id);
            tagPickerState.add.searchText = '';
            renderTagPicker('add');
        }
    }

    const { data: createdSeries, error } = await sb
        .from('series')
        .insert({ name, memo, is_completed })
        .select('id')
        .single();

    if (error) {
        console.error(error);
        const msg = error.code === '23505' ? 'このシリーズはすでに登録されています' : 'シリーズの登録に失敗しました';
        showError(addSeriesMessageEl, msg, error);
        showToast(`⚠️ エラー：${msg}`, 'warning');
        return;
    }

    try {
        await syncSeriesTags(createdSeries.id, Array.from(tagPickerState.add.selectedIds));
        await Promise.all([loadTagsAndSeriesTags(), loadSeries()]);
        addSeriesMessageEl.textContent = '';
        addSeriesFormEl.reset();
        tagPickerState.add = { selectedIds: new Set(), searchText: '' };
        renderTagPicker('add');
        addSeriesFormEl.querySelector('.close-btn')?.click();
        showToast('✅ 正常：シリーズの登録に成功しました');
    } catch (tagErr) {
        console.error(tagErr);
        showToast('⚠️ シリーズは登録されましたが、タグの紐づけに失敗しました', 'warning');
    }
});

// シリーズ編集モーダル更新ボタン
editSeriesFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-series-id').value;
    const name = document.getElementById('edit-series-name').value.trim();
    const memo = document.getElementById('edit-series-memo').value.trim();
    const is_completed = Boolean(document.getElementById('edit-series-completed')?.checked);

    const pendingTagText = (tagPickerState.edit.searchText || '').trim();
    if (pendingTagText) {
        const tag = await confirmAndCreateTag(pendingTagText);
        if (tag) {
            tagPickerState.edit.selectedIds.add(tag.id);
            tagPickerState.edit.searchText = '';
            renderTagPicker('edit');
        }
    }

    const { error } = await sb
        .from('series')
        .update({ name, memo, is_completed })
        .eq('id', id);

    if (error) {
        console.error(error);
        const msg = error.code === '23505'
            ? 'このシリーズはすでに登録されています'
            : 'シリーズの更新に失敗しました';
        showError(editSeriesMessageEl, msg, error);
        showToast(`⚠️ エラー：${msg}`, 'warning');
        return;
    }

    try {
        await syncSeriesTags(id, Array.from(tagPickerState.edit.selectedIds));
        await Promise.all([loadTagsAndSeriesTags(), loadSeries()]);
        editSeriesFormEl.reset();
        editSeriesMessageEl.textContent = '';
        tagPickerState.edit = { selectedIds: new Set(), searchText: '' };
        renderTagPicker('edit');
        editSeriesFormEl.querySelector('.close-btn')?.click();
        showToast('✅ 正常：シリーズの更新に成功しました');
    } catch (tagErr) {
        console.error(tagErr);
        showToast('⚠️ シリーズは更新されましたが、タグの反映に失敗しました', 'warning');
    }
});

document.getElementById('delete-series-btn')?.addEventListener('click', async () => {
    const series = seriesList.find((s) => s.id === currentSeriesId);
    if (!series) return;
    if (!confirm(`「${series.name}」を削除しますか？\n（このシリーズの本は残ります。\nシリーズとの関係だけが外れます）`)) return;

    const { error } = await sb.from('series').delete().eq('id', currentSeriesId);
    if (error) {
        console.error(error);
        showToast('⚠️ エラー：シリーズの削除に失敗しました', 'warning');
        return;
    }
    showToast('✅ シリーズを削除しました');
    loadSeries();
});

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// タグ関連
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const addTagsFormEl = document.getElementById('add-tags-form');
const addTagsMessageEl = document.getElementById('add-tags-message');

addTagsFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('add-tags-name').value.trim();
    const { error } = await sb.from('tags').insert({ name });

    if (error) {
        console.error(error);
        const msg = error.code === '23505' ? 'このタグはすでに登録されています' : 'タグの登録に失敗しました';
        showError(addTagsMessageEl, msg, error);
        showToast(`⚠️ エラー：${msg}`, 'warning');
    } else {
        addTagsFormEl.reset();
        addTagsMessageEl.textContent = '';
        addTagsFormEl.querySelector('.close-btn')?.click();
        showToast('✅ 正常：タグの登録に成功しました');
    }
});

const editTagsModalEl = document.getElementById('edit-tags-modal');
const editTagsFormEl = document.getElementById('edit-tags-form');
const editTagsSelectEl = document.getElementById('edit-tags-select');
const editTagsNameEl = document.getElementById('edit-tags-name');
const editTagsMessageEl = document.getElementById('edit-tags-message');
const deleteTagBtnEl = document.getElementById('delete-tag-btn');

function populateEditTagSelect(preferredTagId = null) {
    if (!editTagsSelectEl || !editTagsNameEl) return;
    editTagsSelectEl.replaceChildren();

    if (tagsList.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = '登録済みタグがありません';
        editTagsSelectEl.appendChild(opt);
        editTagsSelectEl.disabled = true;
        editTagsNameEl.value = '';
        editTagsNameEl.disabled = true;
        if (deleteTagBtnEl) deleteTagBtnEl.disabled = true;
        return;
    }

    editTagsSelectEl.disabled = false;
    editTagsNameEl.disabled = false;
    if (deleteTagBtnEl) deleteTagBtnEl.disabled = false;

    tagsList.forEach((tag) => {
        const opt = document.createElement('option');
        opt.value = String(tag.id);
        opt.textContent = tag.name;
        editTagsSelectEl.appendChild(opt);
    });

    const targetId = preferredTagId ?? tagsList[0].id;
    editTagsSelectEl.value = String(targetId);
    const selectedTag = tagsList.find((t) => String(t.id) === String(editTagsSelectEl.value)) || tagsList[0];
    editTagsNameEl.value = selectedTag?.name ?? '';
    if (editTagsMessageEl) editTagsMessageEl.textContent = '';
}

editTagsSelectEl?.addEventListener('change', () => {
    const selectedTag = tagsList.find((t) => String(t.id) === String(editTagsSelectEl.value));
    if (editTagsNameEl) {
        editTagsNameEl.value = selectedTag?.name ?? '';
    }
    if (editTagsMessageEl) editTagsMessageEl.textContent = '';
});

editTagsFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!editTagsSelectEl || !editTagsNameEl) return;
    if (editTagsMessageEl) editTagsMessageEl.textContent = '';

    const tagId = editTagsSelectEl.value;
    const name = editTagsNameEl.value.trim();

    if (!tagId) {
        showError(editTagsMessageEl, '編集するタグを選択してください');
        return;
    }
    if (!name) {
        showError(editTagsMessageEl, '新しいタグ名を入力してください');
        return;
    }

    const submitBtn = e.submitter;
    if (submitBtn) submitBtn.disabled = true;
    if (deleteTagBtnEl) deleteTagBtnEl.disabled = true;

    try {
        const { error } = await sb
            .from('tags')
            .update({ name })
            .eq('id', tagId);

        if (error) {
            console.error(error);
            const msg = error.code === '23505'
                ? 'このタグ名はすでに登録されています'
                : 'タグの更新に失敗しました';
            showError(editTagsMessageEl, msg, error);
            showToast(`⚠️ エラー：${msg}`, 'warning');
            return;
        }

        await loadTagsAndSeriesTags();
        renderTagPicker('add');
        renderTagPicker('edit');
        editTagsModalEl?.close();
        showToast('✅ 正常：タグを更新しました');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (deleteTagBtnEl) deleteTagBtnEl.disabled = false;
    }
});

deleteTagBtnEl?.addEventListener('click', async () => {
    if (!editTagsSelectEl) return;
    const tagId = editTagsSelectEl.value;
    const selectedTag = tagsList.find((t) => String(t.id) === String(tagId));
    if (!selectedTag) return;

    const ok = window.confirm(
        `タグ「${selectedTag.name}」を削除しますか？\n（シリーズとの紐づけも外れます）`
    );
    if (!ok) return;

    if (editTagsMessageEl) editTagsMessageEl.textContent = '';
    deleteTagBtnEl.disabled = true;

    try {
        // 外部キーに ON DELETE CASCADE がない場合でも安全に消せるよう先に紐づけを削除
        const { error: linkError } = await sb
            .from('series_tags')
            .delete()
            .eq('tag_id', tagId);

        if (linkError) {
            console.error(linkError);
            showError(editTagsMessageEl, 'タグの紐づけ解除に失敗しました', linkError);
            showToast('⚠️ エラー：タグの削除に失敗しました', 'warning');
            return;
        }

        const { error: deleteError } = await sb
            .from('tags')
            .delete()
            .eq('id', tagId);

        if (deleteError) {
            console.error(deleteError);
            showError(editTagsMessageEl, 'タグの削除に失敗しました', deleteError);
            showToast('⚠️ エラー：タグの削除に失敗しました', 'warning');
            return;
        }

        // 削除したタグで絞り込み中だったら「すべて」に戻す
        if (typeof currentSeriesTagFilter !== 'undefined' && String(currentSeriesTagFilter) === String(tagId)) {
            currentSeriesTagFilter = 'all';
        }
        tagPickerState.add?.selectedIds?.delete(tagId);
        tagPickerState.edit?.selectedIds?.delete(tagId);

        await loadTagsAndSeriesTags();
        renderTagPicker('add');
        renderTagPicker('edit');
        editTagsModalEl?.close();
        showToast('✅ タグを削除しました');
    } finally {
        deleteTagBtnEl.disabled = false;
    }
});



// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 本（books）・本棚（entries）一覧・フィルター・並び替え・編集
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
let booksList = [];
let entriesList = [];
let currentEntryId = null;
let currentAcquisitionFilter = 'all';
let currentCategoryFilter = 'all';
let currentEntrySort = loadEntrySortState();

const booksListEl = document.getElementById('books-list');
const booksEmptyEl = document.getElementById('books-empty');
const entriesListEl = document.getElementById('entries-list');
const entriesEmptyEl = document.getElementById('entries-empty');

const shelfSubTabsEl = document.getElementById('shelf-sub-tabs');
const shelfEntriesPanelEl = document.getElementById('shelf-entries-panel');
const shelfBooksPanelEl = document.getElementById('shelf-books-panel');

const entryAcquisitionFilterEl = document.getElementById('entry-acquisition-filter');
const entryCategoryFilterEl = document.getElementById('entry-category-filter');
const entrySortKeyEl = document.getElementById('entry-sort-key');
const entrySortOrderBtn = document.getElementById('entry-sort-order');

const editEntryFormEl = document.getElementById('edit-entry-form');
const editEntryMessageEl = document.getElementById('edit-entry-message');

function loadEntrySortState() {
    try {
        const saved = JSON.parse(localStorage.getItem(ENTRY_SORT_STORAGE_KEY));
        if (saved && SORT_ORDER_LABELS[saved.key] && (saved.order === 'asc' || saved.order === 'desc')) {
            return saved;
        }
    } catch {
        // 破損時などはデフォルトへ
    }
    return { ...DEFAULT_ENTRY_SORT };
}

function saveEntrySortState() {
    try {
        localStorage.setItem(ENTRY_SORT_STORAGE_KEY, JSON.stringify(currentEntrySort));
    } catch {
        // ストレージ制限時は無視
    }
}

function updateSortControlsUI() {
    if (entrySortKeyEl) {
        entrySortKeyEl.value = currentEntrySort.key;
    }
    if (entrySortOrderBtn) {
        const labels = SORT_ORDER_LABELS[currentEntrySort.key] || { asc: '↑ 昇順', desc: '↓ 降順' };
        entrySortOrderBtn.textContent = labels[currentEntrySort.order];
    }
}

// モーダルオープン時のシリーズ編集値セットに is_completed を追加
// （.open-modal-btn の edit-series-modal 分岐内で以下を実行）
// document.getElementById('edit-series-completed').checked = Boolean(series.is_completed);

// シリーズ登録・編集の insert / update に is_completed を含める
// 登録: { name, memo, is_completed: Boolean(document.getElementById('add-series-completed')?.checked) }
// 更新: { name, memo, is_completed: Boolean(document.getElementById('edit-series-completed')?.checked) }

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 本データ（books）編集・表紙再取得
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const editBookModalEl = document.getElementById('edit-book-modal');
const editBookFormEl = document.getElementById('edit-book-form');
const editBookMessageEl = document.getElementById('edit-book-message');
const editBookCoverUrlEl = document.getElementById('edit-book-cover-url');
const editBookCoverPreviewEl = document.getElementById('edit-book-cover-preview');
const refetchCoverBtnEl = document.getElementById('refetch-cover-btn');
const refetchCoverStatusEl = document.getElementById('refetch-cover-status');

let currentEditingBook = null;

function populateSeriesSelect(selectedSeriesId) {
    const selectEl = document.getElementById('edit-book-series');
    if (!selectEl) return;
    selectEl.replaceChildren();

    const emptyOpt = document.createElement('option');
    emptyOpt.value = '';
    emptyOpt.textContent = '未設定';
    selectEl.appendChild(emptyOpt);

    seriesList.forEach((s) => {
        const opt = document.createElement('option');
        opt.value = s.id;
        opt.textContent = s.name;
        if (s.id === selectedSeriesId) opt.selected = true;
        selectEl.appendChild(opt);
    });
}

function renderEditBookCoverPreview(url, title) {
    if (!editBookCoverPreviewEl) return;
    editBookCoverPreviewEl.replaceChildren();

    if (!url) {
        editBookCoverPreviewEl.appendChild(createNoImage());
        return;
    }

    const img = document.createElement('img');
    img.src = url;
    img.alt = title ?? '';
    img.addEventListener('error', () => {
        editBookCoverPreviewEl.replaceChildren(createNoImage());
    }, { once: true });
    editBookCoverPreviewEl.appendChild(img);
}

function openEditBookModal(bookId) {
    const book = booksList.find((b) => b.id === bookId);
    if (!book || !editBookModalEl) return;

    currentEditingBook = book;
    if (editBookMessageEl) editBookMessageEl.textContent = '';
    if (refetchCoverStatusEl) refetchCoverStatusEl.textContent = '';

    document.getElementById('edit-book-id').value = book.id;
    document.getElementById('edit-book-isbn-display').textContent = book.isbn || '-';
    document.getElementById('edit-book-title').value = book.title ?? '';
    document.getElementById('edit-book-author').value = book.author ?? '';
    document.getElementById('edit-book-publisher').value = book.publisher ?? '';
    document.getElementById('edit-book-release-date').value = book.release_date ?? '';
    document.getElementById('edit-book-volume').value = book.volume ?? '';
    document.getElementById('edit-book-pages').value = book.pages ?? '';

    populateSeriesSelect(book.series_id ?? '');

    const targetCategory = book.category || 'その他';
    document.querySelectorAll('input[name="edit-book-category"]').forEach((radio) => {
        radio.checked = radio.value === targetCategory;
    });

    if (editBookCoverUrlEl) {
        editBookCoverUrlEl.value = book.cover_url ?? '';
    }
    renderEditBookCoverPreview(book.cover_url ?? '', book.title);

    editBookModalEl.showModal();
}

// 本棚画面の「本」サブタブ一覧をクリックしたときも本データ編集モーダルを開く
booksListEl?.addEventListener('click', (e) => {
    const button = e.target.closest('.book-item');
    if (!button) return;
    openEditBookModal(button.dataset.id);
});

// 表紙URLの手入力変更をプレビューに即時反映
editBookCoverUrlEl?.addEventListener('input', () => {
    const url = editBookCoverUrlEl.value.trim();
    const title = document.getElementById('edit-book-title')?.value || currentEditingBook?.title || '';
    renderEditBookCoverPreview(url, title);
});

// 画像サイズ＆縦横比を確認して「背景余白やバナーになりやすい画像」を除外する判定
function inspectCoverCandidate(url, timeoutMs = 7000) {
    return new Promise((resolve) => {
        const img = new Image();
        const timer = setTimeout(() => finish(null), timeoutMs);

        function finish(result) {
            clearTimeout(timer);
            img.onload = img.onerror = null;
            resolve(result);
        }

        img.onload = () => {
            const w = img.naturalWidth;
            const h = img.naturalHeight;
            if (!w || !h || w < 120 || h < 120) {
                finish(null);
                return;
            }
            // 一般的な書籍表紙（縦長〜正方形気味）の比率目安（width / height）
            const ratio = w / h;
            const looksLikeBookCover = ratio >= 0.45 && ratio <= 1.15;
            finish({ url, w, h, ratio, looksLikeBookCover });
        };

        img.onerror = () => finish(null);
        img.referrerPolicy = 'no-referrer';
        img.src = url;
    });
}

async function findBetterCoverUrl(isbn) {
    if (!isbn) return null;
    const candidates = coverCandidates(isbn);
    const inspected = (await Promise.all(candidates.map(inspectCoverCandidate))).filter(Boolean);
    if (inspected.length === 0) return null;

    // 1. 書籍比率に合うものを優先（その中では高解像度寄り）
    const preferred = inspected.filter((item) => item.looksLikeBookCover);
    if (preferred.length > 0) {
        return preferred[0].url;
    }
    // 2. 比率条件に合うものがなければ最初の有効画像へフォールバック
    return inspected[0].url;
}

refetchCoverBtnEl?.addEventListener('click', async () => {
    if (!currentEditingBook?.isbn) {
        if (refetchCoverStatusEl) refetchCoverStatusEl.textContent = 'ISBNがないため再取得できません';
        return;
    }

    refetchCoverBtnEl.disabled = true;
    if (refetchCoverStatusEl) refetchCoverStatusEl.textContent = '表紙候補を確認中…';

    try {
        const foundUrl = await findBetterCoverUrl(currentEditingBook.isbn);
        if (!foundUrl) {
            if (refetchCoverStatusEl) refetchCoverStatusEl.textContent = '適切な表紙画像が見つかりませんでした';
            showToast('表紙の再取得に失敗しました', 'warning');
            return;
        }
        editBookCoverUrlEl.value = foundUrl;
        renderEditBookCoverPreview(foundUrl, document.getElementById('edit-book-title')?.value);
        if (refetchCoverStatusEl) refetchCoverStatusEl.textContent = '候補を反映しました（更新ボタンで保存）';
        showToast('表紙候補を更新しました');
    } finally {
        refetchCoverBtnEl.disabled = false;
    }
});

editBookFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentEditingBook) return;

    if (editBookMessageEl) editBookMessageEl.textContent = '';

    const title = document.getElementById('edit-book-title').value.trim();
    if (!title) {
        showError(editBookMessageEl, 'タイトルを入力してください');
        return;
    }

    const author = document.getElementById('edit-book-author').value.trim() || null;
    const publisher = document.getElementById('edit-book-publisher').value.trim() || null;
    const releaseDateVal = document.getElementById('edit-book-release-date').value;
    const release_date = releaseDateVal || null;

    const volumeRaw = document.getElementById('edit-book-volume').value.trim();
    const volume = volumeRaw === '' ? null : Number(volumeRaw);
    if (volume !== null && Number.isNaN(volume)) {
        showError(editBookMessageEl, '巻数は数値で入力してください');
        return;
    }

    const pagesRaw = document.getElementById('edit-book-pages').value.trim();
    const pages = pagesRaw === '' ? null : Number(pagesRaw);
    if (pages !== null && (!Number.isInteger(pages) || pages < 1)) {
        showError(editBookMessageEl, 'ページ数は1以上の整数で入力してください');
        return;
    }

    const series_id = document.getElementById('edit-book-series').value || null;
    const category = editBookFormEl.querySelector('input[name="edit-book-category"]:checked')?.value || 'その他';
    const cover_url = editBookCoverUrlEl?.value.trim() || null;

    const submitBtn = e.submitter;
    if (submitBtn) submitBtn.disabled = true;

    try {
        const { error } = await sb
            .from('books')
            .update({
                title,
                author,
                publisher,
                release_date,
                volume,
                pages,
                series_id,
                category,
                cover_url,
            })
            .eq('id', currentEditingBook.id);

        if (error) {
            console.error(error);
            showError(editBookMessageEl, '本データの更新に失敗しました', error);
            showToast('⚠️ エラー：本データの更新に失敗しました', 'warning');
            return;
        }

        editBookFormEl.querySelector('.close-btn')?.click();
        await Promise.all([loadBooks(), loadEntries()]);
        showToast('✅ 本データを更新しました');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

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


async function loadEntries() {
    const { data, error } = await sb
        .from('entries')
        .select(`
            id,
            book_id,
            created_at,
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
                category,
                release_date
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

function compareNullableString(a, b, dir) {
    if (!a && !b) return 0;
    if (!a) return 1;
    if (!b) return -1;
    return jaCollator.compare(a, b) * dir;
}

function sortEntries(list) {
    const { key, order } = currentEntrySort;
    const dir = order === 'asc' ? 1 : -1;

    return [...list].sort((a, b) => {
        const bookA = a.books || {};
        const bookB = b.books || {};

        switch (key) {
            case 'title': {
                const diff = compareNullableString(bookA.title, bookB.title, dir);
                if (diff !== 0) return diff;
                return ((bookA.volume ?? 0) - (bookB.volume ?? 0)) * dir;
            }
            case 'author': {
                const diff = compareNullableString(bookA.author, bookB.author, dir);
                if (diff !== 0) return diff;
                const titleDiff = compareNullableString(bookA.title, bookB.title, 1);
                if (titleDiff !== 0) return titleDiff;
                return (bookA.volume ?? 0) - (bookB.volume ?? 0);
            }
            case 'release_date': {
                const diff = compareNullableString(bookA.release_date, bookB.release_date, dir);
                if (diff !== 0) return diff;
                return compareNullableString(bookA.title, bookB.title, 1);
            }
            case 'created_at':
            default:
                return compareNullableString(a.created_at, b.created_at, dir);
        }
    });
}

function renderEntriesList() {
    if (!entriesListEl || !entriesEmptyEl) return;

    updateEntryFilterCounts();

    const filteredEntries = entriesList.filter((entry) =>
        matchesAcquisition(entry, currentAcquisitionFilter)
        && matchesCategory(entry, currentCategoryFilter)
    );

    const sortedEntries = sortEntries(filteredEntries);

    entriesListEl.replaceChildren();
    entriesEmptyEl.hidden = sortedEntries.length > 0;

    sortedEntries.forEach((entry) => {
        entriesListEl.appendChild(createEntryItem(entry));
    });
}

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

function setShelfSubTab(tabName) {
    if (!shelfEntriesPanelEl || !shelfBooksPanelEl) return;
    shelfEntriesPanelEl.hidden = tabName !== 'entries';
    shelfBooksPanelEl.hidden = tabName !== 'books';

    shelfSubTabsEl?.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.shelfTab === tabName);
    });

    if (tabName === 'entries') {
        loadEntries();
    } else if (tabName === 'books') {
        loadBooks();
    }
}

shelfSubTabsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-shelf-tab]');
    if (!btn) return;
    setShelfSubTab(btn.dataset.shelfTab);
});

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

entrySortKeyEl?.addEventListener('change', () => {
    const newKey = entrySortKeyEl.value;
    currentEntrySort = {
        key: newKey,
        order: DEFAULT_ORDER_BY_KEY[newKey] || 'asc',
    };
    saveEntrySortState();
    updateSortControlsUI();
    renderEntriesList();
});

entrySortOrderBtn?.addEventListener('click', () => {
    currentEntrySort.order = currentEntrySort.order === 'asc' ? 'desc' : 'asc';
    saveEntrySortState();
    updateSortControlsUI();
    renderEntriesList();
});

function openEditEntryModal(entry) {
    if (!entry) return;

    currentEntryId = entry.id;

    const bookTitleEl = document.getElementById('edit-entry-book-title');
    if (bookTitleEl) bookTitleEl.textContent = entry.books?.title ?? '';

    document.getElementById('edit-entry-id').value = entry.id;
    const currentAcquisition = entry.acquisition || '未分類';
    document.querySelectorAll('input[name="edit-entry-acquisition-choice"]').forEach((radio) => {
        radio.checked = radio.value === currentAcquisition;
    });
    document.getElementById('edit-entry-signed').checked = Boolean(entry.signed);

    const choiceRadios = document.querySelectorAll('input[name="edit-entry-progress-choice"]');
    const currentProgress = (entry.progress ?? '').trim() || '未分類';

    choiceRadios.forEach((radio) => {
        radio.checked = radio.value === currentProgress;
    });

    document.getElementById('edit-entry-location').value = entry.storage_location ?? '';
    document.getElementById('edit-entry-memo').value = entry.memo ?? '';
    if (editEntryMessageEl) editEntryMessageEl.textContent = '';

    document.getElementById('edit-entry-modal')?.showModal();
}

// 本棚画面の一覧から本棚データ編集モーダルを開く
entriesListEl?.addEventListener('click', (e) => {
    const button = e.target.closest('.entry-item');
    if (!button) return;

    const entry = entriesList.find((item) => item.id === button.dataset.id);
    if (!entry) return;

    openEditEntryModal(entry);
});

// シリーズ詳細画面の本棚データ一覧からも本棚データ編集モーダルを開く
const detailSeriesEntriesEl = document.getElementById('detail-series-entries');
detailSeriesEntriesEl?.addEventListener('click', (e) => {
    const button = e.target.closest('.entry-item');
    if (!button) return;

    const entry = entriesList.find((item) => item.id === button.dataset.id);
    if (!entry) return;

    openEditEntryModal(entry);
});

editEntryFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    editEntryMessageEl.textContent = '';

    const id = document.getElementById('edit-entry-id').value;
    const selectedAcquisitionRadio = document.querySelector('input[name="edit-entry-acquisition-choice"]:checked');
    const acquisition = selectedAcquisitionRadio ? selectedAcquisitionRadio.value : '未分類';
    const signed = document.getElementById('edit-entry-signed').checked;

    const selectedRadio = document.querySelector('input[name="edit-entry-progress-choice"]:checked');
    const progress = selectedRadio ? selectedRadio.value : '';

    if (!progress) {
        showError(editEntryMessageEl, '読書状況を選択してください');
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

    if (progress === '読了') {
        updatePayload.finished_at = todayInJapan();
    }

    const { error } = await sb.from('entries').update(updatePayload).eq('id', id);

    if (error) {
        console.error(error);
        showError(editEntryMessageEl, '本棚情報の更新に失敗しました', error);
        showToast('⚠️ エラー：本棚情報の更新に失敗しました', 'warning');
    } else {
        editEntryMessageEl.textContent = '';
        editEntryFormEl.querySelector('.close-btn')?.click();
        loadEntries();
        showToast('✅ 正常：本棚情報を更新しました');
    }
});

updateSortControlsUI();



// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 本（books）一覧：フィルター・並び替え・描画
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const BOOK_SORT_STORAGE_KEY = 'bookshelf_book_sort_v1';

let currentBookCategoryFilter = 'all';
let currentBookSeriesFilter = 'all'; // 'all' | 'unassigned' | 'assigned'
let currentBookSort = loadSortState(BOOK_SORT_STORAGE_KEY);

const bookCategoryFilterEl = document.getElementById('book-category-filter');
const bookSeriesFilterEl = document.getElementById('book-series-filter');
const bookSortKeyEl = document.getElementById('book-sort-key');
const bookSortOrderBtn = document.getElementById('book-sort-order');

// ※ 本棚側の loadEntrySortState / saveEntrySortState も同じロジックなので、
//    ストレージキーを引数で受け取る共通関数にしておくと重複を防げます
function loadSortState(storageKey) {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (saved && SORT_ORDER_LABELS[saved.key] && (saved.order === 'asc' || saved.order === 'desc')) {
            return saved;
        }
    } catch {
        // 破損時などはデフォルトへ
    }
    return { ...DEFAULT_ENTRY_SORT };
}

function saveSortState(storageKey, sortState) {
    try {
        localStorage.setItem(storageKey, JSON.stringify(sortState));
    } catch {
        // ストレージ制限時は無視
    }
}

function updateSortControls(keyEl, orderBtn, sortState) {
    if (keyEl) {
        keyEl.value = sortState.key;
    }
    if (orderBtn) {
        const labels = SORT_ORDER_LABELS[sortState.key] || { asc: '↑ 昇順', desc: '↓ 降順' };
        orderBtn.textContent = labels[sortState.order];
    }
}

// 本データ取得
async function loadBooks() {
    const { data, error } = await sb
        .from('books')
        .select('id, isbn, title, author, publisher, cover_url, series_id, volume, category, release_date, pages, created_at')
        .order('created_at', { ascending: false });

    if (error) {
        console.error(error);
        showToast('⚠️ エラー：本の取得に失敗しました', 'warning');
        return;
    }
    booksList = data || [];
    renderBooksList();
    if (currentSeriesId) renderSeriesDetailView();
    renderSeriesList();
}

function matchesBookCategory(book, categoryFilter) {
    if (categoryFilter === 'all') return true;
    if (categoryFilter === 'その他') {
        return book.category === 'その他' || !book.category;
    }
    return book.category === categoryFilter;
}

function matchesBookSeries(book, seriesFilter) {
    if (seriesFilter === 'all') return true;
    const isUnassigned = !book.series_id;
    return seriesFilter === 'unassigned' ? isUnassigned : !isUnassigned;
}

function updateBookFilterCounts() {
    // 1. 分類タブの件数（現在のシリーズ設定フィルターを反映）
    const baseBySeries = booksList.filter((book) =>
        matchesBookSeries(book, currentBookSeriesFilter)
    );
    bookCategoryFilterEl?.querySelectorAll('button[data-category]').forEach((btn) => {
        const cat = btn.dataset.category;
        const count = cat === 'all'
            ? baseBySeries.length
            : baseBySeries.filter((book) => matchesBookCategory(book, cat)).length;
        const countEl = btn.querySelector('.count');
        if (countEl) countEl.textContent = `(${count})`;
    });

    // 2. シリーズ設定状況タブの件数（現在の分類フィルターを反映）
    const baseByCategory = booksList.filter((book) =>
        matchesBookCategory(book, currentBookCategoryFilter)
    );
    bookSeriesFilterEl?.querySelectorAll('button[data-series-filter]').forEach((btn) => {
        const filterVal = btn.dataset.seriesFilter;
        const count = filterVal === 'all'
            ? baseByCategory.length
            : baseByCategory.filter((book) => matchesBookSeries(book, filterVal)).length;
        const countEl = btn.querySelector('.count');
        if (countEl) countEl.textContent = `(${count})`;
    });
}

function sortBooks(list, sortState) {
    const { key, order } = sortState;
    const dir = order === 'asc' ? 1 : -1;

    return [...list].sort((a, b) => {
        switch (key) {
            case 'title': {
                const diff = compareNullableString(a.title, b.title, dir);
                if (diff !== 0) return diff;
                return ((a.volume ?? 0) - (b.volume ?? 0)) * dir;
            }
            case 'author': {
                const diff = compareNullableString(a.author, b.author, dir);
                if (diff !== 0) return diff;
                const titleDiff = compareNullableString(a.title, b.title, 1);
                if (titleDiff !== 0) return titleDiff;
                return (a.volume ?? 0) - (b.volume ?? 0);
            }
            case 'release_date': {
                const diff = compareNullableString(a.release_date, b.release_date, dir);
                if (diff !== 0) return diff;
                return compareNullableString(a.title, b.title, 1);
            }
            case 'created_at':
            default:
                return compareNullableString(a.created_at, b.created_at, dir);
        }
    });
}

function renderBooksList() {
    if (!booksListEl || !booksEmptyEl) return;

    updateBookFilterCounts();

    const filteredBooks = booksList.filter((book) =>
        matchesBookCategory(book, currentBookCategoryFilter)
        && matchesBookSeries(book, currentBookSeriesFilter)
    );

    const sortedBooks = sortBooks(filteredBooks, currentBookSort);

    booksListEl.replaceChildren();
    booksEmptyEl.hidden = sortedBooks.length > 0;

    sortedBooks.forEach((book) => {
        booksListEl.appendChild(createBookItem(book));
    });
}

function setBookCategoryFilter(category) {
    currentBookCategoryFilter = category || 'all';
    bookCategoryFilterEl?.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.category === currentBookCategoryFilter);
    });
    renderBooksList();
}

function setBookSeriesFilter(seriesFilter) {
    currentBookSeriesFilter = seriesFilter || 'all';
    bookSeriesFilterEl?.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.seriesFilter === currentBookSeriesFilter);
    });
    renderBooksList();
}

bookCategoryFilterEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-category]');
    if (!btn) return;
    setBookCategoryFilter(btn.dataset.category);
});

bookSeriesFilterEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-series-filter]');
    if (!btn) return;
    setBookSeriesFilter(btn.dataset.seriesFilter);
});

bookSortKeyEl?.addEventListener('change', () => {
    const newKey = bookSortKeyEl.value;
    currentBookSort = {
        key: newKey,
        order: DEFAULT_ORDER_BY_KEY[newKey] || 'asc',
    };
    saveSortState(BOOK_SORT_STORAGE_KEY, currentBookSort);
    updateSortControls(bookSortKeyEl, bookSortOrderBtn, currentBookSort);
    renderBooksList();
});

bookSortOrderBtn?.addEventListener('click', () => {
    currentBookSort.order = currentBookSort.order === 'asc' ? 'desc' : 'asc';
    saveSortState(BOOK_SORT_STORAGE_KEY, currentBookSort);
    updateSortControls(bookSortKeyEl, bookSortOrderBtn, currentBookSort);
    renderBooksList();
});

updateSortControls(bookSortKeyEl, bookSortOrderBtn, currentBookSort);






// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// タグ（tags / series_tags）管理・検索選択・未登録確認
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
let tagsList = [];
let seriesTagMap = new Map(); // seriesId -> tagId[]

const SERIES_SORT_STORAGE_KEY = 'bookshelf_series_sort_v1';
const SERIES_SORT_ORDER_LABELS = {
    created_at: { desc: '↓ 新しい順', asc: '↑ 古い順' },
    name:       { asc: '↑ 昇順',     desc: '↓ 降順' },
};
const SERIES_DEFAULT_ORDER_BY_KEY = {
    created_at: 'desc',
    name: 'asc',
};

let currentSeriesSort = loadSeriesSortState();

function loadSeriesSortState() {
    try {
        const saved = JSON.parse(localStorage.getItem(SERIES_SORT_STORAGE_KEY));
        if (saved && SERIES_SORT_ORDER_LABELS[saved.key] && (saved.order === 'asc' || saved.order === 'desc')) {
            return saved;
        }
    } catch {
        // 破損時などはデフォルトへ
    }
    return { key: 'created_at', order: 'desc' };
}

function saveSeriesSortState() {
    try {
        localStorage.setItem(SERIES_SORT_STORAGE_KEY, JSON.stringify(currentSeriesSort));
    } catch {
        // ストレージ制限時は無視
    }
}

function updateSeriesSortControlsUI() {
    const keyEl = document.getElementById('series-sort-key');
    const orderBtn = document.getElementById('series-sort-order');
    if (keyEl) keyEl.value = currentSeriesSort.key;
    if (orderBtn) {
        const labels = SERIES_SORT_ORDER_LABELS[currentSeriesSort.key] || { asc: '↑ 昇順', desc: '↓ 降順' };
        orderBtn.textContent = labels[currentSeriesSort.order];
    }
}

async function loadTagsAndSeriesTags() {
    const [tagsRes, linksRes] = await Promise.all([
        sb.from('tags').select('id, name').order('name'),
        sb.from('series_tags').select('series_id, tag_id'),
    ]);

    if (tagsRes.error) {
        console.error(tagsRes.error);
        showToast('⚠️ エラー：タグの取得に失敗しました', 'warning');
        return;
    }
    if (linksRes.error) {
        console.error(linksRes.error);
        showToast('⚠️ エラー：シリーズタグの取得に失敗しました', 'warning');
        return;
    }

    tagsList = tagsRes.data || [];
    const nextMap = new Map();
    (linksRes.data || []).forEach((row) => {
        if (!nextMap.has(row.series_id)) nextMap.set(row.series_id, []);
        nextMap.get(row.series_id).push(row.tag_id);
    });
    seriesTagMap = nextMap;

    renderSeriesList();
    if (currentSeriesId) renderSeriesDetailView();
}

// ログイン時にもタグ＆紐づけを読み込む（既存の onAuthStateChange 内でも呼ぶと安心です）
// setTimeout(loadTagsAndSeriesTags, 0);

// モーダルごとのタグ選択状態
const tagPickerState = {
    add: { selectedIds: new Set(), searchText: '' },
    edit: { selectedIds: new Set(), searchText: '' },
};

function renderTagPicker(mode) {
    const state = tagPickerState[mode];
    if (!state) return;

    const searchInput = document.getElementById(`${mode}-series-tag-search`);
    const selectedWrap = document.getElementById(`${mode}-series-selected-tags`);
    const candidatesWrap = document.getElementById(`${mode}-series-tag-candidates`);
    const addTagBtn = document.getElementById(`${mode}-series-add-tag-btn`);
    if (!selectedWrap || !candidatesWrap) return;

    const query = (state.searchText || '').trim().toLowerCase();
    const tagById = new Map(tagsList.map((t) => [t.id, t]));

    // 1. 選択中タグチップ
    selectedWrap.replaceChildren();
    Array.from(state.selectedIds).forEach((tagId) => {
        const tag = tagById.get(tagId);
        if (!tag) return;

        const chip = document.createElement('span');
        chip.className = 'tag-chip';
        chip.textContent = tag.name;

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'tag-chip-remove-btn';
        removeBtn.setAttribute('aria-label', `${tag.name} を外す`);
        removeBtn.textContent = '×';
        removeBtn.addEventListener('click', () => {
            state.selectedIds.delete(tagId);
            renderTagPicker(mode);
        });

        chip.appendChild(removeBtn);
        selectedWrap.appendChild(chip);
    });

    // 2. 検索語で絞り込んだ登録済みタグ候補
    candidatesWrap.replaceChildren();
    const filteredTags = query
        ? tagsList.filter((t) => t.name.toLowerCase().includes(query))
        : tagsList;

    filteredTags.forEach((tag) => {
        const isSelected = state.selectedIds.has(tag.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tag-candidate-btn ${isSelected ? 'is-selected' : ''}`;
        btn.textContent = isSelected ? `✓ ${tag.name}` : tag.name;
        btn.addEventListener('click', () => {
            if (state.selectedIds.has(tag.id)) {
                state.selectedIds.delete(tag.id);
            } else {
                state.selectedIds.add(tag.id);
            }
            renderTagPicker(mode);
        });
        candidatesWrap.appendChild(btn);
    });

    // 3. 入力文言が未登録タグなら「未登録タグを追加」ボタンを表示
    const exactRaw = (state.searchText || '').trim();
    const existsExact = tagsList.some((t) => t.name.toLowerCase() === exactRaw.toLowerCase());
    if (addTagBtn) {
        if (exactRaw && !existsExact) {
            addTagBtn.hidden = false;
            addTagBtn.textContent = `「${exactRaw}」を未登録タグとして追加`;
        } else {
            addTagBtn.hidden = true;
            addTagBtn.textContent = '';
        }
    }
    if (searchInput && searchInput.value !== state.searchText) {
        searchInput.value = state.searchText;
    }
}

async function confirmAndCreateTag(rawName) {
    const name = (rawName || '').trim();
    if (!name) return null;

    const existing = tagsList.find((t) => t.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing;

    const ok = window.confirm(`「${name}」は未登録のタグです。\nタグとして保存してこのシリーズに付与しますか？`);
    if (!ok) return null;

    const { data, error } = await sb
        .from('tags')
        .insert({ name })
        .select('id, name')
        .single();

    if (error) {
        console.error(error);
        showToast('⚠️ エラー：タグの保存に失敗しました', 'warning');
        return null;
    }

    tagsList.push(data);
    tagsList.sort((a, b) => jaCollator.compare(a.name, b.name));
    showToast(`✅ タグ「${data.name}」を追加しました`);
    return data;
}

// 検索入力・未登録追加ボタンのイベント登録
['add', 'edit'].forEach((mode) => {
    const searchEl = document.getElementById(`${mode}-series-tag-search`);
    const addBtnEl = document.getElementById(`${mode}-series-add-tag-btn`);

    searchEl?.addEventListener('input', () => {
        tagPickerState[mode].searchText = searchEl.value;
        renderTagPicker(mode);
    });

    addBtnEl?.addEventListener('click', async () => {
        const created = await confirmAndCreateTag(tagPickerState[mode].searchText);
        if (created) {
            tagPickerState[mode].selectedIds.add(created.id);
            tagPickerState[mode].searchText = '';
            renderTagPicker(mode);
        }
    });
});

async function syncSeriesTags(seriesId, selectedTagIds) {
    const targetSet = new Set(selectedTagIds);
    const currentIds = seriesTagMap.get(seriesId) || [];
    const currentSet = new Set(currentIds);

    const toAdd = Array.from(targetSet).filter((id) => !currentSet.has(id));
    const toRemove = currentIds.filter((id) => !targetSet.has(id));

    if (toRemove.length > 0) {
        const { error: delErr } = await sb
            .from('series_tags')
            .delete()
            .eq('series_id', seriesId)
            .in('tag_id', toRemove);
        if (delErr) throw delErr;
    }

    if (toAdd.length > 0) {
        const rows = toAdd.map((tag_id) => ({ series_id: seriesId, tag_id }));
        const { error: insErr } = await sb.from('series_tags').insert(rows);
        if (insErr) throw insErr;
    }
}

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ一覧・詳細の見た目＆並び替え更新
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝


function getSeriesVolumeSummary(seriesId) {
    const vols = booksList
        .filter((b) => b.series_id === seriesId && b.volume !== null && b.volume !== undefined && b.volume !== '')
        .map((b) => Number(b.volume))
        .filter((n) => !Number.isNaN(n))
        .sort((a, b) => a - b);

    if (vols.length === 0) return '巻数未設定';
    const minV = vols[0];
    const maxV = vols[vols.length - 1];
    if (minV === maxV) return `${maxV}巻`;
    return `${minV}〜${maxV}巻`;
}


// シリーズ詳細画面でもタグを表示
function renderSeriesDetailTags(seriesId) {
    const wrap = document.getElementById('detail-series-tags');
    if (!wrap) return;
    wrap.replaceChildren();

    const tagIds = seriesTagMap.get(seriesId) || [];
    const tagById = new Map(tagsList.map((t) => [t.id, t.name]));

    tagIds.forEach((id) => {
        const name = tagById.get(id);
        if (!name) return;
        const chip = document.createElement('span');
        chip.className = 'tag-chip';
        chip.textContent = name;
        wrap.appendChild(chip);
    });
}

// シリーズ並び替えイベント
document.getElementById('series-sort-key')?.addEventListener('change', (e) => {
    const key = e.target.value;
    currentSeriesSort = {
        key,
        order: SERIES_DEFAULT_ORDER_BY_KEY[key] || 'asc',
    };
    saveSeriesSortState();
    updateSeriesSortControlsUI();
    renderSeriesList();
});

document.getElementById('series-sort-order')?.addEventListener('click', () => {
    currentSeriesSort.order = currentSeriesSort.order === 'asc' ? 'desc' : 'asc';
    saveSeriesSortState();
    updateSeriesSortControlsUI();
    renderSeriesList();
});

updateSeriesSortControlsUI();


function getEarliestVolumeBook(seriesId) {
    const candidates = booksList
        .filter((b) => b.series_id === seriesId && b.volume !== null && b.volume !== undefined && b.volume !== '')
        .map((b) => ({ book: b, vol: Number(b.volume) }))
        .filter((item) => !Number.isNaN(item.vol));

    if (candidates.length === 0) return null;

    candidates.sort((a, b) => a.vol - b.vol);
    return candidates[0].book;
}

function createSeriesCoverElement(book, seriesName) {
    if (!book?.cover_url) {
        return createNoImage();
    }
const img = document.createElement('img');
    img.className = 'series-cover';
    img.src = book.cover_url;
    img.alt = `${seriesName} ${book.volume ?? ''}巻`;
    img.loading = 'lazy';
    img.addEventListener('error', () => {
        img.replaceWith(createNoImage());
    }, { once: true });

    return img;
}


let currentSeriesTagFilter = 'all'; // 'all' | 'untagged' | tagId
const seriesTagFilterEl = document.getElementById('series-tag-filter');

function matchesSeriesTag(series, tagFilter = currentSeriesTagFilter) {
    if (!tagFilter || tagFilter === 'all') return true;
    const tagIds = seriesTagMap.get(series.id) || [];
    if (tagFilter === 'untagged') {
        return tagIds.length === 0;
    }
    return tagIds.includes(tagFilter);
}

function renderSeriesTagFilterBar() {
    if (!seriesTagFilterEl) return;

    // 選択中のタグが削除された場合などに備えてリセット
    if (
        currentSeriesTagFilter !== 'all' &&
        currentSeriesTagFilter !== 'untagged' &&
        !tagsList.some((t) => String(t.id) === String(currentSeriesTagFilter))
    ) {
        currentSeriesTagFilter = 'all';
    }

    seriesTagFilterEl.replaceChildren();

    const makeFilterBtn = (filterValue, labelText, count) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.tagFilter = String(filterValue);
        btn.classList.toggle('active', String(currentSeriesTagFilter) === String(filterValue));

        const labelSpan = document.createElement('span');
        labelSpan.className = 'label';
        labelSpan.textContent = labelText;

        const countSpan = document.createElement('span');
        countSpan.className = 'count';
        countSpan.textContent = `(${count})`;

        btn.appendChild(labelSpan);
        btn.appendChild(countSpan);
        return btn;
    };

    // 1. すべて
    seriesTagFilterEl.appendChild(makeFilterBtn('all', 'すべて', seriesList.length));

    // 2. 登録済みタグ（件数付き）
    tagsList.forEach((tag) => {
        const count = seriesList.filter((s) => matchesSeriesTag(s, tag.id)).length;
        seriesTagFilterEl.appendChild(makeFilterBtn(tag.id, tag.name, count));
    });

    // 3. タグなし
    const untaggedCount = seriesList.filter((s) => matchesSeriesTag(s, 'untagged')).length;
    seriesTagFilterEl.appendChild(makeFilterBtn('untagged', 'タグなし', untaggedCount));
}

seriesTagFilterEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-tag-filter]');
    if (!btn) return;
    currentSeriesTagFilter = btn.dataset.tagFilter || 'all';
    renderSeriesList();
});


function sortSeries(list) {
    const { key, order } = currentSeriesSort;
    const dir = order === 'asc' ? 1 : -1;

    return [...list].sort((a, b) => {
        if (key === 'name') {
            return compareNullableString(a.name, b.name, dir);
        }
        return compareNullableString(a.created_at, b.created_at, dir);
    });
}





// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// アプリ更新・バージョン表示
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const APP_VERSION = '2026-12-16';
const appVersionEl = document.getElementById('app-version');
if (appVersionEl) {
    appVersionEl.textContent = `確認日時：${new Date().toLocaleString('ja-JP')} `;
}

async function refreshApp() {
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) {
        refreshBtn.disabled = true;
        refreshBtn.textContent = '更新中…';
    }
    try {
        const urls = ['./', 'index.html', 'style.css', 'app.js', 'camera.js'];
        await Promise.all(urls.map((u) => fetch(u, { cache: 'reload' })));
    } catch (err) {
        console.error(err);
    }
    location.reload();
}

document.getElementById('refresh-btn')?.addEventListener('click', refreshApp);