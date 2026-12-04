# Контекст проекта: Trafic Travel

## 1. Среда и расположение
- Устройство: MacBook Air M4 (macOS), IDE: Google Antigravity
- Папка проекта: ~/Desktop/My Learning/trafic-travel
- Стек: Next.js (frontend, порт 3000) + Python 3.14 & FastAPI (backend, порт 8000) + Supabase + OpenAI API (gpt-4o-mini)

## 2. База данных (Supabase)
- URL: https://supabase.co
- Таблицы: tours, schedules, bookings, knowledge_base

## 3. Текущий прогресс
- backend/main.py: FastAPI (GET /health, GET /api/tours, POST /api/bookings, POST /api/chat)
- frontend/src/app/page.tsx: главная страница с Hero-блоком, каталогом, расписанием, формой бронирования и чатом AI-гида

## 4. Следующие шаги
1. Добавить реальные контакты (телефон, Telegram, Instagram) и фото Renault Trafic.
2. Подключить OpenAI Function Calling для записи броней прямо из диалога с AI.
3. Настроить уведомления о новых заявках в Telegram-бот.
4. Создать закрытую админ-панель /admin.
