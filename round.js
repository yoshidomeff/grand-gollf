// ラウンド進行画面

let currentRound = null;
let selectedPlayers = [];
let currentPlayerIndex = 0;
let currentHoleIndex = 0;
let recognition = null;
let isEditMode = false;

document.addEventListener('DOMContentLoaded', () => {
    loadPlayerSelection();
    setupEventListeners();
    initVoiceRecognition();
});

function setupEventListeners() {
    document.getElementById('startRoundBtn').addEventListener('click', startRound);
    document.getElementById('voiceBtn').addEventListener('click', toggleVoiceRecognition);
    document.getElementById('manualSubmitBtn').addEventListener('click', submitManualStroke);
    document.getElementById('prevHoleBtn').addEventListener('click', goToPreviousHole);
    document.getElementById('editScoreBtn').addEventListener('click', enterEditMode);
    document.getElementById('exitEditModeBtn').addEventListener('click', exitEditMode);
    document.getElementById('pauseRoundBtn').addEventListener('click', pauseRound);
    document.getElementById('endRoundBtn').addEventListener('click', endRound);
    document.getElementById('exportRoundCsvBtn').addEventListener('click', exportCurrentRoundCSV);
    document.getElementById('editCompletedRoundBtn').addEventListener('click', editCompletedRound);
    document.getElementById('backToHomeBtn').addEventListener('click', () => location.href = 'index.html');
    document.getElementById('viewRankingBtn').addEventListener('click', () => location.href = 'ranking.html');
    document.getElementById('newRoundBtn').addEventListener('click', () => location.reload());

    // 打数ボタン
    document.querySelectorAll('.stroke-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const strokes = parseInt(btn.dataset.strokes);
            submitStroke(strokes);
        });
    });
}

// プレイヤー選択リストを読み込み
function loadPlayerSelection() {
    const players = PlayerManager.getAll();
    const container = document.getElementById('playerSelectionList');

    if (players.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p>プレイヤーが登録されていません</p>
                <a href="players.html" class="btn btn-primary">プレイヤーを登録する</a>
            </div>
        `;
        return;
    }

    container.innerHTML = players.map(player => {
        const age = calculateAge(player.birthDate);
        return `
            <div class="player-select-card" data-player-id="${player.id}">
                <input type="checkbox" id="check_${player.id}" class="player-checkbox">
                <label for="check_${player.id}" class="player-select-label">
                    <div class="player-select-info">
                        <h3>${player.lastName} ${player.firstName}</h3>
                        <p>${player.gender} / ${age}歳</p>
                    </div>
                    <div class="checkmark">✓</div>
                </label>
            </div>
        `;
    }).join('');

    // チェックボックスの変更イベント
    document.querySelectorAll('.player-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', updateSelectedPlayers);
    });
}

function updateSelectedPlayers() {
    const checkedBoxes = document.querySelectorAll('.player-checkbox:checked');
    const count = checkedBoxes.length;
    
    document.getElementById('selectedCount').textContent = count;
    document.getElementById('startRoundBtn').disabled = count === 0;
}

// ラウンド開始
function startRound() {
    const checkedBoxes = document.querySelectorAll('.player-checkbox:checked');
    const playerIds = Array.from(checkedBoxes).map(cb => cb.id.replace('check_', ''));
    
    selectedPlayers = playerIds.map(id => {
        const player = PlayerManager.getById(id);
        return {
            ...player,
            scores: Array(GOLF_SETTINGS.HOLES_COUNT).fill(0),
            strokes: Array(GOLF_SETTINGS.HOLES_COUNT).fill(0)
        };
    });

    currentRound = {
        players: selectedPlayers,
        date: new Date().toISOString(),
        completed: false
    };

    currentPlayerIndex = 0;
    currentHoleIndex = 0;

    document.getElementById('playerSelectionSection').style.display = 'none';
    document.getElementById('roundProgressSection').style.display = 'block';

    updateRoundDisplay();
}

// ラウンド表示を更新
function updateRoundDisplay() {
    const hole = currentHoleIndex + 1;
    const player = selectedPlayers[currentPlayerIndex];

    document.getElementById('currentHole').textContent = hole;
    document.getElementById('currentPar').textContent = ''; // Par表示は不要
    document.getElementById('holeProgress').textContent = `${hole}/${GOLF_SETTINGS.HOLES_COUNT}`;
    document.getElementById('currentPlayerName').textContent = `${player.lastName} ${player.firstName}`;
    
    const totalScore = ScoreCalculator.calculateTotalScore(player.strokes);
    document.getElementById('currentPlayerScore').textContent = `${totalScore}点`;

    // 前のホールに戻るボタンの表示制御
    const prevBtn = document.getElementById('prevHoleBtn');
    if (currentHoleIndex === 0 && currentPlayerIndex === 0) {
        prevBtn.style.display = 'none';
    } else {
        prevBtn.style.display = 'inline-block';
    }

    updateScorecard();
}

// スコアカード更新
function updateScorecard() {
    const container = document.getElementById('scorecardTable');
    
    let html = '<table class="scorecard-table">';
    html += '<thead><tr><th>選手</th>';
    for (let i = 1; i <= GOLF_SETTINGS.HOLES_COUNT; i++) {
        html += `<th>${i}</th>`;
    }
    html += '<th>合計</th></tr></thead>';
    html += '<tbody>';

    selectedPlayers.forEach((player, index) => {
        const isCurrentPlayer = index === currentPlayerIndex;
        const rowClass = isCurrentPlayer ? 'current-player-row' : '';
        
        html += `<tr class="${rowClass}">`;
        html += `<td><strong>${player.lastName} ${player.firstName}</strong></td>`;
        
        for (let i = 0; i < GOLF_SETTINGS.HOLES_COUNT; i++) {
            const strokes = player.strokes[i];
            const cellClass = i === currentHoleIndex && isCurrentPlayer ? 'current-hole' : '';
            const editableClass = isEditMode && strokes > 0 ? 'editable-cell' : '';
            let displayValue = '-';
            if (strokes > 0) {
                const score = ScoreCalculator.calculateScore(strokes);
                displayValue = strokes === 1 ? '⭐' : score.toString();
            }
            
            if (isEditMode && strokes > 0) {
                html += `<td class="${cellClass} ${editableClass}" data-player="${index}" data-hole="${i}" onclick="editScore(${index}, ${i})">${displayValue}</td>`;
            } else {
                html += `<td class="${cellClass}">${displayValue}</td>`;
            }
        }
        
        const totalScore = ScoreCalculator.calculateTotalScore(player.strokes);
        html += `<td><strong>${totalScore}点</strong></td>`;
        html += '</tr>';
    });

    html += '</tbody></table>';
    container.innerHTML = html;
}

// 前のホールに戻る
function goToPreviousHole() {
    if (currentPlayerIndex > 0) {
        // 同じホールの前のプレイヤーに戻る
        currentPlayerIndex--;
    } else if (currentHoleIndex > 0) {
        // 前のホールの最後のプレイヤーに戻る
        currentHoleIndex--;
        currentPlayerIndex = selectedPlayers.length - 1;
    } else {
        // 最初なので何もしない
        return;
    }
    
    updateRoundDisplay();
}

// 修正モードに入る
function enterEditMode() {
    isEditMode = true;
    document.getElementById('editModeNotice').style.display = 'block';
    document.getElementById('editScoreBtn').style.display = 'none';
    updateScorecard();
}

// 修正モードを終了
function exitEditMode() {
    isEditMode = false;
    document.getElementById('editModeNotice').style.display = 'none';
    document.getElementById('editScoreBtn').style.display = 'inline-block';
    updateScorecard();
}

// スコアを編集
function editScore(playerIndex, holeIndex) {
    if (!isEditMode) return;
    
    const player = selectedPlayers[playerIndex];
    const currentStrokes = player.strokes[holeIndex];
    
    const newStrokes = prompt(
        `${player.lastName} ${player.firstName} さんの ${holeIndex + 1}ホール目の打数を入力してください\n現在: ${currentStrokes}打`,
        currentStrokes
    );
    
    if (newStrokes === null) return; // キャンセル
    
    const strokes = parseInt(newStrokes);
    if (isNaN(strokes) || strokes < 1 || strokes > 99) {
        alert('1〜99の打数を入力してください');
        return;
    }
    
    // スコアを更新
    player.strokes[holeIndex] = strokes;
    player.scores[holeIndex] = ScoreCalculator.calculateScore(strokes);
    
    updateScorecard();
    
    // 通知
    const notification = document.createElement('div');
    notification.className = 'stroke-notification show';
    notification.textContent = `✓ ${holeIndex + 1}ホール目を${strokes}打に修正しました`;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 2000);
}

// 打数を送信
function submitStroke(strokes) {
    const player = selectedPlayers[currentPlayerIndex];
    player.strokes[currentHoleIndex] = strokes;
    
    const score = ScoreCalculator.calculateScore(strokes);
    player.scores[currentHoleIndex] = score;

    showStrokeConfirmation(strokes, score);

    // 次のプレイヤーまたは次のホールへ
    setTimeout(() => {
        moveToNext();
    }, 1500);
}

function showStrokeConfirmation(strokes, score) {
    const scoreName = ScoreCalculator.getScoreName(strokes);
    const scoreDisplay = ScoreCalculator.formatScore(score);
    
    let message;
    if (strokes === 1) {
        message = `🎉 ホールインワン! (${scoreDisplay}点)`;
    } else {
        message = `${strokes}打 - ${scoreName} (${scoreDisplay}点)`;
    }
    
    // 一時的な通知を表示
    const notification = document.createElement('div');
    notification.className = 'stroke-notification';
    if (strokes === 1) {
        notification.classList.add('hole-in-one');
    }
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);
    
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 1500);
}

function moveToNext() {
    currentPlayerIndex++;
    
    // 全プレイヤーが終わったら次のホールへ
    if (currentPlayerIndex >= selectedPlayers.length) {
        currentPlayerIndex = 0;
        currentHoleIndex++;
        
        // 全ホール終了
        if (currentHoleIndex >= GOLF_SETTINGS.HOLES_COUNT) {
            completeRound();
            return;
        }
    }
    
    updateRoundDisplay();
}

// 手動入力
function submitManualStroke() {
    const input = document.getElementById('manualStrokes');
    const strokes = parseInt(input.value);
    
    if (!strokes || strokes < 1 || strokes > 99) {
        alert('1〜99の打数を入力してください');
        return;
    }
    
    submitStroke(strokes);
    input.value = '';
}

// ラウンド一時停止
function pauseRound() {
    if (confirm('ラウンドを一時停止しますか？データは保存されません。')) {
        location.href = 'index.html';
    }
}

// ラウンド終了
function endRound() {
    if (confirm('ラウンドを終了しますか？未入力のホールがある場合は0打として記録されます。')) {
        completeRound();
    }
}

// ラウンド完了
function completeRound() {
    currentRound.completed = true;
    currentRound.completedAt = new Date().toISOString();
    
    // ラウンドを保存
    RoundManager.add(currentRound);
    
    // 完了画面を表示
    document.getElementById('roundProgressSection').style.display = 'none';
    document.getElementById('roundCompleteSection').style.display = 'block';
    
    displayFinalScorecard();
}

function displayFinalScorecard() {
    const container = document.getElementById('finalScorecard');
    
    // スコア順にソート（低い方が良い）
    const sortedPlayers = [...selectedPlayers].sort((a, b) => {
        const scoreA = ScoreCalculator.calculateTotalScore(a.strokes);
        const scoreB = ScoreCalculator.calculateTotalScore(b.strokes);
        return scoreA - scoreB;
    });
    
    let html = '<table class="final-scorecard-table" id="editableFinalScorecard">';
    html += '<thead><tr><th>順位</th><th>選手</th>';
    for (let i = 1; i <= GOLF_SETTINGS.HOLES_COUNT; i++) {
        html += `<th>${i}</th>`;
    }
    html += '<th>合計スコア</th></tr></thead>';
    html += '<tbody>';
    
    sortedPlayers.forEach((player, index) => {
        const rank = index + 1;
        let rankDisplay = rank;
        if (rank === 1) rankDisplay = '🥇';
        else if (rank === 2) rankDisplay = '🥈';
        else if (rank === 3) rankDisplay = '🥉';
        
        // 元のインデックスを取得
        const originalIndex = selectedPlayers.findIndex(p => p.id === player.id || 
            (p.lastName === player.lastName && p.firstName === player.firstName));
        
        html += '<tr>';
        html += `<td class="rank-cell">${rankDisplay}</td>`;
        html += `<td><strong>${player.lastName} ${player.firstName}</strong></td>`;
        
        for (let i = 0; i < GOLF_SETTINGS.HOLES_COUNT; i++) {
            const strokes = player.strokes[i] || 0;
            const displayValue = strokes === 0 ? '-' : (strokes === 1 ? '⭐' : strokes);
            html += `<td class="final-score-cell" data-player="${originalIndex}" data-hole="${i}">${displayValue}</td>`;
        }
        
        const totalScore = ScoreCalculator.calculateTotalScore(player.strokes);
        html += `<td class="total-score-cell"><strong>${totalScore}点</strong></td>`;
        html += '</tr>';
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

// ラウンド完了後の修正
function editCompletedRound() {
    const table = document.getElementById('editableFinalScorecard');
    if (!table) return;
    
    const cells = table.querySelectorAll('.final-score-cell');
    let isEditing = false;
    
    cells.forEach(cell => {
        if (cell.classList.contains('editing-enabled')) {
            isEditing = true;
        }
    });
    
    if (isEditing) {
        // 修正モードを終了
        cells.forEach(cell => {
            cell.classList.remove('editing-enabled', 'editable-cell');
            cell.style.cursor = 'default';
        });
        document.getElementById('editCompletedRoundBtn').textContent = 'スコアを修正';
        
        // ラウンドデータを更新
        currentRound.players = selectedPlayers;
        const rounds = RoundManager.getAll();
        const index = rounds.findIndex(r => r.id === currentRound.id);
        if (index !== -1) {
            rounds[index] = currentRound;
            RoundManager.save(rounds);
        }
        
        alert('スコアの修正を保存しました');
    } else {
        // 修正モードに入る
        cells.forEach(cell => {
            const content = cell.textContent.trim();
            if (content !== '-') {
                cell.classList.add('editing-enabled', 'editable-cell');
                cell.style.cursor = 'pointer';
                cell.onclick = function() {
                    editFinalScore(this);
                };
            }
        });
        document.getElementById('editCompletedRoundBtn').textContent = '修正を保存';
        alert('スコアをタップして修正してください');
    }
}

function editFinalScore(cell) {
    const playerIndex = parseInt(cell.dataset.player);
    const holeIndex = parseInt(cell.dataset.hole);
    const player = selectedPlayers[playerIndex];
    const currentStrokes = player.strokes[holeIndex];
    
    const newStrokes = prompt(
        `${player.lastName} ${player.firstName} さんの ${holeIndex + 1}ホール目の打数を入力してください\n現在: ${currentStrokes}打`,
        currentStrokes
    );
    
    if (newStrokes === null) return;
    
    const strokes = parseInt(newStrokes);
    if (isNaN(strokes) || strokes < 1 || strokes > 99) {
        alert('1〜99の打数を入力してください');
        return;
    }
    
    // スコアを更新
    player.strokes[holeIndex] = strokes;
    player.scores[holeIndex] = ScoreCalculator.calculateScore(strokes);
    
    // 表示を更新
    const displayValue = strokes === 1 ? '⭐' : strokes;
    cell.textContent = displayValue;
    
    // スコアカード全体を再描画
    displayFinalScorecard();
    
    // 修正モードを維持
    setTimeout(() => {
        const cells = document.querySelectorAll('.final-score-cell');
        cells.forEach(c => {
            const content = c.textContent.trim();
            if (content !== '-') {
                c.classList.add('editing-enabled', 'editable-cell');
                c.style.cursor = 'pointer';
                c.onclick = function() {
                    editFinalScore(this);
                };
            }
        });
        document.getElementById('editCompletedRoundBtn').textContent = '修正を保存';
    }, 100);
}

// ラウンド完了後にCSV出力
function exportCurrentRoundCSV() {
    if (!currentRound || !selectedPlayers) {
        alert('エラー: ラウンドデータがありません');
        return;
    }

    // CSV形式：チーム単位で出力（各プレイヤーの情報と打数）
    const headers = ['姓', '名', '性別', '生年月日', 'プレイ日', ...Array.from({ length: 8 }, (_, i) => `${i + 1}H打数`), '合計スコア'];
    
    const playDate = new Date(currentRound.createdAt).toISOString().split('T')[0];
    
    const rows = selectedPlayers.map((player) => {
        const totalScore = ScoreCalculator.calculateTotalScore(player.strokes);
        
        return [
            player.lastName,
            player.firstName,
            player.gender,
            player.birthDate,
            playDate,
            ...player.strokes,
            totalScore
        ];
    });

    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(field => `"${field}"`).join(','))
    ].join('\n');

    const bom = '\uFEFF';
    const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    const date = new Date(currentRound.createdAt).toISOString().split('T')[0];
    const teamName = selectedPlayers.length > 1 ? `チーム_${selectedPlayers.length}人` : selectedPlayers[0].lastName;
    link.download = `grandgolf_${teamName}_${date}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(url), 100);
    
    // 成功通知
    const notification = document.createElement('div');
    notification.className = 'stroke-notification show';
    notification.style.background = 'linear-gradient(135deg, #28a745, #20c997)';
    notification.innerHTML = `
        <div style="font-size: 1.5rem; margin-bottom: 5px;">✅</div>
        <div>CSV出力完了！</div>
        <div style="font-size: 0.9rem; margin-top: 5px;">集計担当者に渡してください</div>
    `;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// 音声認識の初期化
function initVoiceRecognition() {
    // Web Speech API のサポート確認
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
        document.getElementById('voiceBtn').disabled = true;
        document.querySelector('.voice-hint').textContent = 'お使いのブラウザは音声認識に対応していません';
        return;
    }
    
    recognition = new SpeechRecognition();
    recognition.lang = 'ja-JP';
    recognition.continuous = false;
    recognition.interimResults = false;
    
    recognition.onstart = () => {
        document.getElementById('voiceBtn').classList.add('listening');
        document.getElementById('voiceStatus').textContent = '🎤 聞き取り中...';
        document.getElementById('voiceStatus').className = 'voice-status listening';
    };
    
    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        console.log('認識結果:', transcript);
        
        // 数字を抽出
        const strokes = extractStrokesFromSpeech(transcript);
        
        if (strokes) {
            document.getElementById('voiceStatus').textContent = `✓ ${strokes}打と認識しました`;
            document.getElementById('voiceStatus').className = 'voice-status success';
            
            setTimeout(() => {
                submitStroke(strokes);
            }, 500);
        } else {
            document.getElementById('voiceStatus').textContent = '❌ 打数を認識できませんでした。もう一度お試しください。';
            document.getElementById('voiceStatus').className = 'voice-status error';
        }
    };
    
    recognition.onerror = (event) => {
        console.error('音声認識エラー:', event.error);
        document.getElementById('voiceStatus').textContent = '❌ エラーが発生しました';
        document.getElementById('voiceStatus').className = 'voice-status error';
        document.getElementById('voiceBtn').classList.remove('listening');
    };
    
    recognition.onend = () => {
        document.getElementById('voiceBtn').classList.remove('listening');
        setTimeout(() => {
            if (document.getElementById('voiceStatus').classList.contains('listening')) {
                document.getElementById('voiceStatus').textContent = '';
                document.getElementById('voiceStatus').className = 'voice-status';
            }
        }, 3000);
    };
}

function toggleVoiceRecognition() {
    if (!recognition) return;
    
    if (document.getElementById('voiceBtn').classList.contains('listening')) {
        recognition.stop();
    } else {
        recognition.start();
    }
}

// 音声から打数を抽出
function extractStrokesFromSpeech(text) {
    // 「3打」「3だ」「さんだ」「3」などを認識
    const patterns = [
        /(\d+)\s*打/,
        /(\d+)\s*だ/,
        /(\d+)/,
        /(一|いち|１)/,
        /(二|に|２)/,
        /(三|さん|３)/,
        /(四|よん|し|４)/,
        /(五|ご|５)/,
        /(六|ろく|６)/,
        /(七|なな|しち|７)/,
        /(八|はち|８)/,
        /(九|きゅう|く|９)/
    ];
    
    // 数字を直接抽出
    for (const pattern of patterns.slice(0, 3)) {
        const match = text.match(pattern);
        if (match) {
            return parseInt(match[1]);
        }
    }
    
    // 漢字・ひらがなから数字に変換
    const kanjiMap = {
        '一': 1, 'いち': 1, '１': 1,
        '二': 2, 'に': 2, '２': 2,
        '三': 3, 'さん': 3, '３': 3,
        '四': 4, 'よん': 4, 'し': 4, '４': 4,
        '五': 5, 'ご': 5, '５': 5,
        '六': 6, 'ろく': 6, '６': 6,
        '七': 7, 'なな': 7, 'しち': 7, '７': 7,
        '八': 8, 'はち': 8, '８': 8,
        '九': 9, 'きゅう': 9, 'く': 9, '９': 9
    };
    
    for (const [key, value] of Object.entries(kanjiMap)) {
        if (text.includes(key)) {
            return value;
        }
    }
    
    return null;
}

