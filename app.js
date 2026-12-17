// ============================================================================
// 1. 接続設定・共通定数
// ============================================================================
const SUPABASE_URL = 'https://ojscuymcpevxksbyknpr.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_h6q3zbNKQAzKSBn5_Uj-Wg_QvYso6ZU';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const APP_VERSION = '2026-12-17';

const ENTRY_SORT_STORAGE_KEY = 'bookshelf_entry_sort_v1';
const BOOK_SORT_STORAGE_KEY = 'bookshelf_book_sort_v1';
const SERIES_SORT_STORAGE_KEY = 'bookshelf_series_sort_v1';

const DEFAULT_SORT = { key: 'created_at', order: 'desc' };

const SORT_ORDER_LABELS = {
    created_at:   { desc: '↓ 新しい順', asc: '↑ 古い順' },
    title:        { asc: '↑ 昇順',     desc: '↓ 降順' },
    author:       { asc: '↑ 昇順',     desc: '↓ 降順' },
    release_date: { desc: '↓ 新しい順', asc: '↑ 古い順' },
    name:         { asc: '↑ 昇順',     desc: '↓ 降順' },
    rating:       { desc: '↓ 高い順',   asc: '↑ 低い順' },
};

const DEFAULT_ORDER_BY_KEY = {
    created_at:   'desc',
    title:        'asc',
    author:       'asc',
    release_date: 'desc',
    name:         'asc',
    rating:       'desc',
};
const jaCollator = new Intl.Collator('ja', { numeric: true, sensitivity: 'base' });

// 画面全体の共有キャッシュ状態
let seriesList = [];
let booksList = [];
let entriesList = [];
let tagsList = [];
let seriesTagMap = new Map();

let currentSeriesId = null;
let currentEntryId = null;
let currentEditingBook = null;
let currentBookMode = 'camera';

// ============================================================================
// 2. 共通ユーティリティ（日付・通知・エラー・書影・並び替え・モーダル制御）
// ============================================================================
function sanitizeExternalUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;

    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.href;
        }
        return null;
    } catch {
        return null;
    }
}

function todayInJapan() {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
}

function showError(target, userMessage, error) {
    if (!target) return;
    target.textContent = userMessage;
    if (!error) {
        console.error(error);
    };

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

    setTimeout(() => toast.classList.add('show'), 10);

    const removeToast = () => {
        toast.classList.remove('show');
        setTimeout(() => t?.remove?.(), 300);
    };

    toast.addEventListener('click', () => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    });
    setTimeout(() => {
        if (toast.parentNode) {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }
    }, 3000);
    void removeToast;
}

function createNoImage() {
    const el = document.createElement('span');
    el.className = 'no-image';
    el.textContent = 'NO IMAGE';
    return el;
}

function createCoverElement(coverUrl, title, extraClass = 'book-cover') {
    if (!coverUrl) return createNoImage();
    const safeUrl = sanitizeExternalUrl(coverUrl);
    if (!safeUrl) return createNoImage();
    const img = document.createElement('img');
    img.className = extraClass;
    img.src = safeUrl
    img.alt = title ?? '';
    img.loading = 'lazy';
    img.addEventListener('error', () => img.replaceWith(createNoImage()), { once: true });
    return img;
}

function compareNullableString(a, b, dir) {
    if (!a && !b) return 0;
    if (!a) return 1;
    if (!b) return -1;
    return jaCollator.compare(a, b) * dir;
}

function compareBookRecords(bookA, bookB, key, order) {
    const dir = order === 'asc' ? 1 : -1;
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
            return 0;
    }
}

function loadSortState(storageKey, validKeys) {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (saved && validKeys.includes(saved.key) && (saved.order === 'asc' || saved.order === 'desc')) {
            return saved;
        }
    } catch {
        // 読み込み失敗時はデフォルトを返す
    }
    return { ...DEFAULT_SORT };
}

function saveSortState(storageKey, sortState) {
    try {
        localStorage.setItem(storageKey, JSON.stringify(sortState));
    } catch {
        // 保存制限時は無視
    }
}

function updateSortControls(keyEl, orderBtn, sortState) {
    if (keyEl) keyEl.value = sortState.key;
    if (orderBtn) {
        const labels = SORT_ORDER_LABELS[sortState.key] || { asc: '↑ 昇順', desc: '↓ 降順' };
        orderBtn.textContent = labels[sortState.order];
    }
}

function updateFilterCounts(containerEl, attrName, items, predicateFn) {
    containerEl?.querySelectorAll(`button[${attrName}]`).forEach((btn) => {
        const filterVal = btn.getAttribute(attrName);
        const count = predicateFn(filterVal, items);
        const countEl = btn.querySelector('.count');
        if (countEl) countEl.textContent = `(${count})`;
    });
}

function lockBodyScroll() {
    document.body.classList.add('modal-open');
}

function unlockBodyScroll() {
    if (!document.querySelector('dialog[open]')) {
        document.body.classList.remove('modal-open');
    }
}

function openModalSafely(modal) {
    if (!modal) return;
    modal.showModal();
    lockBodyScroll();
    requestAnimationFrame(() => {
        if (document.activeElement && modal.contains(document.activeElement)) {
            document.activeElement.blur();
        }
    });
}

// ============================================================================
// 3. ログイン・ヘッダーメニュー・画面切り替え・モーダル共通
// ============================================================================
const loginSectionEl = document.getElementById('login-section');
const loginFormEl = document.getElementById('login-form');
const loginMessageEl = document.getElementById('login-message');

const appSectionEl = document.getElementById('app-section');
const hamburgerMenuBtn = document.getElementById('hamburger-menu-button');
const headerTitleEl = document.getElementById('header-title');
const logoutButtonEl = document.getElementById('logout-button');
const appVersionEl = document.getElementById('app-version');
const tabBarEl = document.getElementById('tab-bar');

const seriesListViewEl = document.getElementById('series-list-view');
const seriesDetailViewEl = document.getElementById('series-detail-view');
const booksViewEl = document.getElementById('books-view');
const entriesViewEl = document.getElementById('entries-view');

const views = {
    series:  { el: seriesListViewEl,  title: 'シリーズ一覧' },
    books:   { el: booksViewEl,       title: '本' },
    entries: { el: entriesViewEl,     title: '本棚' },
};
const GITHUB_OWNER = 'sevenpersonalip7-commits';
const GITHUB_REPO = 'bookshelf';
const GITHUB_BRANCH = 'main';

const UPDATE_LOG_STORAGE_KEY = 'bookshelf_last_update_log_v1';

const updateChangelogEl = document.getElementById('update-changelog');
const updateChangelogMetaEl = document.getElementById('update-changelog-meta');
const updateChangelogNoteEl = document.getElementById('update-changelog-note');

if (appVersionEl) {
    appVersionEl.textContent = `確認日時：${new Date().toLocaleString('ja-JP')} `;
}

function showView(name) {
    currentSeriesId = null;
    if (seriesDetailViewEl) seriesDetailViewEl.hidden = true;

    views.series.el.hidden = name !== 'series';
    views.books.el.hidden = name !== 'books';
    views.entries.el.hidden = name !== 'entries';

    headerTitleEl.textContent = views[name].title;
    tabBarEl?.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.view === name);
    });

    isbnSearchFormEl?.reset();
    if (name === 'books') {
        setBookMode('isbn');
    } else {
        stopCamera();
        clearBookPreview();
    }
}

sb.auth.onAuthStateChange((event, session) => {
    console.log(event);
    if (session) {
        setTimeout(() => {
            loadSeries();
            loadBooks();
            loadEntries();
            loadTagsAndSeriesTags();
        }, 0);
        loginSectionEl.hidden = true;
        hamburgerMenuBtn.hidden = false;
        appSectionEl.hidden = false;
        headerTitleEl.textContent = 'シリーズ一覧';
    } else {
        currentSeriesId = null;
        seriesList = [];
        booksList = [];
        entriesList = [];
        tagsList = [];
        seriesTagMap = new Map();
        renderSeriesList();
        renderBooksList();
        renderEntriesList();
        stopCamera();
        loginSectionEl.hidden = false;
        hamburgerMenuBtn.hidden = true;
        appSectionEl.hidden = true;
        headerTitleEl.textContent = '本棚';
    }
});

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

function renderSavedUpdateLog() {
    if (!updateChangelogEl || !updateChangelogMetaEl || !updateChangelogNoteEl) return;
    try {
        const saved = JSON.parse(localStorage.getItem(UPDATE_LOG_STORAGE_KEY) || 'null');
        if (!saved || !saved.updatedAt) {
            updateChangelogEl.hidden = true;
            return;
        }
        updateChangelogMetaEl.textContent = `最新更新：${saved.updatedAt}`;
        updateChangelogNoteEl.textContent = saved.note || '変更内容の記録なし';
        updateChangelogEl.hidden = false;
    } catch {
        updateChangelogEl.hidden = true;
    }
}

async function fetchLatestGitHubUpdate() {
    if (!GITHUB_OWNER || !GITHUB_REPO || GITHUB_OWNER.startsWith('あなたの')) {
        return null;
    }
    const url = `https://api.github.com/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/commits?sha=${encodeURIComponent(GITHUB_BRANCH)}&per_page=1`;
    const res = await fetch(url, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
    });
    if (!res.ok) {
        throw new Error(`GitHub API: ${res.status}`);
    }
    const commits = await res.json();
    const latest = Array.isArray(commits) ? commits[0] : null;
    if (!latest?.commit) return null;

    const rawDate = latest.commit.committer?.date || latest.commit.author?.date;
    const formattedDate = rawDate
        ? new Date(rawDate).toLocaleString('ja-JP')
        : new Date().toLocaleString('ja-JP');

    const fullMessage = (latest.commit.message || '').trim();
    const firstLine = fullMessage.split('\n')[0] || '変更内容の記載なし';

    return {
        updatedAt: formattedDate,
        note: firstLine,
    };
}

renderSavedUpdateLog();

async function refreshApp() {
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) {
        refreshBtn.disabled = true;
        refreshBtn.textContent = '更新中…';
    }
    showToast('🔄 GitHubから最新情報を確認中…');

    try {
        const ghInfo = await fetchLatestGitHubUpdate();
        if (ghInfo) {
            localStorage.setItem(UPDATE_LOG_STORAGE_KEY, JSON.stringify(ghInfo));
            renderSavedUpdateLog();
        }
    } catch (err) {
        console.error(err);
    }

    try {
        const urls = ['./', 'index.html', 'style.css', 'app.js', 'camera.js'];
        await Promise.all(urls.map((u) => fetch(u, { cache: 'reload' })));
        showToast('✅ 最新に更新しました');
    } catch (err) {
        console.error(err);
        showToast('⚠️ 更新の確認中に一部通信エラーが発生しました', 'warning');
    }

    setTimeout(() => {
        location.reload();
    }, 350);
}

document.getElementById('refresh-btn')?.addEventListener('click', refreshApp);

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
    }
});

document.querySelectorAll('.open-modal-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        const targetId = btn.dataset.modalTarget;
        const modal = document.getElementById(targetId);
        if (!modal) return;

        if (targetId === 'add-series-modal') {
            tagPickerState.add = { selectedIds: new Set(), searchText: '' };
            renderTagPicker('add');
        } else if (targetId === 'edit-series-modal') {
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
        } else if (targetId === 'edit-tags-modal') {
            populateEditTagSelect();
        }

        openModalSafely(modal);
    });
});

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

// ============================================================================
// 4. シリーズ画面（一覧・絞り込み・並び替え・詳細・登録/編集/削除）
// ============================================================================
const seriesListEl = document.getElementById('series-list');
const seriesEmptyEl = document.getElementById('series-empty');
const seriesTagFilterEl = document.getElementById('series-tag-filter');
const seriesSortKeyEl = document.getElementById('series-sort-key');
const seriesSortOrderBtn = document.getElementById('series-sort-order');

const addSeriesModalEl = document.getElementById('add-series-modal');
const addSeriesFormEl = document.getElementById('add-series-form');
const addSeriesMessageEl = document.getElementById('add-series-message');

const editSeriesModalEl = document.getElementById('edit-series-modal');
const editSeriesFormEl = document.getElementById('edit-series-form');
const editSeriesMessageEl = document.getElementById('edit-series-message');

// タグ複数選択（空のときは「すべて」で絞り込み解除）
let selectedSeriesTagFilters = new Set();
let currentSeriesSort = loadSortState(SERIES_SORT_STORAGE_KEY, ['created_at', 'name', 'author', 'rating']);
updateSortControls(seriesSortKeyEl, seriesSortOrderBtn, currentSeriesSort);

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

function matchesSingleSeriesTag(series, filterVal) {
    const tagIds = (seriesTagMap.get(series.id) || []).map(String);
    if (filterVal === 'untagged') return tagIds.length === 0;
    return tagIds.includes(String(filterVal));
}

function getSeriesVolumesSorted(seriesId) {
    return booksList
        .filter((b) => b.series_id === seriesId && b.volume !== null && b.volume !== undefined && b.volume !== '')
        .map((b) => ({ book: b, vol: Number(b.volume) }))
        .filter((item) => !Number.isNaN(item.vol))
        .sort((a, b) => a.vol - b.vol);
}

function getSeriesVolumeSummary(seriesId) {
    const items = getSeriesVolumesSorted(seriesId);
    if (items.length === 0) return '巻数未設定';
    const minV = items[0].vol;
    const maxV = items[items.length - 1].vol;
    return minV === maxV ? `${maxV}巻` : `${minV}〜${maxV}巻`;
}

function getEarliestVolumeBook(seriesId) {
    const items = getSeriesVolumesSorted(seriesId);
    return items.length > 0 ? items[0].book : null;
}

// シリーズの代表著者名（一番若い巻数の本の著者）を取得する
function getSeriesRepresentativeAuthor(seriesId) {
    const earliestBook = getEarliestVolumeBook(seriesId);
    if (earliestBook?.author) return earliestBook.author;

    const fallbackBook = booksList.find((b) => b.series_id === seriesId && b.author);
    return fallbackBook?.author || '';
}

function getSeriesRatingSummary(seriesId) {
    const bookIds = new Set(
        booksList.filter((b) => b.series_id === seriesId).map((b) => b.id)
    );
    if (bookIds.size === 0) {
        return { avg: null, count: 0, label: '評価なし' };
    }

    const ratings = entriesList
        .filter((entry) => {
            if (!bookIds.has(entry.book_id)) return false;
            if (entry.acquisition === '未分類') return false;
            if (entry.rating === null || entry.rating === undefined || entry.rating === '') return false;
            const num = Number(entry.rating);
            return !Number.isNaN(num);
        })
        .map((entry) => Number(entry.rating));

    if (ratings.length === 0) {
        return { avg: null, count: 0, label: '評価なし' };
    }

    const sum = ratings.reduce((acc, v) => acc + v, 0);
    const avg = sum / ratings.length;
    return {
        avg,
        count: ratings.length,
        label: `★${avg.toFixed(1)}`,
    };
}

function matchesSeriesTag(series, activeFilters = selectedSeriesTagFilters) {
    if (!activeFilters || activeFilters.size === 0) return true;
    return Array.from(activeFilters).every((filterVal) => matchesSingleSeriesTag(series, filterVal));
}

function renderSeriesTagFilterBar() {
    if (!seriesTagFilterEl) return;

    const validTagIds = new Set(tagsList.map((t) => String(t.id)));
    Array.from(selectedSeriesTagFilters).forEach((val) => {
        if (val !== 'untagged' && !validTagIds.has(String(val))) {
            selectedSeriesTagFilters.delete(val);
        }
    });

    const isAllActive = selectedSeriesTagFilters.size === 0;
    seriesTagFilterEl.replaceChildren();

    const makeFilterBtn = (filterValue, labelText, count, isActive) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.tagFilter = String(filterValue);
        btn.classList.toggle('active', isActive);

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

    seriesTagFilterEl.appendChild(makeFilterBtn('all', 'すべて', seriesList.length, isAllActive));

    const sortedTags = tagsList
        .map((tag) => ({
            tag,
            count: seriesList.filter((s) => matchesSingleSeriesTag(s, tag.id)).length,
        }))
        .filter(({ tag, count }) => count > 0 || selectedSeriesTagFilters.has(String(tag.id)))
        .sort((a, b) => {
            if (b.count !== a.count) return b.count - a.count;
            return jaCollator.compare(a.tag.name, b.tag.name);
        });

    sortedTags.forEach(({ tag, count }) => {
        const key = String(tag.id);
        seriesTagFilterEl.appendChild(makeFilterBtn(key, tag.name, count, selectedSeriesTagFilters.has(key)));
    });

    const untaggedCount = seriesList.filter((s) => matchesSingleSeriesTag(s, 'untagged')).length;
    if (untaggedCount > 0 || selectedSeriesTagFilters.has('untagged')) {
        seriesTagFilterEl.appendChild(
            makeFilterBtn('untagged', 'タグなし', untaggedCount, selectedSeriesTagFilters.has('untagged'))
        );
    }
}

function sortSeries(list) {
    const { key, order } = currentSeriesSort;
    const dir = order === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
        if (key === 'name') {
            return compareNullableString(a.name, b.name, dir);
        }
        if (key === 'author') {
            const diff = compareNullableString(
                getSeriesRepresentativeAuthor(a.id),
                getSeriesRepresentativeAuthor(b.id),
                dir
            );
            if (diff !== 0) return diff;
            return compareNullableString(a.name, b.name, 1);
        }
        if (key === 'rating') {
            const avgA = getSeriesRatingSummary(a.id).avg;
            const avgB = getSeriesRatingSummary(b.id).avg;
            if (avgA === null && avgB === null) {
                return compareNullableString(a.name, b.name, 1);
            }
            if (avgA === null) return 1;
            if (avgB === null) return -1;
            if (avgA !== avgB) return (avgA - avgB) * dir;
            return compareNullableString(a.name, b.name, 1);
        }
        return compareNullableString(a.created_at, b.created_at, dir);
    });
}

function createSeriesItem(series) {
    const earliestBook = getEarliestVolumeBook(series.id);

    const mainInfoDiv = document.createElement('div');
    mainInfoDiv.className = 'series-main-info';

    const titleEl = document.createElement('div');
    titleEl.className = 'series-name';
    titleEl.textContent = series.name;
    mainInfoDiv.appendChild(titleEl);

    if (earliestBook?.author) {
        const authorEl = document.createElement('div');
        authorEl.className = 'series-author-line';
        authorEl.textContent = earliestBook.author;
        mainInfoDiv.appendChild(authorEl);
    }

const statusMetaEl = document.createElement('div');
statusMetaEl.className = 'series-status-meta';
const completedLabel = series.is_completed ? '完結' : '続刊中';
const ratingSummary = getSeriesRatingSummary(series.id);
statusMetaEl.textContent = `${getSeriesVolumeSummary(series.id)}、${completedLabel}、${ratingSummary.label}`;
mainInfoDiv.appendChild(statusMetaEl);

    if (series.memo) {
        const memoEl = document.createElement('div');
        memoEl.className = 'series-memo-line';
        memoEl.textContent = series.memo;
        mainInfoDiv.appendChild(memoEl);
    }

    const tagIds = seriesTagMap.get(series.id) || [];
    if (tagIds.length > 0) {
        const tagsRow = document.createElement('div');
        tagsRow.className = 'series-tags-row';
        const tagById = new Map(tagsList.map((t) => [t.id, t.name]));

        tagIds.forEach((id) => {
            const label = tagById.get(id);
            if (!label) return;
            const chip = document.createElement('span');
            chip.className = 'tag-chip';
            chip.textContent = label;
            tagsRow.appendChild(chip);
        });

        if (tagsRow.childElementCount > 0) {
            mainInfoDiv.appendChild(tagsRow);
        }
    }

    const coverEl = createCoverElement(
        earliestBook?.cover_url,
        `${series.name} ${earliestBook?.volume ?? ''}巻`,
        'series-cover series-right-cover'
    );

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'series-item';
    button.dataset.id = series.id;
    button.appendChild(mainInfoDiv);
    button.appendChild(coverEl);

    const li = document.createElement('li');
    li.appendChild(button);
    return li;
}

function renderSeriesList() {
    if (!seriesListEl || !seriesEmptyEl) return;

    renderSeriesTagFilterBar();
    const filtered = seriesList.filter((series) => matchesSeriesTag(series, selectedSeriesTagFilters));
    const sorted = sortSeries(filtered);

    seriesListEl.replaceChildren();
    seriesEmptyEl.hidden = sorted.length > 0;
    sorted.forEach((series) => seriesListEl.appendChild(createSeriesItem(series)));
}

function showSeriesListView() {
    showView('series');
    loadSeries();
}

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

function renderSeriesVolumes(series, relatedBooks) {
    const volumesListEl = document.getElementById('detail-series-volumes');
    const volumesEmptyEl = document.getElementById('detail-series-volumes-empty');
    if (!volumesListEl || !volumesEmptyEl) return;

    volumesListEl.replaceChildren();

    const booksByVol = new Map();
    let maxIntVolume = 0;

    relatedBooks.forEach((book) => {
        if (book.volume === null || book.volume === undefined || book.volume === '') return;
        const num = Number(book.volume);
        if (Number.isNaN(num)) return;

        if (!booksByVol.has(num)) booksByVol.set(num, []);
        booksByVol.get(num).push(book);
        if (Number.isInteger(num) && num > maxIntVolume) maxIntVolume = num;
    });

    if (booksByVol.size === 0 && series.is_completed) {
        volumesEmptyEl.hidden = false;
        return;
    }
    volumesEmptyEl.hidden = true;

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

        btn.addEventListener('click', () => {
            if (isOwned) {
                openEditBookModal(matchedBooks[0].id);
            } else {
                showToast(`${v}巻はまだ所持していません`, 'warning');
            }
        });

        volumesListEl.appendChild(btn);
    }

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

    const bookById = new Map(relatedBooks.map((b) => [b.id, b]));
    const relatedEntries = entriesList
        .filter((entry) => bookById.has(entry.book_id))
        .sort((a, b) => {
            const bookA = bookById.get(a.book_id) || a.books || {};
            const bookB = bookById.get(b.book_id) || b.books || {};

            const rawVolA = bookA.volume;
            const rawVolB = bookB.volume;
            const hasVolA = rawVolA !== null && rawVolA !== undefined && rawVolA !== '' && !Number.isNaN(Number(rawVolA));
            const hasVolB = rawVolB !== null && rawVolB !== undefined && rawVolB !== '' && !Number.isNaN(Number(rawVolB));

            if (hasVolA && hasVolB) {
                const volDiff = Number(rawVolA) - Number(rawVolB);
                if (volDiff !== 0) return volDiff;
            } else if (hasVolA) {
                return -1;
            } else if (hasVolB) {
                return 1;
            }

            const titleDiff = compareNullableString(bookA.title, bookB.title, 1);
            if (titleDiff !== 0) return titleDiff;

            return compareNullableString(a.created_at, b.created_at, 1);
        });

    seriesEntriesEmptyEl.hidden = relatedEntries.length > 0;
    relatedEntries.forEach((entry) => {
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
    const ratingSummary = getSeriesRatingSummary(series.id);
const detailRatingEl = document.getElementById('detail-series-rating');
if (detailRatingEl) {
    detailRatingEl.textContent = ratingSummary.avg !== null
        ? `評価平均：${ratingSummary.label}（${ratingSummary.count}件）`
        : '評価平均：評価なし';
}
    renderSeriesDetailTags(series.id);
    const relatedBooks = booksList.filter((b) => b.series_id === series.id);
    renderSeriesVolumes(series, relatedBooks);
    renderSeriesEntries(relatedBooks);
}

seriesTagFilterEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-tag-filter]');
    if (!btn) return;

    const val = String(btn.dataset.tagFilter || 'all');
    if (val === 'all') {
        selectedSeriesTagFilters.clear();
    } else if (selectedSeriesTagFilters.has(val)) {
        selectedSeriesTagFilters.delete(val);
    } else {
        selectedSeriesTagFilters.add(val);
    }

    renderSeriesList();
});

seriesSortKeyEl?.addEventListener('change', () => {
    const key = seriesSortKeyEl.value;
    currentSeriesSort = { key, order: DEFAULT_ORDER_BY_KEY[key] || 'asc' };
    saveSortState(SERIES_SORT_STORAGE_KEY, currentSeriesSort);
    updateSortControls(seriesSortKeyEl, seriesSortOrderBtn, currentSeriesSort);
    renderSeriesList();
});

seriesSortOrderBtn?.addEventListener('click', () => {
    currentSeriesSort.order = currentSeriesSort.order === 'asc' ? 'desc' : 'asc';
    saveSortState(SERIES_SORT_STORAGE_KEY, currentSeriesSort);
    updateSortControls(seriesSortKeyEl, seriesSortOrderBtn, currentSeriesSort);
    renderSeriesList();
});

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

addSeriesFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('add-series-name').value.trim();
    const memo = document.getElementById('add-series-memo').value.trim();
    const is_completed = Boolean(document.getElementById('add-series-completed')?.checked);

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
        addSeriesModalEl?.close();
        showToast('✅ 正常：シリーズの登録に成功しました');
    } catch (tagErr) {
        console.error(tagErr);
        showToast('⚠️ シリーズは登録されましたが、タグの紐づけに失敗しました', 'warning');
    }
});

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
        const msg = error.code === '23505' ? 'このシリーズはすでに登録されています' : 'シリーズの更新に失敗しました';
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
        editSeriesModalEl?.close();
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
    showSeriesListView();
});

// ============================================================================
// 5. 本画面（カメラ・ISBN検索・書誌プレビュー・登録）
// ============================================================================
const isbnSearchFormEl = document.getElementById('isbn-search-form');
const addBookMessageEl = document.getElementById('add-book-message');
const bookPreviewEl = document.getElementById('book-preview');
const bookRegisterFormEl = document.getElementById('book-register-form');
const bookModeBarEl = document.getElementById('book-mode');
const cameraAreaEl = document.getElementById('camera-area');
const scanStatusEl = document.getElementById('scan-status');

let bookDraft = null;
const isProvisional = (title) => /[（(]仮[）)]/.test(title ?? '');

let scanWatchdogTimer = null;
let scanElapsedTimer = null;

function clearScanTimers() {
    if (scanWatchdogTimer) {
        clearTimeout(scanWatchdogTimer);
        scanWatchdogTimer = null;
    }
    if (scanElapsedTimer) {
        clearInterval(scanElapsedTimer);
        scanElapsedTimer = null;
    }
}

function startScanWatchdog() {
    clearScanTimers();
    const startedAt = Date.now();

    scanElapsedTimer = setInterval(() => {
        const sec = Math.floor((Date.now() - startedAt) / 1000);
        if (!scanStatusEl || isSearchingIsbn) return;
        if (sec >= 4 && sec < 12) {
            scanStatusEl.textContent = `バーコードを探しています…（${sec}秒経過：ピントが合わない場合は少し離してみてください）`;
        }
    }, 1000);

    scanWatchdogTimer = setTimeout(() => {
        if (!scanStatusEl || isSearchingIsbn) return;
        scanStatusEl.textContent = '読み取りに時間がかかっています。明るさや距離を調整するか、下の入力欄からISBNを入力できます。';
    }, 12000);
}

function startSearchProgressNotice() {
    let sec = 0;
    const timer = setInterval(() => {
        sec += 1;
        if (!isSearchingIsbn) {
            clearInterval(timer);
            return;
        }
        if (addBookMessageEl && sec >= 3) {
            addBookMessageEl.textContent = `書誌情報・表紙を検索中…（${sec}秒経過）`;
        }
    }, 1000);
    return () => clearInterval(timer);
}

function validateIsbn(input) {
    const s = input.normalize('NFKC').replace(/[-\s]/g, '');
    if (!/^\d{13}$/.test(s)) return { isbn: null, error: '13桁の数字で入力してください' };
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
    const res = await fetch(`[https://api.openbd.jp/v1/get?isbn=$](https://api.openbd.jp/v1/get?isbn=$){isbn}`);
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
    const res = await fetch(`[https://ndlsearch.ndl.go.jp/api/opensearch?isbn=$](https://ndlsearch.ndl.go.jp/api/opensearch?isbn=$){isbn}`);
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
        `[https://img.hanmoto.com/bd/img/$](https://img.hanmoto.com/bd/img/$){isbn13}.jpg`,
        `[https://ndlsearch.ndl.go.jp/thumbnail/$](https://ndlsearch.ndl.go.jp/thumbnail/$){isbn13}.jpg`,
    ];
    const isbn10 = isbn13to10(isbn13);
    if (isbn10) {
        urls.push(`[https://images-na.ssl-images-amazon.com/images/P/$](https://images-na.ssl-images-amazon.com/images/P/$){isbn10}.09.LZZZZZZZ.jpg`);
    }
    urls.push(`[https://covers.openlibrary.org/b/isbn/$](https://covers.openlibrary.org/b/isbn/$){isbn13}-L.jpg?default=false`);
    return urls;
}

function probeImage(url, timeoutMs = 8000) {
    return new Promise((resolve) => {
        const img = new Image();
        let settled = false;
        const timer = setTimeout(() => {
            if (!settled) {
                settled = true;
                img.onload = img.onerror = null;
                resolve({ url, ok: false, reason: 'timeout' });
            }
        }, timeoutMs);

        function finish(ok, reason = '') {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            img.onload = img.onerror = null;
            resolve({ url, ok, reason });
        }

        img.onload = () => {
            if (img.naturalWidth > 10 && img.naturalHeight > 10) {
                finish(true, `${img.naturalWidth}x${img.naturalHeight}`);
            } else {
                finish(false, 'too_small');
            }
        };
        img.onerror = () => finish(false, 'load_error');
        img.referrerPolicy = 'no-referrer';
        img.src = url;
    });
}

async function findCoverUrl(isbn) {
    const urls = coverCandidates(isbn);
    const results = await Promise.all(urls.map((u) => probeImage(u)));
    console.log('[findCoverUrl]', isbn, results);
    const hit = results.find((r) => r.ok);
    return hit ? hit.url : null;
}

let selectedAssistSeriesId = null;

function clearBookPreview() {
    bookDraft = null;
    selectedAssistSeriesId = null;
    if (bookPreviewEl) bookPreviewEl.hidden = true;
    if (bookRegisterFormEl) bookRegisterFormEl.hidden = true;

    const assistBoxEl = document.getElementById('series-assist-box');
    const volBadgeEl = document.getElementById('extracted-volume-badge');
    const candidatesAreaEl = document.getElementById('series-candidates-area');
    const candidateListEl = document.getElementById('series-candidate-list');
    const newAreaEl = document.getElementById('series-new-area');
    const newSeriesInputEl = document.getElementById('new-series-title-input');

    if (assistBoxEl) assistBoxEl.hidden = true;
    if (volBadgeEl) {
        volBadgeEl.textContent = '';
        volBadgeEl.hidden = true;
    }
    if (candidatesAreaEl) candidatesAreaEl.hidden = true;
    if (candidateListEl) candidateListEl.replaceChildren();
    if (newAreaEl) newAreaEl.hidden = true;
    if (newSeriesInputEl) newSeriesInputEl.value = '';
}

function setSelectedAssistSeries(series, detectedVol) {
    selectedAssistSeriesId = series?.id ?? null;
    if (bookDraft) {
        bookDraft.series_id = selectedAssistSeriesId;
        if (detectedVol && !bookDraft.volume) {
            bookDraft.volume = detectedVol;
        }
    }
    const candidateListEl = document.getElementById('series-candidate-list');
    candidateListEl?.querySelectorAll('button').forEach((btn) => {
        const isMatched = btn.dataset.seriesId === String(selectedAssistSeriesId);
        btn.classList.toggle('active', isMatched);
    });

    if (series) {
        showToast(`シリーズ「${series.name}」を選択しました`);
    }
}

function renderBookPreview(book) {
    if (!bookPreviewEl || !bookRegisterFormEl) return;

    selectedAssistSeriesId = null;

    document.getElementById('preview-title').textContent = book.title ?? '';
    document.getElementById('preview-author').textContent = book.author ? `著者：${book.author}` : '';
    document.getElementById('preview-publisher').textContent = book.publisher ? `出版社：${book.publisher}` : '';
    document.getElementById('preview-release-date').textContent =
        book.releaseDate ? `発売日：${book.releaseDate.slice(0, 7)}` : '';

    const coverEl = document.getElementById('preview-cover');
    if (coverEl) {
        coverEl.replaceChildren();
        coverEl.appendChild(createCoverElement(book.coverUrl, book.title, ''));
    }

    const registerMsgEl = document.getElementById('register-book-message');
    if (registerMsgEl) registerMsgEl.textContent = '';

    bookPreviewEl.hidden = false;
    bookRegisterFormEl.hidden = false;

    assistBookRegistration(book);
}

let isSearchingIsbn = false;
let lastScannedIsbn = '';
let lastScannedAt = 0;

function onIsbnRead(isbn) {
    clearScanTimers();

    const now = Date.now();
    if (isbn === lastScannedIsbn && now - lastScannedAt < 2500) {
        return;
    }
    if (isSearchingIsbn) {
        return;
    }

    lastScannedIsbn = isbn;
    lastScannedAt = now;

    if (scanStatusEl) {
        scanStatusEl.textContent = `読み取りました（${isbn}）。検索中です…（カメラはそのまま使えます）`;
    }
    const isbnInputEl = document.getElementById('isbn-input');
    if (isbnInputEl) {
        isbnInputEl.value = isbn;
    }
    isbnSearchFormEl?.requestSubmit();
}

isbnSearchFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSearchingIsbn) return;

    const isbnInputEl = document.getElementById('isbn-input');
    const rawInput = isbnInputEl?.value ?? '';
    clearBookPreview();
    if (addBookMessageEl) addBookMessageEl.textContent = '';

    const { isbn, error } = validateIsbn(rawInput);
    if (error) {
        showError(addBookMessageEl, error);
        return;
    }

    isSearchingIsbn = true;
    const submitBtn = isbnSearchFormEl.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    if (addBookMessageEl) addBookMessageEl.textContent = '書誌情報・表紙を検索中…';
    const stopProgressNotice = startSearchProgressNotice();

    try {
        const fetched = await fetchBook(isbn);
        if (!fetched) {
            showError(addBookMessageEl, '該当する書誌情報が見つかりませんでした');
            return;
        }

        const resolvedCoverUrl = fetched.coverUrl || (await findCoverUrl(fetched.isbn || isbn));
        bookDraft = {
            ...fetched,
            isbn: fetched.isbn || isbn,
            coverUrl: resolvedCoverUrl,
            volume: extractVolumeFromTitle(fetched.title),
            series_id: null,
        };

        if (addBookMessageEl) addBookMessageEl.textContent = '';
        renderBookPreview(bookDraft);
    } catch (err) {
        console.error(err);
        showError(addBookMessageEl, '書誌情報の取得に失敗しました', err);
    } finally {
        stopProgressNotice();
        isSearchingIsbn = false;
        if (submitBtn) submitBtn.disabled = false;
        if (scanStatusEl && currentBookMode === 'camera') {
            scanStatusEl.textContent = 'バーコードの上の段を、白い枠に入れてください';
        }
    }
});

function setBookMode(mode) {
    currentBookMode = mode;
    clearBookPreview();
    if (addBookMessageEl) addBookMessageEl.textContent = '';
    if (isbnSearchFormEl) isbnSearchFormEl.hidden = mode !== 'isbn';
    if (cameraAreaEl) cameraAreaEl.hidden = mode !== 'camera';

    bookModeBarEl?.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    if (mode !== 'camera') {
        clearScanTimers();
        stopCamera();
        return;
    }

    startScanWatchdog();

    scanStatusEl.textContent = 'バーコードの上の段を、白い枠に入れてください';
    startCamera(onIsbnRead).catch((err) => {
        console.error(err);
        clearScanTimers();
        showError(scanStatusEl, 'カメラを起動できません。ISBN入力を使ってください', err);
    });
}

bookModeBarEl?.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    setBookMode(button.dataset.mode);
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        stopCamera();
    } else if (!appSectionEl?.hidden && !views.books.el.hidden && currentBookMode === 'camera') {
        setBookMode('camera');
    }
});

function normalizeNumberToken(raw) {
    if (!raw) return null;
    const half = String(raw).replace(/[０-９]/g, (ch) =>
        String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
    ).trim();

    if (/^\d+$/.test(half)) {
        return Number(half);
    }

    const kanjiMap = {
        零: 0, 〇: 0, 一: 1, 壱: 1, 二: 2, 弐: 2, 三: 3, 参: 3,
        四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9
    };
    if (/^[零〇一壱二弐三参四五六七八九十]+$/.test(half)) {
        if (half === '十') return 10;
        let total = 0;
        let current = 0;
        for (const ch of half) {
            if (ch === '十') {
                total += (current || 1) * 10;
                current = 0;
            } else {
                current = kanjiMap[ch] ?? 0;
            }
        }
        return total + current;
    }
    return null;
}

function extractVolumeFromTitle(title = '') {
    if (!title) return null;

    const patterns = [
        /(?:第\s*)([0-9０-９一二三四五六七八九十]+)\s*巻/u,
        /([0-9０-９一二三四五六七八九十]+)\s*巻(?:\s|$|（|\(|\[|【)/u,
        /[（(]\s*([0-9０-９]{1,3})\s*[)）]/u,
        /(?:vol\.?|volume|#)\s*([0-9]{1,3})/i,
    ];

    for (const re of patterns) {
        const match = title.match(re);
        if (match && match[1]) {
            const num = normalizeNumberToken(match[1]);
            if (num !== null && num > 0 && num < 1000) {
                return num;
            }
        }
    }
    return null;
}

function normalizeForSimilarity(str = '') {
    return String(str)
        .toLowerCase()
        .replace(/[！-～]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
        .replace(/（[^）]*）|\([^)]*\)|\[[^\]]*\]|【[^】]*】/g, ' ')
        .replace(/第?\s*[0-9一二三四五六七八九十]+\s*巻.*$/u, '')
        .replace(/(?:vol\.?|volume|#)\s*[0-9]+.*$/i, '')
        .replace(/[\s ・:：／/\-‐—〜～!！?？、。,.]+/g, '')
        .trim();
}

function calcSimilarityScore(queryNorm, targetNorm) {
    if (!queryNorm || !targetNorm) return 0;
    if (queryNorm === targetNorm) return 1;
    if (targetNorm.includes(queryNorm) || queryNorm.includes(targetNorm)) {
        const minLen = Math.min(queryNorm.length, targetNorm.length);
        const maxLen = Math.max(queryNorm.length, targetNorm.length);
        return 0.75 + 0.25 * (minLen / maxLen);
    }

    const toBigrams = (s) => {
        const set = new Set();
        for (let i = 0; i < s.length - 1; i++) {
            set.add(s.slice(i, i + 2));
        }
        return set;
    };
    const a = toBigrams(queryNorm);
    const b = toBigrams(targetNorm);
    if (a.size === 0 || b.size === 0) return 0;

    let overlap = 0;
    for (const gram of a) {
        if (b.has(gram)) overlap += 1;
    }
    return (2 * overlap) / (a.size + b.size);
}

function findSimilarSeries(title, seriesArray = [], limit = 5, threshold = 0.35) {
    const queryNorm = normalizeForSimilarity(title);
    if (!queryNorm || !Array.isArray(seriesArray)) return [];

    return seriesArray
        .map((series) => {
            const name = series.name ?? series.title ?? '';
            const targetNorm = normalizeForSimilarity(name);
            const score = calcSimilarityScore(queryNorm, targetNorm);
            return { series, name, score };
        })
        .filter((item) => item.name && item.score >= threshold)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
}

function assistBookRegistration(book) {
    const assistBoxEl = document.getElementById('series-assist-box');
    const volBadgeEl = document.getElementById('extracted-volume-badge');
    const candidatesAreaEl = document.getElementById('series-candidates-area');
    const candidateListEl = document.getElementById('series-candidate-list');
    const newAreaEl = document.getElementById('series-new-area');
    const newSeriesInputEl = document.getElementById('new-series-title-input');
    const quickCreateBtnEl = document.getElementById('quick-create-series-btn');

    if (!assistBoxEl || !book) return;

    const rawVol = book.volume;
    const parsedExistingVol =
        rawVol !== null && rawVol !== undefined && rawVol !== '' && !Number.isNaN(Number(rawVol))
            ? Number(rawVol)
            : null;
    const detectedVol = parsedExistingVol ?? extractVolumeFromTitle(book.title);
    book.volume = detectedVol;

    if (volBadgeEl) {
        if (detectedVol) {
            volBadgeEl.textContent = `推測巻数：${detectedVol}巻`;
            volBadgeEl.hidden = false;
        } else {
            volBadgeEl.hidden = true;
        }
    }

    const candidates = findSimilarSeries(book.title, seriesList);
    assistBoxEl.hidden = false;

    if (candidates.length > 0) {
        if (newAreaEl) newAreaEl.hidden = true;
        if (candidatesAreaEl) candidatesAreaEl.hidden = false;
        if (candidateListEl) {
            candidateListEl.replaceChildren();
            candidates.forEach(({ series, name }) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'secondary-btn series-candidate-btn';
                btn.dataset.seriesId = String(series.id);
                btn.textContent = `「${name}」に紐づける`;
                btn.addEventListener('click', () => {
                    setSelectedAssistSeries(series, detectedVol);
                });
                candidateListEl.appendChild(btn);
            });
        }
    } else {
        if (candidatesAreaEl) candidatesAreaEl.hidden = true;
        if (newAreaEl) newAreaEl.hidden = false;
        if (newSeriesInputEl) {
            newSeriesInputEl.value = book.title ?? '';
        }
        if (quickCreateBtnEl) {
            quickCreateBtnEl.onclick = async () => {
                const seriesName = (newSeriesInputEl?.value ?? '').trim();
                if (!seriesName) {
                    showToast('シリーズ名を入力してください', 'warning');
                    return;
                }

                quickCreateBtnEl.disabled = true;
                const prevText = quickCreateBtnEl.textContent;
                quickCreateBtnEl.textContent = 'シリーズ登録中…';

                try {
                    const { data: created, error } = await sb
                        .from('series')
                        .insert({ name: seriesName, memo: '', is_completed: false })
                        .select('id, name, memo, is_completed, created_at')
                        .single();

                    if (error) {
                        console.error(error);
                        const msg = error.code === '23505'
                            ? 'このシリーズはすでに登録されています'
                            : 'シリーズの登録に失敗しました';
                        showToast(`⚠️ ${msg}`, 'warning');
                        return;
                    }

                    await loadSeries();
                    setSelectedAssistSeries(created, detectedVol);
                    if (newAreaEl) newAreaEl.hidden = true;
                    if (candidatesAreaEl) candidatesAreaEl.hidden = false;
                    if (candidateListEl) {
                        candidateListEl.replaceChildren();
                        const linkedBtn = document.createElement('button');
                        linkedBtn.type = 'button';
                        linkedBtn.className = 'secondary-btn series-candidate-btn active';
                        linkedBtn.dataset.seriesId = String(created.id);
                        linkedBtn.textContent = `✓ 「${created.name}」に紐づけ予定`;
                        candidateListEl.appendChild(linkedBtn);
                    }
                    showToast(`✅ シリーズ「${created.name}」を登録し紐づけました`);
                } finally {
                    quickCreateBtnEl.disabled = false;
                    quickCreateBtnEl.textContent = prevText || 'この内容でシリーズを登録する';
                }
            };
        }
    }
}

bookRegisterFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!bookDraft) return;

    const draft = bookDraft;
    const messageEl = document.getElementById('register-book-message');
    const button = e.submitter;
    messageEl.textContent = '';
    button.disabled = true;

    try {
        const volumeValue = draft.volume ?? extractVolumeFromTitle(draft.title) ?? null;
        const seriesIdValue = selectedAssistSeriesId ?? draft.series_id ?? null;

        const { data: book, error: bookError } = await sb.from('books').insert({
            isbn: draft.isbn,
            title: draft.title,
            author: draft.author,
            publisher: draft.publisher,
            release_date: draft.releaseDate,
            cover_url: draft.coverUrl,
            volume: volumeValue,
            series_id: seriesIdValue,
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
            await sb.from('books').delete().eq('id', book.id);
            showError(messageEl, '登録に失敗しました', entryError);
            return;
        }

        clearBookPreview();
        isbnSearchFormEl.reset();
        await Promise.all([loadBooks(), loadEntries()]);
        showToast('✅ 本を登録しました');
    } finally {
        button.disabled = false;
    }
});

// ============================================================================
// 6. 本棚画面（本棚タブ・本タブ・絞り込み・並び替え）
// ============================================================================
const shelfSubTabsEl = document.getElementById('shelf-sub-tabs');
const shelfEntriesPanelEl = document.getElementById('shelf-entries-panel');
const shelfBooksPanelEl = document.getElementById('shelf-books-panel');

const entriesListEl = document.getElementById('entries-list');
const entriesEmptyEl = document.getElementById('entries-empty');
const entryAcquisitionFilterEl = document.getElementById('entry-acquisition-filter');
const entryCategoryFilterEl = document.getElementById('entry-category-filter');
const entryRatingFilterEl = document.getElementById('entry-rating-filter');
const entrySortKeyEl = document.getElementById('entry-sort-key');
const entrySortOrderBtn = document.getElementById('entry-sort-order');

const booksListEl = document.getElementById('books-list');
const booksEmptyEl = document.getElementById('books-empty');
const bookCategoryFilterEl = document.getElementById('book-category-filter');
const bookSeriesFilterEl = document.getElementById('book-series-filter');
const bookSortKeyEl = document.getElementById('book-sort-key');
const bookSortOrderBtn = document.getElementById('book-sort-order');

let currentAcquisitionFilter = 'all';
let currentCategoryFilter = 'all';
let currentRatingFilter = 'all';
let currentEntrySort = loadSortState(ENTRY_SORT_STORAGE_KEY, ['created_at', 'rating', 'title', 'author', 'release_date']);

let currentBookCategoryFilter = 'all';
let currentBookSeriesFilter = 'all';
let currentBookSort = loadSortState(BOOK_SORT_STORAGE_KEY, ['created_at', 'title', 'author', 'release_date']);

updateSortControls(entrySortKeyEl, entrySortOrderBtn, currentEntrySort);
updateSortControls(bookSortKeyEl, bookSortOrderBtn, currentBookSort);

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
            purchase_date,
            purchase_price,
            purchase_store,
            started_at,
            finished_at,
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
    entriesList = data || [];
    renderEntriesList();
    renderSeriesList();
}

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

function matchesCategoryValue(categoryValue, categoryFilter) {
    if (categoryFilter === 'all') return true;
    if (categoryFilter === 'その他') return categoryValue === 'その他' || !categoryValue;
    return categoryValue === categoryFilter;
}

function matchesAcquisition(entry, acquisitionFilter) {
    if (acquisitionFilter === 'all') return true;
    return entry.acquisition === acquisitionFilter;
}

function matchesRating(entry, ratingFilter) {
    if (ratingFilter === 'all') return true;
    const hasRating = entry.rating !== null && entry.rating !== undefined && entry.rating !== '';
    if (ratingFilter === 'unrated') return !hasRating;
    return hasRating && String(Number(entry.rating)) === String(ratingFilter);
}

function matchesBookSeries(book, seriesFilter) {
    if (seriesFilter === 'all') return true;
    const isUnassigned = !book.series_id;
    return seriesFilter === 'unassigned' ? isUnassigned : !isUnassigned;
}

function updateEntryFilterCounts() {
    const baseByCatAndRating = entriesList.filter((entry) =>
        matchesCategoryValue(entry.books?.category, currentCategoryFilter)
        && matchesRating(entry, currentRatingFilter)
    );
    updateFilterCounts(entryAcquisitionFilterEl, 'data-acquisition', baseByCatAndRating, (acq, list) =>
        acq === 'all' ? list.length : list.filter((e) => e.acquisition === acq).length
    );

    const baseByAcqAndRating = entriesList.filter((entry) =>
        matchesAcquisition(entry, currentAcquisitionFilter)
        && matchesRating(entry, currentRatingFilter)
    );
    updateFilterCounts(entryCategoryFilterEl, 'data-category', baseByAcqAndRating, (cat, list) =>
        list.filter((e) => matchesCategoryValue(e.books?.category, cat)).length
    );

    const baseByAcqAndCat = entriesList.filter((entry) =>
        matchesAcquisition(entry, currentAcquisitionFilter)
        && matchesCategoryValue(entry.books?.category, currentCategoryFilter)
    );
    updateFilterCounts(entryRatingFilterEl, 'data-rating', baseByAcqAndCat, (ratingVal, list) =>
        list.filter((e) => matchesRating(e, ratingVal)).length
    );
}

function updateBookFilterCounts() {
    const baseBySeries = booksList.filter((book) => matchesBookSeries(book, currentBookSeriesFilter));
    updateFilterCounts(bookCategoryFilterEl, 'data-category', baseBySeries, (cat, list) =>
        list.filter((b) => matchesCategoryValue(b.category, cat)).length
    );

    const baseByCategory = booksList.filter((book) =>
        matchesCategoryValue(book.category, currentBookCategoryFilter)
    );
    updateFilterCounts(bookSeriesFilterEl, 'data-series-filter', baseByCategory, (val, list) =>
        list.filter((b) => matchesBookSeries(b, val)).length
    );
}

function sortEntries(list) {
    const { key, order } = currentEntrySort;
    const dir = order === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
        if (key === 'created_at') return compareNullableString(a.created_at, b.created_at, dir);
        if (key === 'rating') {
            const aNum = a.rating === null || a.rating === undefined || a.rating === '' ? null : Number(a.rating);
            const bNum = b.rating === null || b.rating === undefined || b.rating === '' ? null : Number(b.rating);
            if (aNum === null && bNum === null) return 0;
            if (aNum === null) return 1;
            if (bNum === null) return -1;
            if (aNum !== bNum) return (aNum - bNum) * dir;
            return compareNullableString(a.books?.title, b.books?.title, 1);
        }
        return compareBookRecords(a.books || {}, b.books || {}, key, order);
    });
}

function sortBooks(list) {
    const { key, order } = currentBookSort;
    const dir = order === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
        if (key === 'created_at') return compareNullableString(a.created_at, b.created_at, dir);
        return compareBookRecords(a, b, key, order);
    });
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

    const statusLine = document.createElement('span');
    statusLine.className = 'entry-meta';
    const acquisitionLabel = entry.acquisition || '未分類';
    const categoryLabel = book.category || 'その他';
    const ratingLabel =
        entry.rating !== null && entry.rating !== undefined && entry.rating !== ''
            ? `★${Number(entry.rating)}`
            : '評価なし';
    statusLine.textContent = `${acquisitionLabel} / ${categoryLabel} / ${ratingLabel}`;
    infoDiv.appendChild(statusLine);

    const subMetaText = [entry.progress, entry.storage_location].filter(Boolean).join(' / ');
    if (subMetaText) {
        const metaSpan = document.createElement('span');
        metaSpan.className = 'entry-meta';
        metaSpan.textContent = subMetaText;
        infoDiv.appendChild(metaSpan);
    }

    button.appendChild(infoDiv);
    const li = document.createElement('li');
    li.appendChild(button);
    return li;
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

function renderEntriesList() {
    if (!entriesListEl || !entriesEmptyEl) return;

    updateEntryFilterCounts();
    const filtered = entriesList.filter((entry) =>
        matchesAcquisition(entry, currentAcquisitionFilter)
        && matchesCategoryValue(entry.books?.category, currentCategoryFilter)
        && matchesRating(entry, currentRatingFilter)
    );
    const sorted = sortEntries(filtered);

    entriesListEl.replaceChildren();
    entriesEmptyEl.hidden = sorted.length > 0;
    sorted.forEach((entry) => entriesListEl.appendChild(createEntryItem(entry)));
}

function renderBooksList() {
    if (!booksListEl || !booksEmptyEl) return;

    updateBookFilterCounts();
    const filtered = booksList.filter((book) =>
        matchesCategoryValue(book.category, currentBookCategoryFilter)
        && matchesBookSeries(book, currentBookSeriesFilter)
    );
    const sorted = sortBooks(filtered);

    booksListEl.replaceChildren();
    booksEmptyEl.hidden = sorted.length > 0;
    sorted.forEach((book) => booksListEl.appendChild(createBookItem(book)));
}

function setShelfSubTab(tabName) {
    if (!shelfEntriesPanelEl || !shelfBooksPanelEl) return;
    shelfEntriesPanelEl.hidden = tabName !== 'entries';
    shelfBooksPanelEl.hidden = tabName !== 'books';

    shelfSubTabsEl?.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.shelfTab === tabName);
    });

    if (tabName === 'entries') loadEntries();
    else if (tabName === 'books') loadBooks();
}

shelfSubTabsEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-shelf-tab]');
    if (!btn) return;
    setShelfSubTab(btn.dataset.shelfTab);
});

entryAcquisitionFilterEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-acquisition]');
    if (!btn) return;
    currentAcquisitionFilter = btn.dataset.acquisition || 'all';
    entryAcquisitionFilterEl.querySelectorAll('button').forEach((b) => {
        b.classList.toggle('active', b.dataset.acquisition === currentAcquisitionFilter);
    });
    renderEntriesList();
});

entryCategoryFilterEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-category]');
    if (!btn) return;
    currentCategoryFilter = btn.dataset.category || 'all';
    entryCategoryFilterEl.querySelectorAll('button').forEach((b) => {
        b.classList.toggle('active', b.dataset.category === currentCategoryFilter);
    });
    renderEntriesList();
});

entryRatingFilterEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-rating]');
    if (!btn) return;
    currentRatingFilter = btn.dataset.rating || 'all';
    entryRatingFilterEl.querySelectorAll('button').forEach((b) => {
        b.classList.toggle('active', b.dataset.rating === currentRatingFilter);
    });
    renderEntriesList();
});

entrySortKeyEl?.addEventListener('change', () => {
    const key = entrySortKeyEl.value;
    currentEntrySort = { key, order: DEFAULT_ORDER_BY_KEY[key] || 'desc' };
    saveSortState(ENTRY_SORT_STORAGE_KEY, currentEntrySort);
    updateSortControls(entrySortKeyEl, entrySortOrderBtn, currentEntrySort);
    renderEntriesList();
});

entrySortOrderBtn?.addEventListener('click', () => {
    currentEntrySort.order = currentEntrySort.order === 'asc' ? 'desc' : 'asc';
    saveSortState(ENTRY_SORT_STORAGE_KEY, currentEntrySort);
    updateSortControls(entrySortKeyEl, entrySortOrderBtn, currentEntrySort);
    renderEntriesList();
});

bookCategoryFilterEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-category]');
    if (!btn) return;
    currentBookCategoryFilter = btn.dataset.category || 'all';
    bookCategoryFilterEl.querySelectorAll('button').forEach((b) => {
        b.classList.toggle('active', b.dataset.category === currentBookCategoryFilter);
    });
    renderBooksList();
});

bookSeriesFilterEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-series-filter]');
    if (!btn) return;
    currentBookSeriesFilter = btn.dataset.seriesFilter || 'all';
    bookSeriesFilterEl.querySelectorAll('button').forEach((b) => {
        b.classList.toggle('active', b.dataset.seriesFilter === currentBookSeriesFilter);
    });
    renderBooksList();
});

bookSortKeyEl?.addEventListener('change', () => {
    const key = bookSortKeyEl.value;
    currentBookSort = { key, order: DEFAULT_ORDER_BY_KEY[key] || 'asc' };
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

// ============================================================================
// 7. 編集モーダル・タグ管理（本編集・本棚編集・タグ登録/編集/削除・タグピッカー）
// ============================================================================
const editBookModalEl = document.getElementById('edit-book-modal');
const editBookFormEl = document.getElementById('edit-book-form');
const editBookMessageEl = document.getElementById('edit-book-message');
const editBookCoverUrlEl = document.getElementById('edit-book-cover-url');
const editBookCoverPreviewEl = document.getElementById('edit-book-cover-preview');
const refetchCoverBtnEl = document.getElementById('refetch-cover-btn');
const refetchCoverStatusEl = document.getElementById('refetch-cover-status');

const editEntryModalEl = document.getElementById('edit-entry-modal');
const editEntryFormEl = document.getElementById('edit-entry-form');
const editEntryMessageEl = document.getElementById('edit-entry-message');

const addTagsModalEl = document.getElementById('add-tags-modal');
const addTagsFormEl = document.getElementById('add-tags-form');
const addTagsMessageEl = document.getElementById('add-tags-message');

const editTagsModalEl = document.getElementById('edit-tags-modal');
const editTagsFormEl = document.getElementById('edit-tags-form');
const editTagsSelectEl = document.getElementById('edit-tags-select');
const editTagsNameEl = document.getElementById('edit-tags-name');
const editTagsMessageEl = document.getElementById('edit-tags-message');
const deleteTagBtnEl = document.getElementById('delete-tag-btn');

const tagPickerState = {
    add:  { selectedIds: new Set(), searchText: '' },
    edit: { selectedIds: new Set(), searchText: '' },
};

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
    editBookCoverPreviewEl.appendChild(createCoverElement(url, title, ''));
}

const addOwnedEntryBtnEl = document.getElementById('add-owned-entry-btn');
const addOwnedEntryStatusEl = document.getElementById('add-owned-entry-status');

function syncAddOwnedEntryButton(bookId) {
    if (!addOwnedEntryBtnEl) return;
    const ownedCount = entriesList.filter(
        (entry) => entry.book_id === bookId && entry.acquisition === '所持'
    ).length;

    addOwnedEntryBtnEl.disabled = false;
    addOwnedEntryBtnEl.textContent = ownedCount > 0
        ? `所持として追加する（現在${ownedCount}冊）`
        : '所持として本棚に追加';

    if (addOwnedEntryStatusEl) {
        addOwnedEntryStatusEl.textContent = ownedCount > 0
            ? `すでに「所持」が${ownedCount}件登録されています。さらに追加できます。`
            : '';
    }
}

function openEditBookModal(bookId) {
    const book = booksList.find((b) => b.id === bookId);
    if (!book || !editBookModalEl) return;

    currentEditingBook = book;
    if (editBookMessageEl) editBookMessageEl.textContent = '';
    if (refetchCoverStatusEl) refetchCoverStatusEl.textContent = '';
    if (addOwnedEntryStatusEl) addOwnedEntryStatusEl.textContent = '';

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

    if (editBookCoverUrlEl) editBookCoverUrlEl.value = book.cover_url ?? '';
    renderEditBookCoverPreview(book.cover_url ?? '', book.title);
    syncAddOwnedEntryButton(book.id);
    openModalSafely(editBookModalEl);
}

addOwnedEntryBtnEl?.addEventListener('click', async () => {
    if (!currentEditingBook) return;
    if (addOwnedEntryStatusEl) addOwnedEntryStatusEl.textContent = '';

    addOwnedEntryBtnEl.disabled = true;
    addOwnedEntryBtnEl.textContent = '追加中…';

    try {
        const { error } = await sb.from('entries').insert({
            book_id: currentEditingBook.id,
            acquisition: '所持',
            purchase_date: todayInJapan(),
        });

        if (error) {
            console.error(error);
            showError(addOwnedEntryStatusEl, '本棚への追加に失敗しました', error);
            showToast('⚠️ エラー：本棚への追加に失敗しました', 'warning');
            syncAddOwnedEntryButton(currentEditingBook.id);
            return;
        }

        await loadEntries();
        syncAddOwnedEntryButton(currentEditingBook.id);
        if (addOwnedEntryStatusEl) addOwnedEntryStatusEl.textContent = '「所持」として本棚に追加しました';
        showToast('✅ 本棚に「所持」として追加しました');
    } finally {
        syncAddOwnedEntryButton(currentEditingBook.id);
    }
});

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
            const ratio = w / h;
            resolve({ url, w, h, ratio, looksLikeBookCover: ratio >= 0.45 && ratio <= 1.15 });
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

    const preferred = inspected.filter((item) => item.looksLikeBookCover);
    return preferred.length > 0 ? preferred[0].url : inspected[0].url;
}

booksListEl?.addEventListener('click', (e) => {
    const button = e.target.closest('.book-item');
    if (button) openEditBookModal(button.dataset.id);
});

editBookCoverUrlEl?.addEventListener('input', () => {
    const url = editBookCoverUrlEl.value.trim();
    const title = document.getElementById('edit-book-title')?.value || currentEditingBook?.title || '';
    renderEditBookCoverPreview(url, title);
});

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
    const release_date = document.getElementById('edit-book-release-date').value || null;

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
            .update({ title, author, publisher, release_date, volume, pages, series_id, category, cover_url })
            .eq('id', currentEditingBook.id);

        if (error) {
            console.error(error);
            showError(editBookMessageEl, '本データの更新に失敗しました', error);
            showToast('⚠️ エラー：本データの更新に失敗しました', 'warning');
            return;
        }

        const rawCoverUrl = editBookCoverUrlEl?.value.trim() || '';
        const cover_url = sanitizeExternalUrl(rawCoverUrl);
        if (rawCoverUrl && !cover_url) { showError(editBookMessageEl, '表紙画像URLは http:// または https:// で始まるURLを入力してください'); return; }

        editBookModalEl?.close();
        await Promise.all([loadBooks(), loadEntries()]);
        showToast('✅ 本データを更新しました');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

const toggleEntryExtraBtnEl = document.getElementById('toggle-entry-extra-btn');
const editEntryExtraFieldsEl = document.getElementById('edit-entry-extra-fields');

function setEntryExtraExpanded(expanded) {
    if (!toggleEntryExtraBtnEl || !editEntryExtraFieldsEl) return;
    editEntryExtraFieldsEl.hidden = !expanded;
    toggleEntryExtraBtnEl.setAttribute('aria-expanded', String(expanded));
    toggleEntryExtraBtnEl.textContent = expanded ? '追加編集項目を閉じる' : '追加編集項目を表示';
}

toggleEntryExtraBtnEl?.addEventListener('click', () => {
    const nextExpanded = editEntryExtraFieldsEl?.hidden ?? true;
    setEntryExtraExpanded(nextExpanded);
});

function openEditEntryModal(entry) {
    if (!entry || !editEntryModalEl) return;

    currentEntryId = entry.id;
    const bookTitleEl = document.getElementById('edit-entry-book-title');
    if (bookTitleEl) bookTitleEl.textContent = entry.books?.title ?? '';

    document.getElementById('edit-entry-id').value = entry.id;

    const currentAcquisition = entry.acquisition || '未分類';
    document.querySelectorAll('input[name="edit-entry-acquisition-choice"]').forEach((radio) => {
        radio.checked = radio.value === currentAcquisition;
    });
    document.getElementById('edit-entry-signed').checked = Boolean(entry.signed);

    const currentProgress = (entry.progress ?? '').trim() || '未分類';
    document.querySelectorAll('input[name="edit-entry-progress-choice"]').forEach((radio) => {
        radio.checked = radio.value === currentProgress;
    });

    const currentRating = entry.rating === null || entry.rating === undefined ? '' : String(entry.rating);
    document.querySelectorAll('input[name="edit-entry-rating-choice"]').forEach((radio) => {
        radio.checked = radio.value === currentRating;
    });

    document.getElementById('edit-entry-location').value = entry.storage_location ?? '';
    document.getElementById('edit-entry-memo').value = entry.memo ?? '';

    const purchaseDateEl = document.getElementById('edit-entry-purchase-date');
    const purchasePriceEl = document.getElementById('edit-entry-purchase-price');
    const purchaseStoreEl = document.getElementById('edit-entry-purchase-store');
    const startedAtEl = document.getElementById('edit-entry-started-at');
    const finishedAtEl = document.getElementById('edit-entry-finished-at');

    if (purchaseDateEl) purchaseDateEl.value = entry.purchase_date ?? '';
    if (purchasePriceEl) purchasePriceEl.value = entry.purchase_price ?? '';
    if (purchaseStoreEl) purchaseStoreEl.value = entry.purchase_store ?? '';
    if (startedAtEl) startedAtEl.value = entry.started_at ?? '';
    if (finishedAtEl) finishedAtEl.value = entry.finished_at ?? '';

    setEntryExtraExpanded(false);

    if (editEntryMessageEl) editEntryMessageEl.textContent = '';
    openModalSafely(editEntryModalEl);
}

entriesListEl?.addEventListener('click', (e) => {
    const button = e.target.closest('.entry-item');
    if (!button) return;
    const entry = entriesList.find((item) => item.id === button.dataset.id);
    if (entry) openEditEntryModal(entry);
});

document.getElementById('detail-series-entries')?.addEventListener('click', (e) => {
    const button = e.target.closest('.entry-item');
    if (!button) return;
    const entry = entriesList.find((item) => item.id === button.dataset.id);
    if (entry) openEditEntryModal(entry);
});

editEntryFormEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (editEntryMessageEl) editEntryMessageEl.textContent = '';

    const id = document.getElementById('edit-entry-id').value;
    const acquisition =
        document.querySelector('input[name="edit-entry-acquisition-choice"]:checked')?.value || '未分類';
    const signed = document.getElementById('edit-entry-signed').checked;
    const progress =
        document.querySelector('input[name="edit-entry-progress-choice"]:checked')?.value || '';

    if (!progress) {
        showError(editEntryMessageEl, '読書状況を選択してください');
        return;
    }

    const ratingRaw =
        document.querySelector('input[name="edit-entry-rating-choice"]:checked')?.value ?? '';
    const rating = ratingRaw === '' ? null : Number(ratingRaw);

    const storage_location = document.getElementById('edit-entry-location').value.trim() || null;
    const memo = document.getElementById('edit-entry-memo').value.trim() || null;

    const purchase_date = document.getElementById('edit-entry-purchase-date')?.value || null;
    const purchasePriceRaw = document.getElementById('edit-entry-purchase-price')?.value.trim() ?? '';
    const purchase_price = purchasePriceRaw === '' ? null : Number(purchasePriceRaw);
    if (purchase_price !== null && (!Number.isInteger(purchase_price) || purchase_price < 0)) {
        showError(editEntryMessageEl, '購入価格は0以上の整数で入力してください');
        return;
    }

    const purchase_store = document.getElementById('edit-entry-purchase-store')?.value.trim() || null;
    const started_at = document.getElementById('edit-entry-started-at')?.value || null;
    let finished_at = document.getElementById('edit-entry-finished-at')?.value || null;
    if (progress === '読了' && !finished_at) {
        finished_at = todayInJapan();
    }

    const updatePayload = {
        acquisition,
        signed,
        progress,
        rating,
        storage_location,
        memo,
        purchase_date,
        purchase_price,
        purchase_store,
        started_at,
        finished_at,
    };

    const { error } = await sb.from('entries').update(updatePayload).eq('id', id);

    if (error) {
        console.error(error);
        showError(editEntryMessageEl, '本棚情報の更新に失敗しました', error);
        showToast('⚠️ エラー：本棚情報の更新に失敗しました', 'warning');
    } else {
        editEntryModalEl?.close();
        await loadEntries();
        showToast('✅ 正常：本棚情報を更新しました');
    }
});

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
            if (state.selectedIds.has(tag.id)) state.selectedIds.delete(tag.id);
            else state.selectedIds.add(tag.id);
            renderTagPicker(mode);
        });
        candidatesWrap.appendChild(btn);
    });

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

    const { data, error } = await sb.from('tags').insert({ name }).select('id, name').single();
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
        await loadTagsAndSeriesTags();
        addTagsModalEl?.close();
        showToast('✅ 正常：タグの登録に成功しました');
    }
});

editTagsSelectEl?.addEventListener('change', () => {
    const selectedTag = tagsList.find((t) => String(t.id) === String(editTagsSelectEl.value));
    if (editTagsNameEl) editTagsNameEl.value = selectedTag?.name ?? '';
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
        const { error } = await sb.from('tags').update({ name }).eq('id', tagId);
        if (error) {
            console.error(error);
            const msg = error.code === '23505' ? 'このタグ名はすでに登録されています' : 'タグの更新に失敗しました';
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

    const ok = window.confirm(`タグ「${selectedTag.name}」を削除しますか？\n（シリーズとの紐づけも外れます）`);
    if (!ok) return;

    if (editTagsMessageEl) editTagsMessageEl.textContent = '';
    deleteTagBtnEl.disabled = true;

    try {
        const { error: linkError } = await sb.from('series_tags').delete().eq('tag_id', tagId);
        if (linkError) {
            console.error(linkError);
            showError(editTagsMessageEl, 'タグの紐づけ解除に失敗しました', linkError);
            showToast('⚠️ エラー：タグの削除に失敗しました', 'warning');
            return;
        }

        const { error: deleteError } = await sb.from('tags').delete().eq('id', tagId);
        if (deleteError) {
            console.error(deleteError);
            showError(editTagsMessageEl, 'タグの削除に失敗しました', deleteError);
            showToast('⚠️ エラー：タグの削除に失敗しました', 'warning');
            return;
        }

        selectedSeriesTagFilters.delete(String(tagId));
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

const THEME_STORAGE_KEY = 'bookshelf_theme_mode_v1';
const themeToggleBtnEl = document.getElementById('theme-toggle-btn');

function getPreferredTheme() {
    try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        if (saved === 'dark' || saved === 'light') {
            return saved;
        }
    } catch {
        // 保存制限時は無視
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
    }
    return 'light';
}

function updateThemeButtonLabel(theme) {
    if (!themeToggleBtnEl) return;
    const isDark = theme === 'dark';
    themeToggleBtnEl.textContent = isDark ? '☀️ ダークモード：ON' : '🌙 ダークモード：OFF';
    themeToggleBtnEl.setAttribute('aria-pressed', String(isDark));
}

function applyTheme(theme, { notify = false } = {}) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', normalized);
    try {
        localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
        // 保存制限時は無視
    }
    updateThemeButtonLabel(normalized);

    if (notify && typeof showToast === 'function') {
        showToast(normalized === 'dark' ? '🌙 ダークモードに切り替えました' : '☀️ ライトモードに切り替えました');
    }
}

applyTheme(getPreferredTheme());

themeToggleBtnEl?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next, { notify: true });
});

