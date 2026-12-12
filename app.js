// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// supabase接続
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// constは再代入できない変数を定義するためのキーワードです。
const SUPABASE_URL='https://ojscuymcpevxksbyknpr.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_h6q3zbNKQAzKSBn5_Uj-Wg_QvYso6ZU';
// supabaseはすでに読み込んだ部品が使う名前のため、別名使用
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
// ブラウザf12コンソールから確認
console.log('接続の準備ができました',sb);
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝




// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// 共通関数
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～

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
// 状態変化トリガーの関数
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ログイン状態に応じた画面表示切替
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのlogin-sectionとapp-sectionを取得する
const loginSection = document.getElementById('login-section');
const appSection = document.getElementById('app-section');
// ログインの状態が変わるときに呼ばれる関数
sb.auth.onAuthStateChange((event, session) => {
    console.log(event);//何が起きているか観察する用
    // ログイン時はアプリ画面を表示、ログアウト時はログイン画面を表示
    if (session) {
        setTimeout(loadSeries, 0);//シリーズデータ取得・描写※１呼吸置いてから実行
        // アプリ画面表示
        loginSection.hidden = true;
        appSection.hidden = false;

    }else {
        // ログアウト時データ削除
        seriesList = [];//シリーズデータ
        renderSeriesList();//シリーズデータ描写（描写済み画面の破棄）
        // ログイン画面表示
        loginSection.hidden = false;
        appSection.hidden = true;
    }
    });
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～




// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// データ取得ー１件データ作成ー画面への描写関数
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズデータ取得
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// 配列準備、html要素取得
let seriesList = [];
const seriesListEl =document.getElementById('series-list');
const seriesEmptyEl =document.getElementById('series-empty');
// データ取得関数
async function loadSeries() {
    const { data, error } = await sb.from('series').select('id,name,memo').order('name');
    if (error) {
        console.error(error);
        showToast('⚠️ エラー：シリーズの取得に失敗しました','warning');
        return;
    }else{
        seriesList = data;
        renderSeriesList(); //読み込んだデータを画面へ描写する関数を呼び出し
    };
};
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
    // 作成した１件データとしてliを返す
    return li;
};
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズデータ描写-ログイン成功しているとき実行→onAuthStateChange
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




// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
// ボタンクリック時の処理
// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ダイアログ開くボタン共通処理
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
document.querySelectorAll('.open-modal-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const targetid =btn.dataset.modalTarget;
        const modal = document.getElementById(targetid)
        if (modal) {
            modal.showModal();
        }
    });
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝


// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ダイアログキャンセルボタン共通処理
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
document.querySelectorAll('.close-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const dialog = e.target.closest('dialog');
        const form = e.target.closest('form');
        if (form) {
            form.reset();
        }
        if (dialog) {
            dialog.close();
        }
    });
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ一覧各ボタン共通処理
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
seriesListEl.addEventListener('click', (e) => {
    //e.target=クリック部品、.closest()=押された部品から親に向かって検索。()のクラスを持つ最初の部品(=button)を返す
    const button = e.target.closest('.series-item');//検索するのはクラスなので注意
    if (!button) return; //余白などを押したときは何もしない
    //各ボタンに持たせたidからシリーズデータを検索
    const id =button.dataset.id;
    const series =seriesList.find((s) => s.id === id);//配列から条件に合う最初の１件を探す
    if (!series) return;//シリーズ１件データが取得できなければ終了
    // 編集欄に値を入れる
    document.getElementById('edit-series-id').value =series.id;
    document.getElementById('edit-series-name').value =series.name;
    document.getElementById('edit-series-memo').value =series.memo ?? '';
    //エラー表示削除
    document.getElementById('edit-series-message').textContent ='';
    // 編集モーダルを開く
    document.getElementById('edit-series-modal').showModal();
});


// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ログインボタン処理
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
        loginMessage.textContent = 'ログインに成功しました';
        loginForm.reset(); //フォームの入力内容をリセットする
        showToast('✅ 正常：ログインに成功しました');
    }
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝


// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ログアウトボタン処理
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのlogout-buttonを取得する
const logoutButton = document.getElementById('logout-button');
// ログアウトボタンクリックでログアウト実施
logoutButton.addEventListener('click', async () => {
    await sb.auth.signOut();
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝


// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// シリーズ登録ボタン処理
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
        addSeriesMessage.textContent = 'シリーズの登録に成功しました';
        showToast('✅ 正常：シリーズの登録に成功しました');
        addSeriesForm.reset(); //フォームの入力内容をリセットする
        addSeriesMessage.textContent=''
        addSeriesForm.querySelector('.close-btn').click();
    }
    });
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝


// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// タグ登録ボタン処理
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
        addTagsMessage.textContent = 'タグの登録に成功しました';
        showToast('✅ 正常：タグの登録に成功しました');
        addTagsForm.reset(); //フォームの入力内容をリセットする
        addTagsMessage.textContent =null
        addTagsForm.querySelector('.close-btn').click();
    }
    });
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝





// ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～