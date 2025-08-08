import os
import logging
from flask import Flask, render_template, request, jsonify, session
from werkzeug.middleware.proxy_fix import ProxyFix
from ai_model import AIModelManager

# Setup logging
logging.basicConfig(level=logging.DEBUG)

# Create Flask app
app = Flask(__name__)
app.secret_key = os.environ.get("SESSION_SECRET", "your-secret-key-here")
app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_host=1)

# Initialize AI model manager
ai_manager = AIModelManager()

@app.route('/')
def index():
    """Главная страница чата"""
    if 'chat_history' not in session:
        session['chat_history'] = []
    return render_template('chat.html')

@app.route('/api/chat', methods=['POST'])
def chat():
    """API endpoint для отправки сообщений в чат"""
    try:
        data = request.get_json()
        user_message = data.get('message', '').strip()
        
        if not user_message:
            return jsonify({'error': 'Сообщение не может быть пустым'}), 400
        
        # Получаем историю чата из сессии
        if 'chat_history' not in session:
            session['chat_history'] = []
        
        # Добавляем сообщение пользователя в историю
        session['chat_history'].append({
            'role': 'user',
            'content': user_message
        })
        
        # Генерируем ответ от AI
        ai_response = ai_manager.generate_response(user_message, session['chat_history'])
        
        # Добавляем ответ AI в историю
        session['chat_history'].append({
            'role': 'assistant',
            'content': ai_response
        })
        
        # Ограничиваем историю последними 20 сообщениями для экономии памяти
        if len(session['chat_history']) > 20:
            session['chat_history'] = session['chat_history'][-20:]
        
        session.modified = True
        
        return jsonify({
            'response': ai_response,
            'status': 'success'
        })
        
    except Exception as e:
        logging.error(f"Ошибка при обработке сообщения: {str(e)}")
        return jsonify({
            'error': 'Произошла ошибка при генерации ответа. Попробуйте еще раз.',
            'status': 'error'
        }), 500

@app.route('/api/clear', methods=['POST'])
def clear_chat():
    """Очистка истории чата"""
    session['chat_history'] = []
    session.modified = True
    return jsonify({'status': 'success', 'message': 'История чата очищена'})

@app.route('/api/history', methods=['GET'])
def get_history():
    """Получение истории чата"""
    history = session.get('chat_history', [])
    return jsonify({'history': history})

@app.route('/api/model_status', methods=['GET'])
def model_status():
    """Проверка статуса модели"""
    status = ai_manager.get_model_status()
    return jsonify(status)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
