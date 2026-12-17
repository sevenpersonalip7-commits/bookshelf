// ============================================================================
// カメラでISBNを読み取る（ZXingによるEAN-13読み取りモジュール）
// app.js から利用する公開APIは startCamera(onRead) と stopCamera() の2つ
// ============================================================================
const cameraVideo = document.getElementById('scan-video');
const cameraCanvas = document.createElement('canvas'); // 解析用（画面には表示しない）

let cameraStream = null;
let cameraTimer = null;
let cameraSession = 0; // 起動通し番号。非同期起動中に停止されたか判定する

// カメラと解析タイマーを停止する（複数回呼び出し可能）
function stopCamera() {
    cameraSession++;
    clearInterval(cameraTimer);
    cameraTimer = null;

    if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
        cameraStream = null;
    }

    if (cameraVideo) {
        cameraVideo.srcObject = null;
    }
}

// カメラを起動し、有効なISBNを検出したら onRead(isbn) を1回呼び出す
async function startCamera(onRead) {
    stopCamera();
    const session = cameraSession;

    if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('このブラウザではカメラが使えません');
    }
    if (!window.ZXing) {
        throw new Error('読み取りの部品（ZXing）が読み込めていません');
    }
    if (!cameraVideo) {
        throw new Error('カメラ映像の表示要素が見つかりません');
    }

    // 背面カメラの高解像度を優先し、非対応端末では標準指定へフォールバックする
    let stream;
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
    } catch {
        stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: 'environment' },
        });
    }

    // 起動待機中に画面遷移や停止が行われた場合は即座にストリームを解放する
    if (session !== cameraSession) {
        stream.getTracks().forEach((track) => track.stop());
        return;
    }

    cameraStream = stream;
    cameraVideo.srcObject = stream;
    cameraVideo.play().catch(() => {});

    // 対応端末では連続オートフォーカスを要求する
    stream.getVideoTracks()[0]
        ?.applyConstraints({ advanced: [{ focusMode: 'continuous' }] })
        .catch(() => {});

    const reader = new ZXing.MultiFormatReader();
    reader.setHints(new Map([
        [ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.EAN_13]],
        [ZXing.DecodeHintType.TRY_HARDER, true],
    ]));

    let attempts = 0;
    cameraTimer = setInterval(() => {
        if (session !== cameraSession) {
            clearInterval(cameraTimer);
            return;
        }
        if (!cameraVideo || cameraVideo.readyState < 2 || !cameraVideo.videoWidth) {
            return;
        }

        attempts++;
        try {
            const result = decodeFrame(reader, attempts % 3);
            const rawText = result?.getText?.() || '';
            const { isbn } = typeof validateIsbn === 'function'
                ? validateIsbn(rawText)
                : { isbn: null };

            if (isbn) {
                stopCamera();
                onRead?.(isbn);
            }
        } catch (err) {
            const expected =
                err instanceof ZXing.NotFoundException ||
                err instanceof ZXing.ChecksumException ||
                err instanceof ZXing.FormatException;
            if (!expected) {
                console.error(err);
            }
        }
    }, 200);
}

// 映像1フレームを切り出し・拡大してデコードする
// mode 0: 全体 / 1: 中央枠切り出し / 2: 中央枠を2倍拡大
function decodeFrame(reader, mode) {
    const vw = cameraVideo.videoWidth;
    const vh = cameraVideo.videoHeight;

    let sx = 0;
    let sy = 0;
    let sw = vw;
    let sh = vh;

    if (mode !== 0) {
        sx = Math.floor(vw * 0.15);
        sw = Math.floor(vw * 0.7);
        sy = Math.floor(vh * 0.3);
        sh = Math.floor(vh * 0.4);
    }

    const scale = mode === 2 ? 2 : 1;
    cameraCanvas.width = Math.round(sw * scale);
    cameraCanvas.height = Math.round(sh * scale);

    const ctx = cameraCanvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(cameraVideo, sx, sy, sw, sh, 0, 0, cameraCanvas.width, cameraCanvas.height);

    const source = new ZXing.HTMLCanvasElementLuminanceSource(cameraCanvas);
    return reader.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(source)));
}