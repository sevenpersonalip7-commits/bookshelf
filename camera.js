// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
// カメラでISBNを読み取る（モカの試作から、ZXingの読み取り部分を取り出したもの）
// app.js から使うのは、startCamera(onRead) と stopCamera() の2つだけ
// ＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝
const cameraVideo = document.getElementById('scan-video');
const cameraCanvas = document.createElement('canvas');  // 解析用（画面には出さない）
let cameraStream = null;
let cameraTimer = null;
let cameraSession = 0;   // 起動の通し番号。起動中に止められたことを見分ける

// カメラを止める（何回呼んでもよい）
function stopCamera() {
    cameraSession++;
    clearInterval(cameraTimer);
    if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
        cameraStream = null;
    }
    cameraVideo.srcObject = null;
}

// カメラを起動し、ISBNが読めたら onRead(isbn) を1回だけ呼ぶ
async function startCamera(onRead) {
    stopCamera();
    const session = cameraSession;

    if (!navigator.mediaDevices?.getUserMedia) throw new Error('このブラウザではカメラが使えません');
    if (!window.ZXing) throw new Error('読み取りの部品（ZXing）が読み込めていません');

    // 高解像度を希望して起動し、だめなら指定を減らして取り直す
    let stream;
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
        });
    } catch {
        stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: 'environment' }
        });
    }

    // 待っている間に画面を移った場合は、すぐ止める
    if (session !== cameraSession) {
        stream.getTracks().forEach((track) => track.stop());
        return;
    }

    cameraStream = stream;
    cameraVideo.srcObject = stream;
    cameraVideo.play().catch(() => {});
    // 使える端末では、ピントを合わせ続ける
    stream.getVideoTracks()[0]
        .applyConstraints({ advanced: [{ focusMode: 'continuous' }] })
        .catch(() => {});

    const reader = new ZXing.MultiFormatReader();
    reader.setHints(new Map([
        [ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.EAN_13]],
        [ZXing.DecodeHintType.TRY_HARDER, true]
    ]));

    let attempts = 0;
    cameraTimer = setInterval(() => {
        if (cameraVideo.readyState < 2 || !cameraVideo.videoWidth) return;  // 映像が来る前
        attempts++;
        try {
            const result = decodeFrame(reader, attempts % 3);
            // 192始まりの下段などは、validateIsbn ではじかれる
            const { isbn } = validateIsbn(result.getText());
            if (isbn) {
                stopCamera();
                onRead(isbn);
            }
        } catch (err) {
            // 「まだ写っていない」も例外になるので、そのまま次の回へ
            const expected = err instanceof ZXing.NotFoundException
                || err instanceof ZXing.ChecksumException
                || err instanceof ZXing.FormatException;
            if (!expected) console.error(err);
        }
    }, 200);
}

// 映像の1コマを解析する。mode 0＝全体、1＝中央を切り出し、2＝中央を2倍に拡大
function decodeFrame(reader, mode) {
    const vw = cameraVideo.videoWidth;
    const vh = cameraVideo.videoHeight;
    let sx = 0, sy = 0, sw = vw, sh = vh;
    if (mode !== 0) {
        sx = Math.floor(vw * 0.15); sw = Math.floor(vw * 0.7);
        sy = Math.floor(vh * 0.3);  sh = Math.floor(vh * 0.4);
    }
    const scale = mode === 2 ? 2 : 1;
    cameraCanvas.width = Math.round(sw * scale);
    cameraCanvas.height = Math.round(sh * scale);
    cameraCanvas.getContext('2d', { willReadFrequently: true })
        .drawImage(cameraVideo, sx, sy, sw, sh, 0, 0, cameraCanvas.width, cameraCanvas.height);

    const source = new ZXing.HTMLCanvasElementLuminanceSource(cameraCanvas);
    return reader.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(source)));
}
