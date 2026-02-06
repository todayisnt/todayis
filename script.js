// 画面上の入力欄やボタンを取得します（HTMLで付けたIDと同じ名前です）。
const apiBaseInput = document.getElementById('apiBase');
const apiPathInput = document.getElementById('apiPath');
const refAudioInput = document.getElementById('refAudio');
const promptTextInput = document.getElementById('promptText');
const promptLangSelect = document.getElementById('promptLang');
const textArea = document.getElementById('text');
const textLangSelect = document.getElementById('textLang');
const speedInput = document.getElementById('speed');
const temperatureInput = document.getElementById('temperature');
const speedValue = document.getElementById('speedValue');
const temperatureValue = document.getElementById('temperatureValue');
const synthesizeButton = document.getElementById('synthesize');
const resetButton = document.getElementById('reset');
const player = document.getElementById('player');
const statusText = document.getElementById('status');

// 保存する設定の名前（ブラウザのローカルストレージに保存されます）。
const settingsKey = 'gpt-sovits-settings';

// スライダー値の見える化（例: 1.0x など）を更新します。
const updateRangeLabels = () => {
  speedValue.textContent = `${speedInput.value}x`;
  temperatureValue.textContent = temperatureInput.value;
};

// 画面下のステータスメッセージを更新します。
const setStatus = (message, isError = false) => {
  statusText.textContent = message;
  statusText.classList.toggle('error', isError);
};

// 保存されている設定があれば画面に反映します。
const applyStoredSettings = () => {
  const stored = localStorage.getItem(settingsKey);
  if (!stored) return;
  try {
    const parsed = JSON.parse(stored);
    apiBaseInput.value = parsed.apiBase || apiBaseInput.value;
    apiPathInput.value = parsed.apiPath || apiPathInput.value;
    promptLangSelect.value = parsed.promptLang || promptLangSelect.value;
    textLangSelect.value = parsed.textLang || textLangSelect.value;
    speedInput.value = parsed.speed || speedInput.value;
    temperatureInput.value = parsed.temperature || temperatureInput.value;
  } catch (error) {
    console.warn('settings parse failed', error);
  }
};

// 現在の入力値をローカルストレージに保存します。
const storeSettings = () => {
  localStorage.setItem(
    settingsKey,
    JSON.stringify({
      apiBase: apiBaseInput.value,
      apiPath: apiPathInput.value,
      promptLang: promptLangSelect.value,
      textLang: textLangSelect.value,
      speed: speedInput.value,
      temperature: temperatureInput.value,
    })
  );
};

// APIのURLを組み立てます（末尾スラッシュの重複を防止）。
const buildApiUrl = () => {
  const base = apiBaseInput.value.trim().replace(/\/$/, '') || 'http://127.0.0.1:9880';
  const path = apiPathInput.value.trim() || '/api/tts';
  return `${base}${path.startsWith('/') ? '' : '/'}${path}`;
};

// 合成ボタンを押した時の処理です。
const synthesize = async () => {
  // 文章が空の場合は入力欄へフォーカスします。
  if (!textArea.value.trim()) {
    textArea.focus();
    return;
  }
  // 参照音声が未選択ならエラーを表示します。
  if (!refAudioInput.files.length) {
    setStatus('参照音声ファイルを選択してください。', true);
    return;
  }

  // 合成中の表示とボタンの無効化。
  setStatus('合成中…');
  synthesizeButton.disabled = true;

  try {
    // GPT-SoVITSのAPIに送るフォームデータを作成します。
    const formData = new FormData();
    formData.append('ref_audio', refAudioInput.files[0]);
    formData.append('prompt_text', promptTextInput.value);
    formData.append('prompt_lang', promptLangSelect.value);
    formData.append('text', textArea.value);
    formData.append('text_lang', textLangSelect.value);
    formData.append('speed', speedInput.value);
    formData.append('temperature', temperatureInput.value);

    // APIへPOSTで送信します。
    const response = await fetch(buildApiUrl(), {
      method: 'POST',
      body: formData,
    });

    // HTTPエラー時は本文をテキストとして拾います。
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || 'API request failed');
    }

    // 返り値がJSONの場合はエラーとみなします（API側がエラーJSONを返すケース）。
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const payload = await response.json();
      throw new Error(payload?.message || 'API error');
    }

    // 音声バイナリを受け取り、音声プレイヤーで再生します。
    const audioBlob = await response.blob();
    player.src = URL.createObjectURL(audioBlob);
    await player.play();
    setStatus('合成完了');
  } catch (error) {
    // エラー内容を表示します。
    console.error(error);
    setStatus(`エラー: ${error.message}`, true);
  } finally {
    // ボタンを元に戻します。
    synthesizeButton.disabled = false;
  }
};

// 入力欄をクリアする処理です。
const resetForm = () => {
  promptTextInput.value = '';
  textArea.value = '';
  refAudioInput.value = '';
  player.removeAttribute('src');
  setStatus('クリアしました');
};

// 初期表示用のデフォルト値です（必要に応じて変更してください）。
apiBaseInput.value = 'http://127.0.0.1:9880';
apiPathInput.value = '/api/tts';
applyStoredSettings();
updateRangeLabels();

// 設定入力の変更時に保存します。
[apiBaseInput, apiPathInput, promptLangSelect, textLangSelect, speedInput, temperatureInput].forEach(
  (input) => {
    input.addEventListener('change', storeSettings);
  }
);

// スライダーを動かした時に表示値を更新します。
speedInput.addEventListener('input', updateRangeLabels);
temperatureInput.addEventListener('input', updateRangeLabels);

// ボタン操作。
synthesizeButton.addEventListener('click', synthesize);
resetButton.addEventListener('click', resetForm);
