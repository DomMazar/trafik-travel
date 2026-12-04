import os
import json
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

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
openai_client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY and OPENAI_API_KEY.startswith("sk-") else None

app = FastAPI(title="Trafic Travel API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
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

@app.get("/health")
def health_check():
    return {"status": "ok", "supabase_connected": bool(SUPABASE_URL)}

@app.get("/api/tours")
def get_tours():
    res = supabase.table("tours").select("*, schedules(*)").eq("is_active", True).execute()
    return res.data

@app.post("/api/bookings")
def create_booking(booking: BookingCreate):
    schedule = supabase.table("schedules").select("*").eq("id", booking.schedule_id).single().execute()
    if not schedule.data:
        raise HTTPException(status_code=404, detail="Выезд не найден")
    
    available = schedule.data["total_seats"] - schedule.data["booked_seats"]
    if booking.seats_count > available:
        raise HTTPException(status_code=400, detail=f"Осталось всего {available} мест")

    new_booking = supabase.table("bookings").insert(booking.model_dump()).execute()
    
    new_booked = schedule.data["booked_seats"] + booking.seats_count
    new_status = "full" if new_booked >= schedule.data["total_seats"] else "open"
    supabase.table("schedules").update({"booked_seats": new_booked, "status": new_status}).eq("id", booking.schedule_id).execute()

    return {"status": "success", "booking": new_booking.data[0]}

@app.post("/api/chat")
def chat_with_agent(req: ChatRequest):
    if not openai_client:
        return {"reply": "AI-консультант скоро подключится (нужно добавить ключ OpenAI в backend/.env)."}
    
    tours = supabase.table("tours").select("title, duration, price, short_description, schedules(id, start_date, total_seats, booked_seats, status)").eq("is_active", True).execute().data
    kb = supabase.table("knowledge_base").select("topic, content").execute().data

    system_prompt = f"""Ты дружелюбный AI-консультант авторских путешествий на комфортном микроавтобусе Renault Trafic.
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
