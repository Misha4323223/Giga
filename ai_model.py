import os
import logging
import torch
from transformers import GPT2LMHeadModel, GPT2Tokenizer
import threading
import time

class AIModelManager:
    def __init__(self):
        self.model = None
        self.tokenizer = None
        self.model_loaded = False
        self.loading = False
        self.model_name = "sberbank-ai/rugpt3medium_based_on_gpt2"
        
        # Запускаем загрузку модели в отдельном потоке
        self.load_thread = threading.Thread(target=self._load_model)
        self.load_thread.daemon = True
        self.load_thread.start()
    
    def _load_model(self):
        """Загрузка модели в отдельном потоке"""
        try:
            self.loading = True
            logging.info("Начинаем загрузку модели ruGPT3Medium...")
            
            # Загружаем токенизатор
            logging.info("Загружаем токенизатор...")
            self.tokenizer = GPT2Tokenizer.from_pretrained(
                self.model_name,
                pad_token='<pad>',
                eos_token='</s>',
                bos_token='<s>',
                unk_token='<unk>'
            )
            
            # Загружаем модель
            logging.info("Загружаем модель...")
            self.model = GPT2LMHeadModel.from_pretrained(
                self.model_name,
                torch_dtype=torch.float16 if torch.cuda.is_available() else torch.float32,
                low_cpu_mem_usage=True
            )
            
            # Переводим в режим оценки
            self.model.eval()
            
            # Перемещаем на GPU если доступен
            if torch.cuda.is_available():
                self.model = self.model.cuda()
                logging.info("Модель загружена на GPU")
            else:
                logging.info("Модель загружена на CPU")
            
            self.model_loaded = True
            self.loading = False
            
            logging.info("Модель ruGPT3Medium успешно загружена!")
            
        except Exception as e:
            logging.error(f"Ошибка при загрузке модели: {str(e)}")
            self.loading = False
            self.model_loaded = False
    
    def generate_response(self, user_message, chat_history=None):
        """Генерация ответа от модели"""
        if not self.model_loaded:
            if self.loading:
                return "Модель еще загружается, пожалуйста подождите..."
            else:
                return "Ошибка: модель не загружена. Попробуйте перезапустить приложение."
        
        try:
            # Подготавливаем контекст для генерации
            context = self._prepare_context(user_message, chat_history)
            
            # Токенизируем входной текст
            inputs = self.tokenizer.encode(context, return_tensors='pt')
            
            # Перемещаем на GPU если доступен
            if torch.cuda.is_available():
                inputs = inputs.cuda()
            
            # Генерируем ответ
            with torch.no_grad():
                outputs = self.model.generate(
                    inputs,
                    max_length=inputs.shape[1] + 100,  # Максимальная длина ответа
                    min_length=inputs.shape[1] + 10,   # Минимальная длина ответа
                    temperature=0.8,                    # Креативность
                    top_p=0.9,                         # Nucleus sampling
                    top_k=50,                          # Top-k sampling
                    no_repeat_ngram_size=3,            # Избегаем повторений
                    do_sample=True,                    # Включаем sampling
                    pad_token_id=self.tokenizer.pad_token_id,
                    eos_token_id=self.tokenizer.eos_token_id
                )
            
            # Декодируем ответ
            response = self.tokenizer.decode(outputs[0], skip_special_tokens=True)
            
            # Извлекаем только новую часть (ответ модели)
            response = response[len(context):].strip()
            
            # Очищаем ответ от артефактов
            response = self._clean_response(response)
            
            if not response:
                return "Извините, не удалось сгенерировать ответ. Попробуйте переформулировать вопрос."
            
            return response
            
        except Exception as e:
            logging.error(f"Ошибка при генерации ответа: {str(e)}")
            return "Произошла ошибка при генерации ответа. Попробуйте еще раз."
    
    def _prepare_context(self, user_message, chat_history=None):
        """Подготовка контекста для генерации"""
        context = ""
        
        # Добавляем последние несколько сообщений из истории для контекста
        if chat_history:
            # Берем последние 6 сообщений (3 пары вопрос-ответ)
            recent_history = chat_history[-6:] if len(chat_history) > 6 else chat_history
            
            for message in recent_history:
                if message['role'] == 'user':
                    context += f"Пользователь: {message['content']}\n"
                elif message['role'] == 'assistant':
                    context += f"Ассистент: {message['content']}\n"
        
        # Добавляем текущее сообщение пользователя
        context += f"Пользователь: {user_message}\nАссистент:"
        
        return context
    
    def _clean_response(self, response):
        """Очистка ответа от артефактов"""
        # Удаляем лишние символы и форматирование
        response = response.strip()
        
        # Если ответ содержит несколько предложений, берем только первые несколько
        sentences = response.split('.')
        if len(sentences) > 3:
            response = '. '.join(sentences[:3]) + '.'
        
        # Удаляем повторяющиеся фразы
        lines = response.split('\n')
        cleaned_lines = []
        for line in lines:
            line = line.strip()
            if line and line not in cleaned_lines:
                cleaned_lines.append(line)
        
        response = '\n'.join(cleaned_lines)
        
        # Ограничиваем длину ответа
        if len(response) > 500:
            response = response[:500] + "..."
        
        return response
    
    def get_model_status(self):
        """Получение статуса модели"""
        return {
            'loaded': self.model_loaded,
            'loading': self.loading,
            'model_name': self.model_name,
            'device': 'cuda' if torch.cuda.is_available() and self.model_loaded else 'cpu'
        }
