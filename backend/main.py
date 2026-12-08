import os
import json
import urllib.request
import urllib.parse
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from supabase import create_client, Client
from openai import OpenAI

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
openai_client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY and OPENAI_API_KEY.startswith("sk-") else None

app = FastAPI(title="Trafic Travel API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class BookingCreate(BaseModel):
    schedule_id: str
    client_name: str
    client_contact: str
    seats_count: int = 1
    comment: str | None = None
    source: str = "site_form"

class ChatRequest(BaseModel):
    message: str

def send_telegram_notification(text: str):
    if not TELEGRAM_BOT_TOKEN or not TELEGRAM_CHAT_ID:
        return
    try:
        tg_host = "api.telegram.org"
        url = f"https://{tg_host}/bot{TELEGRAM_BOT_TOKEN}/sendMessage"
        data = urllib.parse.urlencode({
            "chat_id": TELEGRAM_CHAT_ID,
            "text": text,
            "parse_mode": "HTML"
        }).encode("utf-8")
        req = urllib.request.Request(url, data=data)
        urllib.request.urlopen(req, timeout=5)
    except Exception as e:
        print(f"Ошибка отправки в Telegram: {e}")

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "supabase_connected": bool(SUPABASE_URL and SUPABASE_KEY),
        "openai_connected": bool(openai_client)
    }

@app.get("/api/tours")
def get_tours():
    res = supabase.table("tours").select("*, schedules(*)").eq("is_active", True).execute()
    return res.data

@app.post("/api/bookings")
def create_booking(booking: BookingCreate):
    schedule = supabase.table("schedules").select("*, tours(title)").eq("id", booking.schedule_id).single().execute()
    if not schedule.data:
        raise HTTPException(status_code=404, detail="Выезд не найден")
    
    available = schedule.data["total_seats"] - schedule.data["booked_seats"]
    if booking.seats_count > available:
        raise HTTPException(status_code=400, detail=f"Осталось всего {available} мест")

    new_booking = supabase.table("bookings").insert(booking.model_dump()).execute()
    
    new_booked = schedule.data["booked_seats"] + booking.seats_count
    new_status = "full" if new_booked >= schedule.data["total_seats"] else "open"
    supabase.table("schedules").update({"booked_seats": new_booked, "status": new_status}).eq("id", booking.schedule_id).execute()

    tour_title = schedule.data.get("tours", {}).get("title", "Неизвестный маршрут")
    start_date = schedule.data.get("start_date", "")
    msg = (
        f"🚐 <b>Новая бронь на сайте!</b>\n\n"
        f"🗺 <b>Маршрут:</b> {tour_title}\n"
        f"📅 <b>Дата:</b> {start_date}\n"
        f"👤 <b>Имя:</b> {booking.client_name}\n"
        f"📞 <b>Контакт:</b> {booking.client_contact}\n"
        f"💺 <b>Мест:</b> {booking.seats_count}\n"
        f"📊 <b>Занято:</b> {new_booked} из {schedule.data['total_seats']}"
    )
    send_telegram_notification(msg)

    return {"status": "success", "booking": new_booking.data[0]}

@app.post("/api/chat")
def chat_with_agent(req: ChatRequest):
    if not openai_client:
        return {"reply": "AI-консультант скоро подключится (нужно добавить ключ OpenAI в настройки сервера)."}
    
    try:
        tours = supabase.table("tours").select("title, duration, price, short_description, schedules(id, start_date, total_seats, booked_seats, status)").eq("is_active", True).execute().data
        kb = supabase.table("knowledge_base").select("topic, content").execute().data

        system_prompt = f"""Ты дружелюбный AI-консультант авторских путешествий по Испании на комфортном микроавтобусе Renault Trafic (группы до 7 человек).
Актуальные маршруты и расписание: {json.dumps(tours, ensure_ascii=False)}
База знаний о поездках и авто: {json.dumps(kb, ensure_ascii=False)}
Отвечай кратко, тепло и по делу. Помогай выбрать дату и маршрут."""

        response = openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": req.message}
            ]
        )
        return {"reply": response.choices[0].message.content}
    except Exception as e:
        print(f"Ошибка в /api/chat: {e}")
        return {"reply": f"Временная техническая заминка при обращении к AI: {str(e)}"}

