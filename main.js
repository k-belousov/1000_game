// Глобальные переменные
let gameState = {
    players: [],
    currentRound: 1,
    gameMode: 'medium',
    currentPlayerIndex: 0,
    selectedCards: [],
    selectedMarriages: [],
    marriages: {},
    totalPoints: 120,
    gameHistory: [],
    targetScore: 1000,
    rules: {
        marriages: true,
        penalties: false,
        barrel: false,
        selfdump: false,
        aceMarriage: false
    },
    barrelAttempts: {},
    boltCount: {},
    consecutiveJacks: {},
    roundCompleted: false
};

let currentPlayerId = null;
let gameSettings = null;

// Константы игры
const CARD_VALUES = {
    'A': 11, '10': 10, 'K': 4, 'Q': 3, 'J': 2, '9': 0
};

const MARRIAGE_VALUES = {
    'hearts': 100,
    'diamonds': 80,
    'clubs': 60,
    'spades': 40
};

// Инициализация приложения
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM loaded, initializing game...');
    loadGameSettings();
    initializeGame();
    setupEventListeners();
    
    const particlesCanvas = document.getElementById('particles-canvas');
    if (particlesCanvas && typeof p5 !== 'undefined') {
        initializeParticles();
    }
});

// Загрузка настроек игры
function loadGameSettings() {
    const savedSettings = localStorage.getItem('gameSettings');
    console.log('Loading game settings:', savedSettings);
    
    if (savedSettings) {
        try {
            gameSettings = JSON.parse(savedSettings);
            console.log('Parsed game settings:', gameSettings);
            
            if (!gameSettings.players || gameSettings.players.length === 0) {
                console.error('No players found in settings');
                window.location.href = 'setup.html';
                return;
            }
            
            gameState.players = gameSettings.players.map(player => ({
                ...player,
                score: 0,
                marriages: [],
                tricks: 0,
                mistakes: 0,
                surrenders: 0,
                barrels: 0,
                bolts: 0
            }));
            
            gameState.gameMode = gameSettings.mode || 'medium';
            gameState.targetScore = gameSettings.targetScore || 1000;
            gameState.rules = gameSettings.rules || {
                marriages: true,
                penalties: false,
                barrel: false,
                selfdump: false,
                aceMarriage: false
            };
            
            gameState.players.forEach(player => {
                gameState.barrelAttempts[player.id] = 0;
                gameState.boltCount[player.id] = 0;
                gameState.consecutiveJacks[player.id] = 0;
            });
            
            console.log('Game state initialized:', gameState);
        } catch (error) {
            console.error('Error parsing game settings:', error);
            window.location.href = 'setup.html';
        }
    } else {
        console.error('No game settings found');
        window.location.href = 'setup.html';
    }
}

// Настройка обработчиков событий
function setupEventListeners() {
    // Навигация
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', function() {
            const page = this.dataset.page;
            
            if (page === 'statistics') {
                window.location.href = 'statistics.html';
            } else if (page === 'rules') {
                window.location.href = 'rules.html';
            } else if (page === 'export') {
                window.location.href = 'export.html';
            }
        });
    });
}

// Инициализация игры
function initializeGame() {
    updateDisplay();
    renderPlayers();
    
    if (gameState.players.length > 0) {
        showNotification(`Игра началась! Цель: ${gameState.targetScore} очков`);
    }
}

// Создание карточки игрока
function createPlayerCard(player, index) {
    const card = document.createElement('div');
    card.className = `player-card ${index === gameState.currentPlayerIndex ? 'active' : ''}`;
    card.onclick = () => selectPlayer(player.id);
    
    const marriagesHtml = player.marriages.map(suit => {
        const suitSymbol = getSuitSymbol(suit);
        return `<div class="marriage-suit ${suit}">${suitSymbol}</div>`;
    }).join('');
    
    card.innerHTML = `
        <div class="player-header">
            <div class="player-name" style="color: ${player.color}">${player.name}</div>
            <div class="player-score">${player.score}</div>
        </div>
        <div class="player-stats">
            <div class="stat-item">
                <div class="stat-value">${player.tricks}</div>
                <div class="stat-label">Взятки</div>
            </div>
            <div class="stat-item">
                <div class="stat-value">${player.marriages.length}</div>
                <div class="stat-label">Марьяжи</div>
            </div>
            <div class="stat-item">
                <div class="stat-value">${player.mistakes}</div>
                <div class="stat-label">Ошибки</div>
            </div>
            <div class="stat-item">
                <div class="stat-value">${player.bolts}</div>
                <div class="stat-label">Болты</div>
            </div>
        </div>
        <div class="marriages">
            ${marriagesHtml || '<div style="opacity: 0.5;">Нет марьяжей</div>'}
        </div>
        <div class="player-actions">
            <button class="action-btn" onclick="event.stopPropagation(); openCardSelection('${player.id}')">Выбрать карты</button>
            <button class="action-btn" onclick="event.stopPropagation(); surrenderPlayer('${player.id}')">Сдаться</button>
            <button class="action-btn" onclick="event.stopPropagation(); addPenalty('${player.id}')">Штраф</button>
        </div>
        ${gameState.rules.barrel && player.score >= 880 ? '<div class="barrel-indicator">🛢️ Бочка!</div>' : ''}
    `;
    
    return card;
}

// Получение символа масти
function getSuitSymbol(suit) {
    const symbols = {
        'hearts': '♥',
        'diamonds': '♦',
        'clubs': '♣',
        'spades': '♠'
    };
    return symbols[suit] || '';
}

// Отображение игроков
function renderPlayers() {
    const playersContainer = document.getElementById('playersContainer');
    
    if (!playersContainer) {
        console.error('Players container not found');
        return;
    }
    
    playersContainer.innerHTML = '';

    if (!gameState.players || gameState.players.length === 0) {
        playersContainer.innerHTML = '<div style="text-align: center; opacity: 0.6; padding: 2rem;">Нет игроков. <a href="setup.html" style="color: #d4af37;">Начать новую игру</a></div>';
        return;
    }

    gameState.players.forEach((player, index) => {
        const playerCard = createPlayerCard(player, index);
        playersContainer.appendChild(playerCard);
        
        anime({
            targets: playerCard,
            scale: [0.8, 1],
            opacity: [0, 1],
            delay: index * 100,
            duration: 400,
            easing: 'easeOutQuart'
        });
    });
}

// Обновление отображения
function updateDisplay() {
    const currentRoundEl = document.getElementById('currentRound');
    if (currentRoundEl) {
        currentRoundEl.textContent = gameState.currentRound;
    }

    const totalPointsEl = document.getElementById('totalPoints');
    if (totalPointsEl) {
        totalPointsEl.textContent = gameState.totalPoints;
    }

    const gameModeEl = document.getElementById('gameMode');
    if (gameModeEl) {
        const modeNames = {
            easy: 'Простой',
            medium: 'Средний',
            hard: 'Сложный',
            custom: 'Кастомный'
        };
        gameModeEl.textContent = modeNames[gameState.gameMode] || 'Средний';
    }
}

// Открытие выбора карт
function openCardSelection(playerId) {
    currentPlayerId = playerId;
    const player = gameState.players.find(p => p.id === playerId);
    
    if (!player) {
        console.error('Player not found:', playerId);
        return;
    }
    
    const playerNameEl = document.getElementById('currentPlayerName');
    if (playerNameEl) {
        playerNameEl.textContent = player.name;
    }
    
    generateCardDeck();
    resetCardSelection();
    addMarriageSection();
    
    openModal('selectCardsModal');
}

// Добавление секции марьяжей
function addMarriageSection() {
    const modalContent = document.querySelector('#selectCardsModal .modal-content');
    
    if (!modalContent) return;
    
    const existingMarriageSection = document.getElementById('marriageSection');
    if (existingMarriageSection) {
        existingMarriageSection.remove();
    }
    
    const marriageSection = document.createElement('div');
    marriageSection.id = 'marriageSection';
    marriageSection.className = 'form-group';
    marriageSection.innerHTML = `
        <label class="form-label">Выберите марьяжи:</label>
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.5rem; margin-bottom: 1rem;">
            <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
                <input type="checkbox" class="marriage-checkbox" data-marriage="hearts">
                <span style="color: #dc143c;">♥ Червы (100)</span>
            </label>
            <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
                <input type="checkbox" class="marriage-checkbox" data-marriage="diamonds">
                <span style="color: #dc143c;">♦ Бубны (80)</span>
            </label>
            <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
                <input type="checkbox" class="marriage-checkbox" data-marriage="clubs">
                <span>♣ Трефы (60)</span>
            </label>
            <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
                <input type="checkbox" class="marriage-checkbox" data-marriage="spades">
                <span>♠ Пики (40)</span>
            </label>
        </div>
        ${gameState.rules.aceMarriage ? `
        <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer; margin-bottom: 1rem;">
            <input type="checkbox" id="aceMarriageCheckbox">
            <span style="color: #d4af37; font-weight: 600;">Тузовый марьяж (+200)</span>
        </label>
        ` : ''}
    `;
    
    const cardDeck = document.getElementById('cardDeck').parentElement;
    cardDeck.parentElement.insertBefore(marriageSection, cardDeck.nextSibling);
}

// Генерация колоды карт
function generateCardDeck() {
    const deck = document.getElementById('cardDeck');
    
    if (!deck) return;
    
    deck.innerHTML = '';
    
    const ranks = ['9', '10', 'J', 'Q', 'K', 'A'];
    const suits = ['♠', '♥', '♦', '♣'];
    
    suits.forEach(suit => {
        ranks.forEach(rank => {
            const card = document.createElement('div');
            card.className = `card ${suit === '♥' || suit === '♦' ? 'red' : 'black'}`;
            card.innerHTML = `<div style="font-size: 1.5rem;">${rank}${suit}</div>`;
            card.onclick = () => toggleCardSelection(card, rank, suit);
            deck.appendChild(card);
        });
    });
}

// Переключение выбора карты
function toggleCardSelection(cardElement, rank, suit) {
    const cardValue = CARD_VALUES[rank] || 0;
    const cardData = { rank, suit, value: cardValue };
    
    if (cardElement.classList.contains('selected')) {
        cardElement.classList.remove('selected');
        gameState.selectedCards = gameState.selectedCards.filter(
            card => !(card.rank === rank && card.suit === suit)
        );
    } else {
        cardElement.classList.add('selected');
        gameState.selectedCards.push(cardData);
    }
    
    updateCardSelectionDisplay();
}

// Обновление отображения выбранных карт
function updateCardSelectionDisplay() {
    const selectedCountEl = document.getElementById('selectedCount');
    const selectedSumEl = document.getElementById('selectedSum');
    const roundedScoreEl = document.getElementById('roundedScore');
    
    if (!selectedCountEl || !selectedSumEl || !roundedScoreEl) return;
    
    const cardSum = gameState.selectedCards.reduce((total, card) => total + card.value, 0);
    const roundedScore = Math.round(cardSum / 5) * 5;
    
    selectedCountEl.textContent = gameState.selectedCards.length;
    selectedSumEl.textContent = cardSum;
    roundedScoreEl.textContent = roundedScore;
}

// Сброс выбора карт
function resetCardSelection() {
    gameState.selectedCards = [];
    updateCardSelectionDisplay();
}

function clearCardSelection() {
    resetCardSelection();
    const cards = document.querySelectorAll('.card.selected');
    cards.forEach(card => card.classList.remove('selected'));
}

// Получение выбранных марьяжей
function getSelectedMarriages() {
    const marriages = [];
    document.querySelectorAll('.marriage-checkbox:checked').forEach(checkbox => {
        marriages.push(checkbox.dataset.marriage);
    });
    
    const aceCheckbox = document.getElementById('aceMarriageCheckbox');
    if (aceCheckbox && aceCheckbox.checked) {
        marriages.push('ace');
    }
    
    return marriages;
}

function clearMarriages() {
    document.querySelectorAll('.marriage-checkbox').forEach(checkbox => {
        checkbox.checked = false;
    });
    const aceCheckbox = document.getElementById('aceMarriageCheckbox');
    if (aceCheckbox) aceCheckbox.checked = false;
}

// Подтверждение выбора карт
function confirmCardSelection() {
    if (gameState.selectedCards.length === 0 && getSelectedMarriages().length === 0) {
        showNotification('Выберите карты или марьяж!');
        return;
    }
    
    const player = gameState.players.find(p => p.id === currentPlayerId);
    const selectedMarriages = getSelectedMarriages();
    
    let totalScore = 0;
    
    if (gameState.selectedCards.length > 0) {
        const cardSum = gameState.selectedCards.reduce((total, card) => total + card.value, 0);
        const roundedScore = Math.round(cardSum / 5) * 5;
        totalScore += roundedScore;
    }
    
    let marriageScore = 0;
    selectedMarriages.forEach(marriage => {
        if (marriage === 'ace') {
            marriageScore += 200;
            showNotification('Тузовый марьяж! +200 очков');
        } else {
            marriageScore += MARRIAGE_VALUES[marriage];
            showNotification(`Марьяж в ${marriage}! +${MARRIAGE_VALUES[marriage]} очков`);
            player.marriages.push(marriage);
        }
    });
    
    totalScore += marriageScore;
    
    player.score += totalScore;
    player.tricks += gameState.selectedCards.length;
    
    if (gameState.selectedCards.length === 0) {
        player.bolts++;
        gameState.boltCount[player.id]++;
        showNotification(`Болт! ${player.name} не взял ни одной карты`);
        
        if (gameState.boltCount[player.id] >= 3) {
            player.score -= 120;
            gameState.boltCount[player.id] = 0;
            showNotification(`3 болта подряд! -120 очков для ${player.name}`);
        }
    } else {
        gameState.boltCount[player.id] = 0;
    }
    
    if (gameState.rules.barrel && player.score >= 880 && !gameState.barrelAttempts[player.id]) {
        gameState.barrelAttempts[player.id] = 3;
        showBarrelModal(player.name);
    }
    
    if (player.score >= gameState.targetScore) {
        showWinModal(player.name);
    }
    
    closeModal('selectCardsModal');
    renderPlayers();
    updateDisplay();
    
    showNotification(`${player.name} набрал ${totalScore} очков`);
    nextPlayer();
}

// Модальное окно бочки
function showBarrelModal(playerName) {
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title">🛢️ Бочка!</h2>
            </div>
            <div style="text-align: center; padding: 2rem;">
                <h3 style="color: #d4af37; margin-bottom: 1rem;">${playerName} попал в бочку!</h3>
                <p>У вас есть 3 попытки набрать 120 очков</p>
                <p>Неудача = -120 очков</p>
                <button class="control-btn btn-primary" onclick="closeBarrelModal()" style="margin-top: 1rem;">Понятно</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

function closeBarrelModal() {
    const modal = document.querySelector('.modal:last-child');
    if (modal) {
        document.body.removeChild(modal);
    }
}

// Модальное окно победы
function showWinModal(playerName) {
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title">🏆 Победа!</h2>
            </div>
            <div style="text-align: center; padding: 2rem;">
                <h3 style="color: #d4af37; margin-bottom: 1rem;">${playerName} победил!</h3>
                <p>Поздравляем с достижением ${gameState.targetScore} очков!</p>
                <div style="display: flex; gap: 1rem; justify-content: center; margin-top: 2rem;">
                    <button class="control-btn btn-primary" onclick="newGame()">Новая игра</button>
                    <button class="control-btn btn-secondary" onclick="window.location.href='statistics.html'">Статистика</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

// Сдаться
function surrenderPlayer(playerId) {
    const player = gameState.players.find(p => p.id === playerId);
    player.surrenders++;
    player.score -= 120;
    
    gameState.players.forEach(p => {
        if (p.id !== playerId) {
            p.score += 60;
        }
    });
    
    showNotification(`${player.name} сдался! -120 очков`);
    renderPlayers();
    updateDisplay();
    endRound();
}

// Добавить штраф
function addPenalty(playerId) {
    const player = gameState.players.find(p => p.id === playerId);
    player.mistakes++;
    player.score -= 120;
    
    showNotification(`Штраф для ${player.name}! -120 очков`);
    renderPlayers();
    updateDisplay();
}

// Завершение раунда
function endRound() {
    gameState.roundCompleted = true;
    gameState.currentRound++;
    
    gameState.players.forEach(player => {
        player.marriages = [];
    });
    
    updateDisplay();
    renderPlayers();
    showNotification(`Раунд ${gameState.currentRound - 1} завершен!`);
}

// Следующий игрок
function nextPlayer() {
    gameState.currentPlayerIndex = (gameState.currentPlayerIndex + 1) % gameState.players.length;
    renderPlayers();
}

// Выбор игрока
function selectPlayer(playerId) {
    currentPlayerId = playerId;
    gameState.currentPlayerIndex = gameState.players.findIndex(p => p.id === playerId);
    renderPlayers();
}

// Новый раунд
function newRound() {
    if (!gameState.roundCompleted) {
        if (!confirm('Раунд еще не завершен. Начать новый раунд?')) {
            return;
        }
    }
    
    gameState.currentRound++;
    gameState.roundCompleted = false;
    gameState.currentPlayerIndex = 0;
    
    gameState.players.forEach(player => {
        player.marriages = [];
    });
    
    updateDisplay();
    renderPlayers();
    showNotification(`Раунд ${gameState.currentRound} начался!`);
}

// Сохранение игры
function saveGame() {
    const savedGames = JSON.parse(localStorage.getItem('thousandGames') || '[]');
    
    const gameData = {
        id: `game_${Date.now()}`,
        date: new Date().toISOString(),
        players: gameState.players.map(p => p.name),
        gameSettings: gameSettings,
        gameState: {
            currentRound: gameState.currentRound,
            players: gameState.players
        }
    };
    
    savedGames.push(gameData);
    localStorage.setItem('thousandGames', JSON.stringify(savedGames));
    
    showNotification('Игра сохранена!');
}

// Новая игра
function newGame() {
    localStorage.removeItem('gameSettings');
    window.location.href = 'setup.html';
}

// Показать уведомление
function showNotification(message) {
    const notification = document.getElementById('notification');
    if (!notification) {
        console.log(message);
        return;
    }
    
    notification.textContent = message;
    notification.classList.add('show');
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

// Модальные окна
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        
        anime({
            targets: modal.querySelector('.modal-content'),
            scale: [0.8, 1],
            opacity: [0, 1],
            duration: 300,
            easing: 'easeOutQuart'
        });
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        anime({
            targets: modal.querySelector('.modal-content'),
            scale: [1, 0.8],
            opacity: [1, 0],
            duration: 200,
            easing: 'easeInQuart',
            complete: function() {
                modal.classList.remove('active');
            }
        });
    }
}

function addPlayer() {
    window.location.href = 'setup.html';
}

// Инициализация частиц
function initializeParticles() {
    const canvas = document.getElementById('particles-canvas');
    if (!canvas) return;
    
    new p5((p) => {
        let particles = [];
        
        p.setup = function() {
            p.createCanvas(p.windowWidth, p.windowHeight).parent('particles-canvas');
            
            for (let i = 0; i < 50; i++) {
                particles.push({
                    x: p.random(p.width),
                    y: p.random(p.height),
                    vx: p.random(-0.5, 0.5),
                    vy: p.random(-0.5, 0.5),
                    size: p.random(2, 5)
                });
            }
        };
        
        p.draw = function() {
            p.clear();
            p.noStroke();
            p.fill(212, 175, 55, 100);
            
            particles.forEach(particle => {
                p.ellipse(particle.x, particle.y, particle.size);
                
                particle.x += particle.vx;
                particle.y += particle.vy;
                
                if (particle.x < 0 || particle.x > p.width) particle.vx *= -1;
                if (particle.y < 0 || particle.y > p.height) particle.vy *= -1;
            });
        };
        
        p.windowResized = function() {
            p.resizeCanvas(p.windowWidth, p.windowHeight);
        };
    });
}

// Глобальные функции
window.openModal = openModal;
window.closeModal = closeModal;
window.addPlayer = addPlayer;
window.selectPlayer = selectPlayer;
window.newRound = newRound;
window.saveGame = saveGame;
window.surrenderPlayer = surrenderPlayer;
window.addPenalty = addPenalty;
window.openCardSelection = openCardSelection;
window.clearCardSelection = clearCardSelection;
window.confirmCardSelection = confirmCardSelection;
window.clearMarriages = clearMarriages;
window.newGame = newGame;