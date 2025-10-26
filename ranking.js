// グランドゴルフ ランキング機能

// グローバル変数
let allData = [];
let filteredData = [];

// DOMが読み込まれたら初期化
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    loadLocalData();
});

// イベントリスナーを設定
function setupEventListeners() {
    document.getElementById('csvImport').addEventListener('change', handleFileImport);
    document.getElementById('clearDataBtn').addEventListener('click', clearAllData);
    document.getElementById('applyFilterBtn').addEventListener('click', applyFilters);
    document.getElementById('exportCsvBtn').addEventListener('click', exportToCSV);
    document.getElementById('exportPdfBtn').addEventListener('click', exportToPDF);
}

// LocalStorageからデータを読み込み
function loadLocalData() {
    const rounds = RoundManager.getAll();
    
    // ラウンドデータをフラット化
    const records = [];
    rounds.forEach(round => {
        round.players.forEach(player => {
            const totalScore = ScoreCalculator.calculateTotalScore(player.strokes);
            const totalStrokes = player.strokes.reduce((sum, s) => sum + s, 0);
            
            records.push({
                lastName: player.lastName,
                firstName: player.firstName,
                fullName: `${player.lastName} ${player.firstName}`,
                gender: player.gender,
                birthDate: player.birthDate,
                playDate: new Date(round.createdAt).toISOString().split('T')[0],
                strokes: player.strokes,
                totalScore: totalScore,
                totalStrokes: totalStrokes
            });
        });
    });
    
    if (records.length > 0) {
        allData = records;
        showImportStatus(`${records.length}件のレコードを読み込みました`, 'success');
        applyFilters();
    }
}

// CSVファイルインポート処理
function handleFileImport(event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    let processedFiles = 0;
    const newData = [];

    Array.from(files).forEach(file => {
        const reader = new FileReader();

        reader.onload = (e) => {
            try {
                const csvData = parseCSV(e.target.result);
                newData.push(...csvData);
                processedFiles++;

                if (processedFiles === files.length) {
                    allData = [...allData, ...newData];
                    showImportStatus(`${files.length}個のファイルから${newData.length}件のレコードをインポートしました`, 'success');
                    applyFilters();
                }
            } catch (error) {
                showImportStatus(`エラー: ${error.message}`, 'error');
            }
        };

        reader.onerror = () => {
            showImportStatus('ファイルの読み込みに失敗しました', 'error');
        };

        reader.readAsText(file, 'UTF-8');
    });

    // ファイル選択をリセット
    event.target.value = '';
}

// CSV解析
function parseCSV(csvText) {
    // 改行コードを統一（\r\n, \n, \r すべてに対応）
    const lines = csvText.trim().split(/\r?\n|\r/);
    if (lines.length < 2) {
        throw new Error('CSVファイルが空です');
    }

    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
    const data = [];

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        // CSVパース（簡易版 - ダブルクォート対応）
        const values = [];
        let current = '';
        let inQuotes = false;

        for (let j = 0; j < line.length; j++) {
            const char = line[j];
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                values.push(current.trim().replace(/^"|"$/g, ''));
                current = '';
            } else {
                current += char;
            }
        }
        values.push(current.trim().replace(/^"|"$/g, ''));

        const lastName = values[0] || '';
        const firstName = values[1] || '';
        const gender = values[2] || '';
        const birthDate = values[3] || '';
        const playDate = values[4] || '';

        // 打数を抽出（5列目から8ホール分）
        const strokes = [];
        for (let j = 5; j < 5 + GOLF_SETTINGS.HOLES_COUNT && j < values.length; j++) {
            strokes.push(parseInt(values[j]) || 0);
        }

        // 合計スコアを計算（CSVの値は使わず、打数から再計算）
        const totalScore = ScoreCalculator.calculateTotalScore(strokes);
        const totalStrokes = strokes.reduce((sum, s) => sum + s, 0);

        data.push({
            lastName,
            firstName,
            fullName: `${lastName} ${firstName}`,
            gender,
            birthDate,
            playDate,
            strokes,
            totalScore,
            totalStrokes
        });
    }

    return data;
}

// インポートステータス表示
function showImportStatus(message, type) {
    const statusDiv = document.getElementById('importStatus');
    statusDiv.textContent = message;
    statusDiv.className = `import-status ${type}`;

    if (type === 'success') {
        setTimeout(() => {
            statusDiv.textContent = '';
            statusDiv.className = 'import-status';
        }, 5000);
    }
}

// データクリア
function clearAllData() {
    if (!confirm('すべてのデータをクリアしますか？この操作は取り消せません。')) {
        return;
    }

    allData = [];
    filteredData = [];
    updateRankingTable();
    showImportStatus('すべてのデータをクリアしました', 'success');
}

// フィルターを適用
function applyFilters() {
    const sortBy = document.getElementById('sortBy').value;
    const filterGender = document.getElementById('filterGender').value;

    // フィルタリング
    filteredData = allData.filter(record => {
        if (filterGender && record.gender !== filterGender) {
            return false;
        }
        return true;
    });

    // ソート
    filteredData.sort((a, b) => {
        switch (sortBy) {
            case 'score-asc':
                return a.totalScore - b.totalScore;
            case 'score-desc':
                return b.totalScore - a.totalScore;
            case 'name-asc':
                return a.fullName.localeCompare(b.fullName, 'ja');
            case 'date-desc':
                return new Date(b.playDate) - new Date(a.playDate);
            default:
                return 0;
        }
    });

    updateRankingTable();
}

// ランキングテーブルを更新
function updateRankingTable() {
    const tbody = document.getElementById('rankingBody');
    const cardsContainer = document.getElementById('rankingCards');

    if (filteredData.length === 0) {
        // テーブル表示
        tbody.innerHTML = '<tr><td colspan="7" class="empty-message">データがありません。CSVファイルをインポートしてください。</td></tr>';
        // カード表示
        cardsContainer.innerHTML = '<div class="empty-message">データがありません。CSVファイルをインポートしてください。</div>';
        updateStatsSummary();
        return;
    }

    // テーブル表示（デスクトップ用）
    tbody.innerHTML = filteredData.map((record, index) => {
        const rank = index + 1;
        const age = calculateAge(record.birthDate);
        const rankClass = rank <= 3 ? `rank-${rank}` : '';

        let rankDisplay = rank;
        if (rank === 1) rankDisplay = '🥇 1';
        else if (rank === 2) rankDisplay = '🥈 2';
        else if (rank === 3) rankDisplay = '🥉 3';

        return `
            <tr>
                <td class="rank-medal ${rankClass}">${rankDisplay}</td>
                <td>${record.fullName}</td>
                <td>${record.gender}</td>
                <td>${record.birthDate}</td>
                <td>${age}歳</td>
                <td>${record.playDate || '-'}</td>
                <td style="font-weight: 700; color: var(--accent-color);">${record.totalScore}点</td>
            </tr>
        `;
    }).join('');

    // カード表示（モバイル用）
    cardsContainer.innerHTML = filteredData.map((record, index) => {
        const rank = index + 1;
        const age = calculateAge(record.birthDate);
        const rankClass = rank <= 3 ? `rank-${rank}` : '';

        let rankDisplay = rank;
        if (rank === 1) rankDisplay = '🥇';
        else if (rank === 2) rankDisplay = '🥈';
        else if (rank === 3) rankDisplay = '🥉';
        else rankDisplay = rank;

        return `
            <div class="ranking-card">
                <div class="rank-badge ${rankClass}">${rankDisplay}</div>
                <div class="ranking-info">
                    <div class="player-name">${record.fullName}</div>
                    <div class="player-details">
                        <span>${record.gender}</span>
                        <span>${age}歳</span>
                        <span>${record.playDate || '-'}</span>
                    </div>
                </div>
                <div class="score-badge">${record.totalScore}点</div>
            </div>
        `;
    }).join('');

    updateStatsSummary();
}

// 年齢を計算
function calculateAge(birthDate) {
    if (!birthDate) return '-';

    const birth = new Date(birthDate);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
        age--;
    }

    return age;
}

// 統計サマリーを更新
function updateStatsSummary() {
    const container = document.getElementById('statsSummary');

    if (filteredData.length === 0) {
        container.innerHTML = '';
        return;
    }

    const totalPlayers = filteredData.length;
    const scores = filteredData.map(d => d.totalScore);
    const avgScore = (scores.reduce((sum, s) => sum + s, 0) / totalPlayers).toFixed(1);
    const minScore = Math.min(...scores);
    const maxScore = Math.max(...scores);

    container.innerHTML = `
        <div class="stat-item">
            <div class="stat-label">参加者数</div>
            <div class="stat-value">${totalPlayers}人</div>
        </div>
        <div class="stat-item">
            <div class="stat-label">平均スコア</div>
            <div class="stat-value">${avgScore}点</div>
        </div>
        <div class="stat-item">
            <div class="stat-label">最優秀スコア</div>
            <div class="stat-value">${minScore}点</div>
        </div>
        <div class="stat-item">
            <div class="stat-label">最高スコア</div>
            <div class="stat-value">${maxScore}点</div>
        </div>
    `;
}

// CSV出力
function exportToCSV() {
    if (filteredData.length === 0) {
        alert('出力するデータがありません');
        return;
    }

    const headers = ['順位', '姓', '名', '性別', '生年月日', '年齢', 'プレイ日', '合計スコア', '合計打数'];
    const rows = filteredData.map((record, index) => {
        const age = calculateAge(record.birthDate);
        return [
            index + 1,
            record.lastName,
            record.firstName,
            record.gender,
            record.birthDate,
            age,
            record.playDate || '-',
            record.totalScore,
            record.totalStrokes
        ];
    });

    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(field => `"${field}"`).join(','))
    ].join('\n');

    // BOMを追加
    const bom = '\uFEFF';
    const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    const date = new Date().toISOString().split('T')[0];
    link.download = `grandgolf_ranking_${date}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(url), 100);

    showImportStatus('ランキングをCSV出力しました', 'success');
}

// PDF出力（印刷）
function exportToPDF() {
    if (filteredData.length === 0) {
        alert('出力するデータがありません');
        return;
    }

    // 印刷プレビューを開く
    window.print();
}

// Service Workerの登録
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(registration => {
                console.log('Service Worker registered:', registration);
            })
            .catch(error => {
                console.log('Service Worker registration failed:', error);
            });
    });
}

