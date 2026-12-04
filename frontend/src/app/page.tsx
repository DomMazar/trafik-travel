"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

// Базовый адрес FastAPI-бэкенда из .env.local (или localhost:8000 по умолчанию)
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Описание одного выезда (расписания) для конкретного тура
interface Schedule {
  id: string;
  start_date: string;
  end_date: string;
  total_seats: number;
  booked_seats: number;
  status?: string;
}

// Описание маршрута (тура) из базы данных
interface Tour {
  id: string;
  title: string;
  description?: string;
  short_description?: string;
  duration: string;
  price: number;
  cover_image?: string;
  schedules: Schedule[];
}

// Сообщение в окне чата с AI-консультантом
interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

export default function Home() {
  // Состояния списка туров и формы бронирования
  const [tours, setTours] = useState<Tour[]>([]);
  const [selectedSchedule, setSelectedSchedule] = useState<string>("");
  const [clientName, setClientName] = useState<string>("");
  const [clientContact, setClientContact] = useState<string>("");
  const [seatsCount, setSeatsCount] = useState<number>(1);
  const [bookingMsg, setBookingMsg] = useState<string>("");

  // Состояния виджета AI-чата
  const [chatOpen, setChatOpen] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Привет! Помогу подобрать маршрут и даты путешествия на Renault Trafic. О чём хотите спросить?",
    },
  ]);
  const [chatInput, setChatInput] = useState<string>("");

  // Запрашиваем актуальные туры и даты выездов с бэкенда
  const requestTours = async (): Promise<Tour[] | null> => {
    try {
      const res = await fetch(`${API_URL}/api/tours`);
      if (!res.ok) {
        throw new Error("Не удалось загрузить маршруты");
      }
      return (await res.json()) as Tour[];
    } catch (error) {
      console.error("Ошибка загрузки туров:", error);
      return null;
    }
  };

  // Применяем загруженные туры к состоянию и выбираем первый выезд по умолчанию
  const applyToursData = (data: Tour[] | null) => {
    if (!data) return;
    setTours(data);
    const firstSchedule = data.flatMap((t) => t.schedules || [])[0];
    if (firstSchedule) {
      setSelectedSchedule((prev) => prev || firstSchedule.id);
    }
  };

  useEffect(() => {
    let active = true;
    requestTours().then((data) => {
      if (active) {
        applyToursData(data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Отправка формы бронирования места в микроавтобусе
  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingMsg("");

    try {
      const res = await fetch(`${API_URL}/api/bookings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schedule_id: selectedSchedule,
          client_name: clientName,
          client_contact: clientContact,
          seats_count: seatsCount,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setBookingMsg(data.detail || "Ошибка при бронировании");
        return;
      }

      setBookingMsg("Заявка принята! Мы скоро свяжемся с вами.");
      setClientName("");
      setClientContact("");
      setSeatsCount(1);
      applyToursData(await requestTours());
    } catch {
      setBookingMsg("Не удалось связаться с сервером. Проверьте, запущен ли backend.");
    }
  };

  // Отправка вопроса AI-консультанту
  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;

    setMessages((prev) => [...prev, { role: "user", text }]);
    setChatInput("");

    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: data.reply || "Ответ не получен." },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Ошибка подключения к AI-консультанту." },
      ]);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Верхний блок (Hero) с главным фото автомобиля и кнопками навигации */}
      <header className="border-b border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950">
        <div className="max-w-6xl mx-auto px-4 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          <div className="text-center lg:text-left space-y-6">
            <p className="text-sm uppercase tracking-widest text-amber-400 font-semibold">
              Шагаем Вместе
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">
              Авторские путешествия на Renault Trafic
            </h1>
            <p className="max-w-xl mx-auto lg:mx-0 text-slate-400 text-base sm:text-lg">
              Небольшие группы до 7 человек, продуманные маршруты и комфортный микроавтобус.
            </p>
            <div className="flex flex-col sm:flex-row justify-center lg:justify-start gap-3 sm:gap-4 pt-2">
              <a
                href="#tours"
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-6 py-3 rounded-xl transition text-center"
              >
                Смотреть маршруты
              </a>
              <a
                href="#booking"
                className="border border-slate-700 hover:border-slate-500 px-6 py-3 rounded-xl font-semibold transition text-center"
              >
                Забронировать место
              </a>
            </div>
          </div>

          <div className="relative w-full aspect-[4/3] sm:aspect-square max-h-[440px] mx-auto rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-900">
            <Image
              src="/images/trafik-1.jpg"
              alt="Микроавтобус Renault Trafic — вид спереди"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover object-center"
            />
            <div className="absolute bottom-3 left-3 bg-slate-950/80 backdrop-blur-sm border border-slate-700/80 text-xs sm:text-sm px-3 py-1.5 rounded-full text-slate-100">
              Renault Trafic · до 7 мест
            </div>
          </div>
        </div>
      </header>

      <main id="tours" className="max-w-6xl mx-auto py-16 px-4 space-y-16">
        <section>
          <h2 className="text-3xl font-bold mb-8">Ближайшие маршруты и календарь</h2>
          <div className="grid md:grid-cols-2 gap-8">
            {tours.map((tour) => (
              <div
                key={tour.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col"
              >
                {tour.cover_image && (
                  // Используем обычный img, чтобы работали любые внешние ссылки из базы
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={tour.cover_image}
                    alt={tour.title}
                    className="h-60 w-full object-cover"
                  />
                )}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-6">
                  <div>
                    <div className="flex justify-between items-center text-sm text-amber-400 mb-2">
                      <span>{tour.duration}</span>
                      <span className="font-bold text-lg">{tour.price} ₴</span>
                    </div>
                    <h3 className="text-2xl font-bold mb-2">{tour.title}</h3>
                    <p className="text-slate-400 text-sm">
                      {tour.description || tour.short_description}
                    </p>
                  </div>

                  <div className="space-y-2 border-t border-slate-800 pt-4">
                    <p className="text-xs uppercase tracking-wider text-slate-400">
                      Даты выездов:
                    </p>
                    {tour.schedules?.map((sch) => {
                      const free = sch.total_seats - sch.booked_seats;
                      return (
                        <div
                          key={sch.id}
                          className="flex justify-between items-center bg-slate-800/60 px-3 py-2 rounded-lg text-sm"
                        >
                          <span>
                            📅 {sch.start_date} — {sch.end_date}
                          </span>
                          <span className={free > 0 ? "text-emerald-400" : "text-rose-400"}>
                            {free > 0
                              ? `Свободно: ${free} из ${sch.total_seats}`
                              : "Мест нет"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Карточка автомобиля с дополнительным фото */}
        <section
          id="vehicle"
          className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2"
        >
          <div className="relative w-full aspect-[4/3] md:aspect-auto md:min-h-[360px] bg-slate-800">
            <Image
              src="/images/trafik-2.jpg"
              alt="Микроавтобус Renault Trafic — вид сзади"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover object-center"
            />
          </div>
          <div className="p-6 sm:p-8 flex flex-col justify-center space-y-5">
            <div>
              <p className="text-xs uppercase tracking-widest text-amber-400 font-semibold mb-2">
                Наш транспорт
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold">
                Комфортный Renault Trafic
              </h2>
            </div>
            <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
              Путешествуем в мини-группах без спешки и больших туристических автобусов.
              Удобные кресла, просторный багажник для чемоданов и снаряжения, а также
              возможность заезжать на самые живописные локации.
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-300">
              <li className="bg-slate-800/70 px-3 py-2 rounded-lg">🚐 До 7 пассажиров</li>
              <li className="bg-slate-800/70 px-3 py-2 rounded-lg">🧳 Большой багажник</li>
              <li className="bg-slate-800/70 px-3 py-2 rounded-lg">❄️ Кондиционер в салоне</li>
              <li className="bg-slate-800/70 px-3 py-2 rounded-lg">🔌 Зарядка для гаджетов</li>
            </ul>
            <div>
              <a
                href="#booking"
                className="inline-block bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-5 py-2.5 rounded-xl transition text-sm"
              >
                Выбрать место
              </a>
            </div>
          </div>
        </section>

        <section
          id="booking"
          className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-xl mx-auto"
        >
          <h2 className="text-2xl font-bold mb-6">Забронировать место в Renault Trafic</h2>
          <form onSubmit={handleBooking} className="space-y-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Выберите дату поездки</label>
              <select
                value={selectedSchedule}
                onChange={(e) => setSelectedSchedule(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5"
                required
              >
                {tours.flatMap((t) =>
                  (t.schedules || []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {t.title} ({s.start_date})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Ваше имя</label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Александр"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Телефон или Telegram</label>
              <input
                type="text"
                required
                value={clientContact}
                onChange={(e) => setClientContact(e.target.value)}
                placeholder="+380... или @username"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Количество мест</label>
              <input
                type="number"
                min={1}
                max={7}
                value={seatsCount}
                onChange={(e) => setSeatsCount(Number(e.target.value))}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold py-3 rounded-xl transition"
            >
              Забронировать
            </button>
            {bookingMsg && (
              <p className="text-center text-sm text-emerald-400 pt-2">{bookingMsg}</p>
            )}
          </form>
        </section>
      </main>

      {/* Всплывающий виджет AI-консультанта */}
      <div className="fixed bottom-6 right-6 z-50">
        {chatOpen ? (
          <div className="w-80 sm:w-96 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="bg-amber-500 text-slate-950 px-4 py-3 font-semibold flex justify-between items-center">
              <span>AI-консультант поездки</span>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="text-lg font-bold"
              >
                ✕
              </button>
            </div>
            <div className="p-4 h-72 overflow-y-auto space-y-3 text-sm">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl max-w-[85%] ${
                    m.role === "user"
                      ? "bg-amber-500 text-slate-950 ml-auto"
                      : "bg-slate-800 text-slate-100"
                  }`}
                >
                  {m.text}
                </div>
              ))}
            </div>
            <form onSubmit={sendMessage} className="p-3 border-t border-slate-800 flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Спросите о туре..."
                className="flex-1 bg-slate-800 rounded-xl px-3 py-2 text-sm focus:outline-none"
              />
              <button
                type="submit"
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-3.5 py-2 rounded-xl transition"
              >
                ➤
              </button>
            </form>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-5 py-3.5 rounded-full shadow-xl transition"
          >
            💬 Вопрос AI-гиду
          </button>
        )}
      </div>
    </div>
  );
}
