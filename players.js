// プレイヤー管理画面

let editingPlayerId = null;

document.addEventListener('DOMContentLoaded', () => {
    loadPlayers();
    setupEventListeners();
});

function setupEventListeners() {
    document.getElementById('playerForm').addEventListener('submit', handleSubmit);
    document.getElementById('cancelBtn').addEventListener('click', cancelEdit);
}

function loadPlayers() {
    const players = PlayerManager.getAll();
    const container = document.getElementById('playersList');
    const countElement = document.getElementById('playerCount');

    countElement.textContent = players.length;

    if (players.length === 0) {
        container.innerHTML = '<p class="empty-message">プレイヤーが登録されていません</p>';
        return;
    }

    container.innerHTML = players.map(player => {
        const age = calculateAge(player.birthDate);
        return `
            <div class="player-card" data-player-id="${player.id}">
                <div class="player-card-header">
                    <h3>${player.lastName} ${player.firstName}</h3>
                    <div class="player-card-actions">
                        <button class="btn-icon" onclick="editPlayer('${player.id}')" title="編集">
                            ✏️
                        </button>
                        <button class="btn-icon" onclick="deletePlayer('${player.id}')" title="削除">
                            🗑️
                        </button>
                    </div>
                </div>
                <div class="player-card-body">
                    <p><strong>性別:</strong> ${player.gender}</p>
                    <p><strong>生年月日:</strong> ${player.birthDate}</p>
                    <p><strong>年齢:</strong> ${age}歳</p>
                </div>
            </div>
        `;
    }).join('');
}

function handleSubmit(e) {
    e.preventDefault();

    if (!validateForm()) {
        return;
    }

    const playerData = {
        lastName: document.getElementById('lastName').value.trim(),
        firstName: document.getElementById('firstName').value.trim(),
        gender: document.getElementById('gender').value,
        birthDate: document.getElementById('birthDate').value
    };

    if (editingPlayerId) {
        PlayerManager.update(editingPlayerId, playerData);
        alert('プレイヤー情報を更新しました');
        editingPlayerId = null;
    } else {
        PlayerManager.add(playerData);
        alert('プレイヤーを登録しました');
    }

    resetForm();
    loadPlayers();
}

function validateForm() {
    let isValid = true;
    const errors = {};

    const lastName = document.getElementById('lastName').value.trim();
    if (!lastName) {
        errors.lastName = '姓は必須です';
        isValid = false;
    }

    const firstName = document.getElementById('firstName').value.trim();
    if (!firstName) {
        errors.firstName = '名は必須です';
        isValid = false;
    }

    const gender = document.getElementById('gender').value;
    if (!gender) {
        errors.gender = '性別は必須です';
        isValid = false;
    }

    const birthDate = document.getElementById('birthDate').value;
    if (!birthDate) {
        errors.birthDate = '生年月日は必須です';
        isValid = false;
    }

    ['lastName', 'firstName', 'gender', 'birthDate'].forEach(field => {
        const errorElement = document.getElementById(`${field}Error`);
        if (errors[field]) {
            errorElement.textContent = errors[field];
        } else {
            errorElement.textContent = '';
        }
    });

    return isValid;
}

function editPlayer(id) {
    const player = PlayerManager.getById(id);
    if (!player) return;

    editingPlayerId = id;
    document.getElementById('formTitle').textContent = 'プレイヤー情報編集';
    document.getElementById('lastName').value = player.lastName;
    document.getElementById('firstName').value = player.firstName;
    document.getElementById('gender').value = player.gender;
    document.getElementById('birthDate').value = player.birthDate;
    document.getElementById('saveBtn').textContent = '更新';

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function deletePlayer(id) {
    const player = PlayerManager.getById(id);
    if (!player) return;

    if (confirm(`${player.lastName} ${player.firstName} を削除しますか？`)) {
        PlayerManager.delete(id);
        loadPlayers();
        alert('プレイヤーを削除しました');
    }
}

function cancelEdit() {
    resetForm();
}

function resetForm() {
    editingPlayerId = null;
    document.getElementById('formTitle').textContent = '新規プレイヤー登録';
    document.getElementById('playerForm').reset();
    document.getElementById('saveBtn').textContent = '登録';
    
    ['lastName', 'firstName', 'gender', 'birthDate'].forEach(field => {
        document.getElementById(`${field}Error`).textContent = '';
    });
}

