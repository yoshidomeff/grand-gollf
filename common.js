// 共通ユーティリティ関数

// LocalStorage キー
const STORAGE_KEYS = {
    PLAYERS: 'grandgolf_players',
    ROUNDS: 'grandgolf_rounds',
    SETTINGS: 'grandgolf_settings'
};

// グランドゴルフの設定
const GOLF_SETTINGS = {
    HOLES_COUNT: 8,
    DEFAULT_PAR: 3,
    PARS: [3, 3, 3, 3, 3, 3, 3, 3] // 各ホールのパー
};

// プレイヤー管理
class PlayerManager {
    static getAll() {
        const data = localStorage.getItem(STORAGE_KEYS.PLAYERS);
        return data ? JSON.parse(data) : [];
    }

    static save(players) {
        localStorage.setItem(STORAGE_KEYS.PLAYERS, JSON.stringify(players));
    }

    static add(player) {
        const players = this.getAll();
        player.id = this.generateId();
        player.createdAt = new Date().toISOString();
        players.push(player);
        this.save(players);
        return player;
    }

    static update(id, updatedData) {
        const players = this.getAll();
        const index = players.findIndex(p => p.id === id);
        if (index !== -1) {
            players[index] = { ...players[index], ...updatedData, updatedAt: new Date().toISOString() };
            this.save(players);
            return players[index];
        }
        return null;
    }

    static delete(id) {
        const players = this.getAll();
        const filtered = players.filter(p => p.id !== id);
        this.save(filtered);
    }

    static getById(id) {
        const players = this.getAll();
        return players.find(p => p.id === id);
    }

    static generateId() {
        return 'player_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
}

// ラウンド管理
class RoundManager {
    static getAll() {
        const data = localStorage.getItem(STORAGE_KEYS.ROUNDS);
        return data ? JSON.parse(data) : [];
    }

    static save(rounds) {
        localStorage.setItem(STORAGE_KEYS.ROUNDS, JSON.stringify(rounds));
    }

    static add(round) {
        const rounds = this.getAll();
        round.id = this.generateId();
        round.createdAt = new Date().toISOString();
        rounds.push(round);
        this.save(rounds);
        return round;
    }

    static generateId() {
        return 'round_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
}

// スコア計算（グランドゴルフルール）
class ScoreCalculator {
    // 打数からスコアを計算
    // ルール: ホールインワン（1打）は-2点、それ以外は打数がそのままスコア
    static calculateScore(strokes) {
        if (strokes === 1) {
            return -2; // ホールインワンのみ-2点
        }
        return strokes; // それ以外は打数がそのままスコア
    }

    // スコア名を取得
    static getScoreName(strokes) {
        if (strokes === 1) return 'ホールインワン!';
        if (strokes === 2) return 'ナイスショット!';
        if (strokes === 3) return 'グッド';
        if (strokes === 4) return '4打';
        if (strokes === 5) return '5打';
        if (strokes === 6) return '6打';
        return `${strokes}打`;
    }

    // 合計スコアを計算
    static calculateTotalScore(strokes) {
        let total = 0;
        strokes.forEach((stroke) => {
            if (stroke > 0) {
                total += this.calculateScore(stroke);
            }
        });
        return total;
    }

    // 表示用スコアフォーマット
    static formatScore(score) {
        if (score < 0) return score.toString();
        return score.toString();
    }
}

// 年齢計算
function calculateAge(birthDate) {
    if (!birthDate) return null;
    
    const birth = new Date(birthDate);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
        age--;
    }
    
    return age;
}

// 日付フォーマット
function formatDate(dateString) {
    const date = new Date(dateString);
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

// Service Worker登録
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

