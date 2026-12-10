// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// supabase接続
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// constは再代入できない変数を定義するためのキーワードです。
const SUPABASE_URL='https://ojscuymcpevxksbyknpr.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_h6q3zbNKQAzKSBn5_Uj-Wg_QvYso6ZU';
// supabaseはすでに読み込んだ部品が使う名前のため、別名使用
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
// ブラウザf12コンソールから確認
console.log('接続の準備ができました',sb);
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// エラーを画面に出す共通関数
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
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
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝


// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// トースト通知を表示する関数(表示位置などはcssで対応)
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
function showToast(message, type = 'success', callback = null) {
  // ✅【追加】既存のトースト通知があれば削除
const existingToasts = document.querySelectorAll('.toast');
existingToasts.forEach(t => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
});
const toast = document.createElement('div');
toast.className = `toast toast-${type}`;
toast.textContent = message;
document.body.appendChild(toast);
  // show クラスを追加（CSSで opacity: 1 になる）
setTimeout(() => {
    toast.classList.add('show');
}, 10);
  // クリックで閉じる
toast.addEventListener('click', () => {
    toast.classList.remove('show');
    setTimeout(() => {
    toast.remove();
    if (callback) callback();
    }, 300);
    });
  // 3秒後に自動削除
    setTimeout(() => {
        if (toast.parentNode) {
            toast.classList.remove('show');
            setTimeout(() => {
                if (toast.parentNode) toast.remove();
            }, 300);
        }
    }, 3000);
}
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝





// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ログインフォーム→submit
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのlogin-form、messageを取得する
const form = document.getElementById('login-form');
const message = document.getElementById('message');

//submitイベント→ログインボタンが押されたときに発動
form.addEventListener('submit', async (e) => {
    e.preventDefault(); //ページの再読み込みを止める
    // フォームから入力されたメールアドレスとパスワードを取得する
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    // ログインを試みる awaitは非同期処理の完了を待つためのキーワードです。
    const { data, error } = await sb.auth.signInWithPassword({ email, password});
    // 結果表示　errorがあればログイン失敗、なければ成功
    if (error) {
        console.error(error);
        message.textContent = 'ログインに失敗しました';
        // password.value = ''; //パスワード欄を空にする
        showToast('⚠️ エラー：ログインに失敗しました', 'warning');
    }
    else {
        message.textContent = 'ログインに成功しました';
        form.reset(); //フォームの入力内容をリセットする
        showToast('✅ 正常：ログインに成功しました');
    }
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝


// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ログイン状態に応じた画面表示
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのlogin-sectionとapp-sectionを取得する
const loginSection = document.getElementById('login-section');
const appSection = document.getElementById('app-section');

// ログインの状態が変わるときに呼ばれる関数
sb.auth.onAuthStateChange((event, session) => {
    console.log(event);//何が起きているか観察する用
    // ログインしているときはログインフォームを非表示、アプリ画面を表示
    if (session) {
        loginSection.hidden = true;
        appSection.hidden = false;
    }
    else {
        loginSection.hidden = false;
        appSection.hidden = true;
    }
    });
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝


// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ログイン後画面：ログアウトボタンのクリックイベント→サインアウト
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのlogout-buttonを取得する
const logoutButton = document.getElementById('logout-button');

// サインアウト実施
logoutButton.addEventListener('click', async () => {
    await sb.auth.signOut();
});
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝



// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ダイアログ開くボタン共通処理
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
document.querySelectorAll('.open-modal-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const targetid =btn.dataset.modalTarget;
        const modal = document.getElementById(targetid)
        if (modal) {
            modal.showModal();
        }
    });
});


// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ダイアログキャンセルボタン共通処理
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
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




// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ログイン後画面：シリーズフォーム→submit
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのseries-form、series-messageを取得する
const seriesForm = document.getElementById('add-series-form');
const seriesMessage = document.getElementById('add-series-message');
// submitイベント→シリーズ追加ボタンが押されたときに発動
seriesForm.addEventListener('submit', async (e) => {
    e.preventDefault(); //ページの再読み込みを止める
    // フォームから入力されたシリーズ名を取得する。trim()は前後の空白を削除するメソッドです。
    const name = document.getElementById('add-series-name').value.trim();
    const memo =document.getElementById('add-series-memo').value.trim();
    // name列に、変数nameの値を挿入する。insert()はデータベースにデータを追加するメソッドです。
    const { error } = await sb.from('series').insert({ name: name, memo});
    // 結果表示　errorがあれば追加失敗、なければ成功
    if (error) {
        if (error.code === '23505') { // 23505は一意制約違反のエラーコードです。
            showError(seriesMessage, 'このシリーズはすでに登録されています', error);
                showToast('⚠️ エラー：このシリーズはすでに登録されています', 'warning');
        }
        else { 
            console.error(error);
            showError(seriesMessage, 'シリーズの登録に失敗しました', error);
                    showToast('⚠️ エラー：シリーズの登録に失敗しました', 'warning');
        }
    }
    else {
        seriesMessage.textContent = 'シリーズの登録に成功しました';
                showToast('✅ 正常：シリーズの登録に成功しました');
        seriesForm.reset(); //フォームの入力内容をリセットする
        seriesMessage.textContent=''
        seriesForm.querySelector('.close-btn').click();
    }
    });
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝



// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// ログイン後画面：タグ追加フォーム→submit
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// htmlのtags-form、tagss-messageを取得する
const tagsForm = document.getElementById('add-tags-form');
const tagsMessage = document.getElementById('add-tags-message');

// submitイベント→タグ追加ボタンが押されたときに発動
tagsForm.addEventListener('submit', async (e) => {
    e.preventDefault(); //ページの再読み込みを止める
    // フォームから入力されたタグ名を取得する。trim()は前後の空白を削除するメソッドです。
    const name = document.getElementById('add-tags-name').value.trim();
    // name列に、変数nameの値を挿入する。insert()はデータベースにデータを追加するメソッドです。
    const { error } = await sb.from('tags').insert({ name: name});
    // 結果表示　errorがあれば追加失敗、なければ成功
    if (error) {
        if (error.code === '23505') { // 23505は一意制約違反のエラーコードです。
            showError(tagsMessage, 'このタグはすでに登録されています', error);
                showToast('⚠️ エラー：このタグはすでに登録されています', 'warning');
        }
        else { 
            console.error(error);
            showError(tagsMessage, 'タグの登録に失敗しました', error);
                    showToast('⚠️ エラー：タグの登録に失敗しました', 'warning');
        }
    }
    else {
        tagsMessage.textContent = 'タグの登録に成功しました';
        showToast('✅ 正常：タグの登録に成功しました');
        tagsForm.reset(); //フォームの入力内容をリセットする
        tagsMessage.textContent =''
        tagsForm.querySelector('.close-btn').click();
    }
    });
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝


