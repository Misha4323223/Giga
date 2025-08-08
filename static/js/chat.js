// Chat application JavaScript
class ChatApp {
    constructor() {
        this.messageInput = document.getElementById('messageInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.chatMessages = document.getElementById('chatMessages');
        this.chatForm = document.getElementById('chatForm');
        this.loadingIndicator = document.getElementById('loadingIndicator');
        this.newChatBtn = document.getElementById('newChatBtn');
        this.clearChatBtn = document.getElementById('clearChatBtn');
        this.modelStatus = document.getElementById('modelStatus');
        this.sidebarToggle = document.getElementById('sidebarToggle');
        this.sidebarOverlay = document.getElementById('sidebarOverlay');
        this.sidebar = document.querySelector('.sidebar');
        
        this.isLoading = false;
        this.messageHistory = [];
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.checkModelStatus();
        this.loadChatHistory();
        
        // Проверяем статус модели каждые 5 секунд
        setInterval(() => this.checkModelStatus(), 5000);
        
        // Фокус на поле ввода
        this.messageInput.focus();
    }
    
    setupEventListeners() {
        // Отправка сообщения
        this.chatForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.sendMessage();
        });
        
        // Включение/отключение кнопки отправки
        this.messageInput.addEventListener('input', () => {
            const hasText = this.messageInput.value.trim().length > 0;
            this.sendBtn.disabled = !hasText || this.isLoading;
        });
        
        // Новый чат
        this.newChatBtn.addEventListener('click', () => {
            this.clearChat();
        });
        
        // Очистка чата
        this.clearChatBtn.addEventListener('click', () => {
            this.clearChat();
        });
        
        // Переключение сайдбара на мобильных устройствах
        if (this.sidebarToggle) {
            this.sidebarToggle.addEventListener('click', () => {
                this.toggleSidebar();
            });
        }
        
        if (this.sidebarOverlay) {
            this.sidebarOverlay.addEventListener('click', () => {
                this.toggleSidebar();
            });
        }
        
        // Закрытие сайдбара при клике на основной контент
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768 && 
                !this.sidebar.contains(e.target) && 
                !this.sidebarToggle.contains(e.target)) {
                this.closeSidebar();
            }
        });
        
        // Обработка изменения размера окна
        window.addEventListener('resize', () => {
            if (window.innerWidth > 768) {
                this.closeSidebar();
            }
        });
        
        // Автоматическое изменение высоты поля ввода
        this.messageInput.addEventListener('input', () => {
            this.autoResizeTextarea();
        });
        
        // Отправка по Ctrl+Enter
        this.messageInput.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'Enter') {
                e.preventDefault();
                this.sendMessage();
            }
        });
    }
    
    async sendMessage() {
        const message = this.messageInput.value.trim();
        
        if (!message || this.isLoading) {
            return;
        }
        
        // Добавляем сообщение пользователя
        this.addMessage(message, 'user');
        
        // Очищаем поле ввода
        this.messageInput.value = '';
        this.sendBtn.disabled = true;
        
        // Показываем индикатор загрузки
        this.showLoading();
        
        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ message: message })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                // Добавляем ответ бота
                this.addMessage(data.response, 'bot');
            } else {
                // Обработка ошибки
                this.addMessage(
                    data.error || 'Произошла ошибка при обработке сообщения.',
                    'bot',
                    'error'
                );
            }
        } catch (error) {
            console.error('Ошибка при отправке сообщения:', error);
            this.addMessage(
                'Ошибка соединения. Проверьте подключение к серверу.',
                'bot',
                'error'
            );
        } finally {
            this.hideLoading();
        }
    }
    
    addMessage(content, sender, type = 'normal') {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        
        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'message-avatar';
        avatarDiv.innerHTML = sender === 'user' 
            ? '<i class="fas fa-user"></i>' 
            : '<i class="fas fa-robot"></i>';
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        
        const bubbleDiv = document.createElement('div');
        bubbleDiv.className = `message-bubble ${type === 'error' ? 'error' : ''}`;
        
        // Обработка форматирования текста
        bubbleDiv.innerHTML = this.formatMessage(content);
        
        const timeDiv = document.createElement('div');
        timeDiv.className = 'message-time';
        timeDiv.textContent = this.formatTime(new Date());
        
        contentDiv.appendChild(bubbleDiv);
        contentDiv.appendChild(timeDiv);
        
        messageDiv.appendChild(avatarDiv);
        messageDiv.appendChild(contentDiv);
        
        // Удаляем приветственное сообщение если это первое сообщение пользователя
        if (sender === 'user' && this.messageHistory.length === 0) {
            const welcomeMessage = this.chatMessages.querySelector('.message');
            if (welcomeMessage) {
                welcomeMessage.remove();
            }
        }
        
        this.chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
        
        // Добавляем в историю
        this.messageHistory.push({ content, sender, timestamp: new Date() });
        
        // Анимация появления
        setTimeout(() => {
            messageDiv.style.opacity = '1';
        }, 10);
    }
    
    formatMessage(content) {
        // Простое форматирование текста
        return content
            .replace(/\n/g, '<br>')
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`(.*?)`/g, '<code>$1</code>');
    }
    
    formatTime(date) {
        return date.toLocaleTimeString('ru-RU', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    }
    
    showLoading() {
        this.isLoading = true;
        this.loadingIndicator.style.display = 'block';
        this.sendBtn.disabled = true;
        this.scrollToBottom();
    }
    
    hideLoading() {
        this.isLoading = false;
        this.loadingIndicator.style.display = 'none';
        this.sendBtn.disabled = this.messageInput.value.trim().length === 0;
        this.messageInput.focus();
    }
    
    scrollToBottom() {
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }
    
    async clearChat() {
        try {
            const response = await fetch('/api/clear', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            });
            
            if (response.ok) {
                // Очищаем интерфейс
                this.chatMessages.innerHTML = `
                    <div class="message bot-message">
                        <div class="message-avatar">
                            <i class="fas fa-robot"></i>
                        </div>
                        <div class="message-content">
                            <div class="message-bubble">
                                Чат очищен. Начните новый разговор!
                            </div>
                            <div class="message-time">
                                ${this.formatTime(new Date())}
                            </div>
                        </div>
                    </div>
                `;
                
                this.messageHistory = [];
                this.messageInput.focus();
            }
        } catch (error) {
            console.error('Ошибка при очистке чата:', error);
        }
    }
    
    async loadChatHistory() {
        try {
            const response = await fetch('/api/history');
            const data = await response.json();
            
            if (response.ok && data.history.length > 0) {
                // Очищаем приветственное сообщение
                this.chatMessages.innerHTML = '';
                
                // Загружаем историю
                data.history.forEach(message => {
                    this.addMessage(
                        message.content,
                        message.role === 'user' ? 'user' : 'bot'
                    );
                });
            }
        } catch (error) {
            console.error('Ошибка при загрузке истории:', error);
        }
    }
    
    async checkModelStatus() {
        try {
            const response = await fetch('/api/model_status');
            const data = await response.json();
            
            this.updateModelStatus(data);
        } catch (error) {
            console.error('Ошибка при проверке статуса модели:', error);
            this.updateModelStatus({
                loaded: false,
                loading: false,
                error: true
            });
        }
    }
    
    updateModelStatus(status) {
        const statusEl = this.modelStatus;
        const icon = statusEl.querySelector('i');
        const text = statusEl.querySelector('span');
        
        // Удаляем все классы статуса
        statusEl.classList.remove('loading', 'ready', 'error');
        
        if (status.loading) {
            statusEl.classList.add('loading');
            icon.className = 'fas fa-circle text-warning';
            text.textContent = 'Загружается...';
        } else if (status.loaded) {
            statusEl.classList.add('ready');
            icon.className = 'fas fa-circle text-success';
            text.textContent = 'Готов';
        } else {
            statusEl.classList.add('error');
            icon.className = 'fas fa-circle text-danger';
            text.textContent = 'Ошибка';
        }
    }
    
    toggleSidebar() {
        if (window.innerWidth <= 768) {
            this.sidebar.classList.toggle('show');
            this.sidebarOverlay.classList.toggle('show');
        }
    }
    
    closeSidebar() {
        if (window.innerWidth <= 768) {
            this.sidebar.classList.remove('show');
            this.sidebarOverlay.classList.remove('show');
        }
    }
    
    autoResizeTextarea() {
        const textarea = this.messageInput;
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
    }
}

// Инициализация приложения
document.addEventListener('DOMContentLoaded', () => {
    new ChatApp();
});

// Дополнительные утилиты
function showNotification(message, type = 'info') {
    // Простое уведомление (можно заменить на более продвинутое)
    const notification = document.createElement('div');
    notification.className = `alert alert-${type} position-fixed`;
    notification.style.cssText = `
        top: 20px;
        right: 20px;
        z-index: 9999;
        min-width: 300px;
        animation: slideInRight 0.3s ease;
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 5000);
}

// Обработка ошибок JavaScript
window.addEventListener('error', (e) => {
    console.error('JavaScript ошибка:', e.error);
});

// Обработка необработанных промисов
window.addEventListener('unhandledrejection', (e) => {
    console.error('Необработанная ошибка промиса:', e.reason);
});
