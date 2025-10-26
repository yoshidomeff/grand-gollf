// ラウンド履歴画面

document.addEventListener('DOMContentLoaded', () => {
    loadHistory();
    setupEventListeners();
});

function setupEventListeners() {
    document.getElementById('clearHistoryBtn').addEventListener('click', clearHistory);
}

function loadHistory() {
    const rounds = RoundManager.getAll();
    const container = document.getElementById('historyList');

    if (rounds.length === 0) {
        container.innerHTML = '<p class="empty-message">ラウンド履歴がありません</p>';
        return;
    }

    // 新しい順にソート
    const sortedRounds = rounds.sort((a, b) => 
        new Date(b.createdAt) - new Date(a.createdAt)
    );

    container.innerHTML = sortedRounds.map(round => {
        const date = new Date(round.createdAt);
        const dateStr = formatDate(date.toISOString());
        const timeStr = date.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });

        return `
            <div class="history-card">
                <div class="history-header">
                    <h3>📅 ${dateStr} ${timeStr}</h3>
                    <span class="player-count-badge">${round.players.length}人</span>
                </div>
                <div class="history-body">
                    ${generateHistoryScorecard(round)}
                </div>
                <div class="history-actions">
                    <button class="btn btn-secondary btn-small" onclick="exportRoundCSV('${round.id}')">
                        CSV出力
                    </button>
                    <button class="btn btn-danger btn-small" onclick="deleteRound('${round.id}')">
                        削除
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function generateHistoryScorecard(round) {
    // スコア順にソート（低い方が良い）
    const sortedPlayers = [...round.players].sort((a, b) => {
        const scoreA = ScoreCalculator.calculateTotalScore(a.strokes);
        const scoreB = ScoreCalculator.calculateTotalScore(b.strokes);
        return scoreA - scoreB;
    });

    let html = '<table class="history-table">';
    html += '<thead><tr><th>順位</th><th>選手</th><th>スコア</th><th>合計打数</th></tr></thead>';
    html += '<tbody>';

    sortedPlayers.forEach((player, index) => {
        const rank = index + 1;
        let rankDisplay = rank;
        if (rank === 1) rankDisplay = '🥇';
        else if (rank === 2) rankDisplay = '🥈';
        else if (rank === 3) rankDisplay = '🥉';

        const totalScore = ScoreCalculator.calculateTotalScore(player.strokes);
        const totalStrokes = player.strokes.reduce((sum, s) => sum + s, 0);

        html += `
            <tr>
                <td>${rankDisplay}</td>
                <td>${player.lastName} ${player.firstName}</td>
                <td><strong>${totalScore}点</strong></td>
                <td>${totalStrokes}打</td>
            </tr>
        `;
    });

    html += '</tbody></table>';
    return html;
}

function exportRoundCSV(roundId) {
    const rounds = RoundManager.getAll();
    const round = rounds.find(r => r.id === roundId);
    
    if (!round) return;

    // CSV形式：チーム単位で出力（各プレイヤーの情報と打数）
    const headers = ['姓', '名', '性別', '生年月日', 'プレイ日', ...Array.from({ length: 8 }, (_, i) => `${i + 1}H打数`), '合計スコア'];
    
    const playDate = new Date(round.createdAt).toISOString().split('T')[0];
    
    const rows = round.players.map((player) => {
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
    const date = new Date(round.createdAt).toISOString().split('T')[0];
    link.download = `grandgolf_team_${date}_${round.players.length}人.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(url), 100);
    
    alert(`チームのスコアをCSVで出力しました。\n集計担当者に渡してください。`);
}

function deleteRound(roundId) {
    if (!confirm('このラウンドを削除しますか？')) return;

    const rounds = RoundManager.getAll();
    const filtered = rounds.filter(r => r.id !== roundId);
    RoundManager.save(filtered);
    
    loadHistory();
    alert('ラウンドを削除しました');
}

function clearHistory() {
    if (!confirm('すべての履歴を削除しますか？この操作は取り消せません。')) return;

    localStorage.removeItem(STORAGE_KEYS.ROUNDS);
    loadHistory();
    alert('履歴を削除しました');
}

