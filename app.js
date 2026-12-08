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
// ログインフォーム
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝

// htmlのlogin-formを取得する
const form = document.getElementById('login-form');
// htmlのmessageを取得する
const message = document.getElementById('message');

form.addEventListener('submit', async (e) => {
    e.preventDefault(); //ページの再読み込みを止める
    // フォームから入力されたメールアドレスとパスワードを取得する
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    // ログインを試みる awaitは非同期処理の完了を待つためのキーワードです。
    const { data, error } = await sb.auth.signInWithPassword({ email, password});
    // 結果表示
    if (error) {
        message.textContent = 'ログインに失敗しました'
    }
    else {
        message.textContent = 'ログインに成功しました'
    }
});