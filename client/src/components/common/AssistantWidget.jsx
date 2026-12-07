import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  X,
  Send,
  Sparkles,
  Bot,
  RotateCcw,
  ChevronRight,
  ExternalLink,
  CreditCard,
  CalendarCheck,
  Wrench,
  BedDouble,
  Building2,
  Clock,
  ShieldCheck,
  UserCheck,
  HelpCircle,
  Minimize2,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

// Knowledge base responses and recommended navigation links
const KNOWLEDGE_BASE = [
  {
    keywords: ["rent", "pay", "payment", "invoice", "bill", "due", "razorpay", "upi", "card", "receipt"],
    roles: ["all"],
    title: "Rent Invoices & Payments",
    reply: (userRole) => {
      if (userRole === "warden" || userRole === "staff") {
        return "As a Warden, you can view all customer payments, verified transactions, and record manual cash payments directly on the Warden Payments page.";
      }
      if (userRole === "owner") {
        return "As an Owner, you can view total collected rent, outstanding balances, overdue bills, and individual invoices across all your PG properties.";
      }
      return "You can pay your monthly rent securely via Razorpay (UPI, GPay, PhonePe, Cards, NetBanking). Once paid, your digital rent invoice is marked as PAID immediately and you can download your receipt.";
    },
    action: (userRole) => {
      if (userRole === "warden" || userRole === "staff") {
        return { label: "View Payments & Cash Entry", path: "/warden/payments", icon: CreditCard };
      }
      if (userRole === "owner") {
        return { label: "View Rent Invoices", path: "/owner/invoices", icon: CreditCard };
      }
      return { label: "Pay Rent / View Invoices", path: "/customer/invoices", icon: CreditCard };
    },
  },
  {
    keywords: ["attendance", "present", "absent", "leave", "check in", "checkin", "roll call", "mark"],
    roles: ["all"],
    title: "Daily Attendance & Check-In",
    reply: (userRole) => {
      if (userRole === "warden" || userRole === "staff") {
        return "On the Warden Attendance Sheet & Dashboard, you can mark residents as Present 🟢, Absent 🔴, On Leave 🟡, or Late 🟣 with 1 click, or batch mark all residents in bulk.";
      }
      if (userRole === "owner") {
        return "Owners have full visibility into daily attendance rates, absentees, and leave requests recorded across every PG property.";
      }
      return "You can confirm your daily hostel presence directly from your Home Dashboard using the '✋ I am Present' 1-click check-in button, or submit leave dates and reasons to the warden.";
    },
    action: (userRole) => {
      if (userRole === "warden" || userRole === "staff") {
        return { label: "Open Attendance Register", path: "/warden/attendance", icon: CalendarCheck };
      }
      if (userRole === "owner") {
        return { label: "Check Attendance Stats", path: "/owner/attendance", icon: CalendarCheck };
      }
      return { label: "Daily Attendance Check-In", path: "/customer/home", icon: CalendarCheck };
    },
  },
  {
    keywords: ["complaint", "issue", "maintenance", "repair", "plumbing", "wifi", "electrical", "cleaning", "tap", "ac"],
    roles: ["all"],
    title: "Complaints & Maintenance Requests",
    reply: (userRole) => {
      if (userRole === "warden" || userRole === "staff" || userRole === "owner") {
        return "Track and manage facility complaints in real-time. You can assign technicians, update resolution status (In Progress, Resolved), and log repair notes.";
      }
      return "Got a facility problem? You can log a ticket for electrical, plumbing, AC, cleaning, or internet issues. The warden and property manager will be notified instantly.";
    },
    action: (userRole) => {
      if (userRole === "warden" || userRole === "staff") {
        return { label: "Open Complaints Desk", path: "/warden/complaints", icon: Wrench };
      }
      if (userRole === "owner") {
        return { label: "View Complaints", path: "/owner/complaints", icon: Wrench };
      }
      return { label: "Raise Maintenance Request", path: "/customer/complaints", icon: Wrench };
    },
  },
  {
    keywords: ["room", "bed", "occupancy", "vacant", "sharing", "floor", "allocated", "capacity", "allocation"],
    roles: ["all"],
    title: "Rooms & Bed Allocations",
    reply: (userRole) => {
      if (userRole === "warden" || userRole === "staff") {
        return "You can see the visual room-by-room grid showing which beds are occupied, resident contact details (name and phone), and available vacant slots.";
      }
      if (userRole === "owner") {
        return "Create rooms, set sharing types (single, double, triple), configure rent amounts, and track live occupancy rate across all hostels.";
      }
      return "Your allocated room number, bed ID, and PG property name are displayed on your Home and Profile pages.";
    },
    action: (userRole) => {
      if (userRole === "warden" || userRole === "staff") {
        return { label: "View Rooms & Bed Grid", path: "/warden/rooms", icon: BedDouble };
      }
      if (userRole === "owner") {
        return { label: "Manage Rooms & Beds", path: "/owner/rooms", icon: BedDouble };
      }
      return { label: "View My Room Details", path: "/customer/profile", icon: BedDouble };
    },
  },
  {
    keywords: ["curfew", "rule", "gate", "timing", "night out", "late entry", "visitor", "food", "mess"],
    roles: ["all"],
    title: "Hostel Rules & Curfew Timings",
    reply: () => {
      return "Standard Hostel Guidelines:\n• 🚪 Main Gate Curfew: Closes at 10:30 PM daily. Please notify the warden in advance for late returns or night-outs.\n• 🍽️ Food Timings: Breakfast: 7:30 - 9:30 AM | Lunch: 12:30 - 2:30 PM | Dinner: 7:30 - 9:30 PM.\n• 👥 Visitors: Allowed in common lobby areas from 9:00 AM to 7:00 PM with warden registration.\n• 🔇 Quiet Hours: 11:00 PM to 6:00 AM.";
    },
    action: () => null,
  },
  {
    keywords: ["wifi", "internet", "facility", "laundry", "washing machine", "drinking water", "ro", "gym"],
    roles: ["all"],
    title: "Hostel Amenities & Facilities",
    reply: () => {
      return "Amenities available at the hostel:\n• 📶 High-speed fiber Wi-Fi in all rooms and floors (Contact warden desk for SSID & password).\n• 💧 24/7 RO purified drinking water on every floor.\n• 🧺 Automatic washing machines in the laundry area.\n• 🧹 Daily housekeeping and room cleaning.\n• 📹 24/7 CCTV security and biometric monitoring.";
    },
    action: () => null,
  },
  {
    keywords: ["warden", "owner", "contact", "phone", "help", "emergency", "support", "admin", "security"],
    roles: ["all"],
    title: "Emergency & Support Contacts",
    reply: () => {
      return "Need immediate assistance?\n• 🛡️ Warden Desk: Available on-site on Ground Floor (Available 24/7 for urgent help).\n• 🚨 Medical / Emergency: Contact local emergency services (112 / 108) or alert the warden immediately.\n• 🏢 Property Administration: Reach out through your portal complaints or speak to staff during desk hours.";
    },
    action: (userRole) => {
      if (userRole === "customer" || userRole === "tenant") {
        return { label: "Contact / Raise Complaint", path: "/customer/complaints", icon: Wrench };
      }
      return null;
    },
  },
  {
    keywords: ["onboard", "new customer", "add tenant", "new tenant", "register tenant", "deposit"],
    roles: ["owner", "warden", "staff"],
    title: "Tenant Onboarding",
    reply: () => {
      return "You can onboard a new customer with a 1-step transaction. Provide their name, email, phone, select PG property, room & vacant bed, set monthly rent & deposit, and an account will be created automatically with their first bill.";
    },
    action: (userRole) => {
      const path = userRole === "owner" ? "/owner/onboard" : "/warden/onboard";
      return { label: "Onboard New Customer", path, icon: UserCheck };
    },
  },
];

// Quick suggestions based on role
const ROLE_SUGGESTIONS = {
  customer: [
    { label: "💳 How to pay rent?", query: "How do I pay my monthly rent?" },
    { label: "✋ Attendance check-in", query: "How do I check in for daily attendance?" },
    { label: "🔧 Report maintenance issue", query: "How do I raise a complaint for maintenance?" },
    { label: "📋 Curfew & gate timings", query: "What are the hostel curfew rules and timings?" },
    { label: "📶 Wi-Fi & Amenities", query: "What amenities and Wi-Fi facilities are provided?" },
  ],
  warden: [
    { label: "📝 Mark daily attendance", query: "How do I take daily roll-call attendance?" },
    { label: "🛏️ Occupied & vacant beds", query: "How do I check occupied and vacant beds room-wise?" },
    { label: "💵 Record cash payment", query: "How do I record cash payments from residents?" },
    { label: "🚨 Review complaints", query: "How do I view and update customer complaints?" },
    { label: "➕ Onboard customer", query: "How do I onboard a new customer to a room?" },
  ],
  owner: [
    { label: "🏢 Add PG property / room", query: "How do I create a new property and add rooms?" },
    { label: "➕ Onboard new tenant", query: "How do I onboard a new tenant?" },
    { label: "🧾 Generate invoices", query: "How do monthly rent invoices work?" },
    { label: "📊 Check occupancy stats", query: "Where do I see total beds and occupancy rate?" },
  ],
  guest: [
    { label: "🌟 About this application", query: "What can I do on this PG portal?" },
    { label: "📋 Hostel rules & timings", query: "What are the PG rules and timings?" },
    { label: "💳 Payment methods", query: "What payment methods are supported?" },
  ],
};

export function AssistantWidget() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showTooltip, setShowTooltip] = useState(true);
  const messagesEndRef = useRef(null);

  const userRole = user?.role || "guest";
  const userName = user?.name || "Friend";

  // Auto-scroll to bottom of messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isTyping, isOpen]);

  // Initial greeting when opened the first time
  useEffect(() => {
    if (messages.length === 0) {
      let welcomeText = "";
      if (userRole === "warden" || userRole === "staff") {
        welcomeText = `Hello Warden **${userName}**! 🛡️\nI am your **Warden Desk Assistant**. Need assistance taking attendance, checking room & bed allocations, or reviewing resident requests?`;
      } else if (userRole === "owner") {
        welcomeText = `Welcome **${userName}**! 🏢\nI am your **PG Operations Assistant**. I can help you manage hostels, rooms & beds, billing invoices, and tenant onboarding.`;
      } else if (userRole === "customer" || userRole === "tenant") {
        welcomeText = `Hi **${userName}**! 👋\nI am your **PG Resident Assistant**. Ask me anything about monthly rent payments, daily attendance check-in, maintenance complaints, or hostel curfew rules!`;
      } else {
        welcomeText = `Welcome to the PG & Hostel Portal! 🌟\nI am your virtual assistant. Feel free to ask about our hostels, rooms, rules, or login assistance!`;
      }

      setMessages([
        {
          id: "welcome-1",
          sender: "bot",
          text: welcomeText,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          action: null,
        },
      ]);
    }
  }, [userRole, userName, messages.length]);

  // Hide tooltip after 8 seconds
  useEffect(() => {
    const timer = setTimeout(() => setShowTooltip(false), 8000);
    return () => clearTimeout(timer);
  }, []);

  const handleSendMessage = (textToSend) => {
    const query = (textToSend || inputText).trim();
    if (!query) return;

    // Add user message
    const userMsg = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setIsTyping(true);

    // Simulate intelligent response matching
    setTimeout(() => {
      const lowerQuery = query.toLowerCase();

      // Find matching knowledge base entry
      let bestMatch = null;
      let highestScore = 0;

      for (const entry of KNOWLEDGE_BASE) {
        let score = 0;
        for (const kw of entry.keywords) {
          if (lowerQuery.includes(kw)) {
            score += 1;
          }
        }
        if (score > highestScore) {
          highestScore = score;
          bestMatch = entry;
        }
      }

      let replyText = "";
      let actionObj = null;

      if (bestMatch && highestScore > 0) {
        replyText = bestMatch.reply(userRole);
        actionObj = bestMatch.action ? bestMatch.action(userRole) : null;
      } else {
        // Fallback response with helpful default navigation
        replyText = `I understand you're asking about "${query}". Here are a few helpful resources you can use in the application:`;
        if (userRole === "customer" || userRole === "tenant") {
          actionObj = { label: "Go to Resident Home", path: "/customer/home", icon: HelpCircle };
        } else if (userRole === "warden" || userRole === "staff") {
          actionObj = { label: "Go to Warden Desk", path: "/warden/dashboard", icon: HelpCircle };
        } else if (userRole === "owner") {
          actionObj = { label: "Go to Owner Dashboard", path: "/owner/dashboard", icon: HelpCircle };
        }
      }

      const botMsg = {
        id: `bot-${Date.now()}`,
        sender: "bot",
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        action: actionObj,
      };

      setMessages((prev) => [...prev, botMsg]);
      setIsTyping(false);
    }, 450);
  };

  const handleClearChat = () => {
    setMessages([]);
  };

  const handleActionClick = (path) => {
    if (path) {
      navigate(path);
      // On mobile screens, close the modal so user can see destination page
      if (window.innerWidth < 640) {
        setIsOpen(false);
      }
    }
  };

  const currentSuggestions =
    ROLE_SUGGESTIONS[userRole] || ROLE_SUGGESTIONS.customer || ROLE_SUGGESTIONS.guest;

  return (
    <>
      {/* ========================================================
          1. FLOATING CIRCLE EMOJI BUTTON (Right Corner)
          ======================================================== */}
      <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3">
        {/* Floating Tooltip Pill (dismissible) */}
        {!isOpen && showTooltip && (
          <div
            onClick={() => {
              setIsOpen(true);
              setShowTooltip(false);
            }}
            className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-xl text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer hover:scale-105 transition-all duration-200 animate-bounce"
          >
            <span className="text-base">🤖</span>
            <span>Need Help? Tap PG Assistant!</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowTooltip(false);
              }}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 ml-1"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Circular Action Button */}
        <button
          type="button"
          onClick={() => {
            setIsOpen(!isOpen);
            setShowTooltip(false);
          }}
          aria-label="Open Assistant Support"
          title="Open PG Assistant Support"
          className={`relative group w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 cursor-pointer transform hover:scale-110 active:scale-95 ${
            isOpen
              ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 rotate-90"
              : "bg-gradient-to-tr from-amber-600 via-amber-500 to-orange-500 text-white shadow-amber-500/30 hover:shadow-amber-500/50"
          }`}
        >
          {isOpen ? (
            <X className="w-6 h-6 transition-transform duration-300" />
          ) : (
            <span className="text-2xl select-none transition-transform duration-300 group-hover:scale-110">
              🤖
            </span>
          )}

          {/* Active Status Pulse Dot */}
          {!isOpen && (
            <span className="absolute top-0 right-0 flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 border-2 border-white dark:border-slate-900"></span>
            </span>
          )}
        </button>
      </div>

      {/* ========================================================
          2. ASSISTANT SUPPORT WINDOW / POPOVER
          ======================================================== */}
      {isOpen && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[420px] h-[560px] max-h-[85vh] rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xl shadow-slate-900/20 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200">
          {/* Header */}
          <div className="p-4 bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 text-white flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-xl shadow-inner border border-white/30">
                🤖
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-extrabold text-sm tracking-tight text-white">
                    PG Smart Assistant
                  </h3>
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase bg-emerald-400 text-slate-950">
                    Live
                  </span>
                </div>
                <p className="text-[11px] text-amber-100 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  Instant App Help & Guidance
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClearChat}
                title="Restart conversation"
                className="p-1.5 rounded-xl hover:bg-white/20 text-white/90 transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Minimize Assistant"
                className="p-1.5 rounded-xl hover:bg-white/20 text-white/90 transition cursor-pointer"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Chat Messages Body */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3.5 text-xs">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                {msg.sender === "bot" && (
                  <div className="w-7 h-7 rounded-full bg-amber-500/10 dark:bg-amber-400/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 text-sm mt-0.5">
                    🤖
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl p-3.5 space-y-2 shadow-2xs ${
                    msg.sender === "user"
                      ? "bg-amber-600 text-white rounded-br-xs font-medium"
                      : "bg-slate-100/90 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 rounded-bl-xs border border-slate-200/60 dark:border-slate-750"
                  }`}
                >
                  {/* Message Prose */}
                  <div className="whitespace-pre-line leading-relaxed text-xs">
                    {msg.text}
                  </div>

                  {/* 1-Click Navigation Action Button */}
                  {msg.action && (
                    <button
                      type="button"
                      onClick={() => handleActionClick(msg.action.path)}
                      className="w-full mt-2 inline-flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 font-bold border border-amber-200 dark:border-amber-900/50 hover:bg-amber-50 dark:hover:bg-slate-850 shadow-2xs transition cursor-pointer group"
                    >
                      <span className="flex items-center gap-1.5 text-[11px]">
                        {msg.action.icon && <msg.action.icon className="w-3.5 h-3.5" />}
                        {msg.action.label}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 transform group-hover:translate-x-0.5 transition" />
                    </button>
                  )}

                  <span
                    className={`block text-[9px] font-semibold text-right ${
                      msg.sender === "user" ? "text-amber-200" : "text-slate-400"
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                </div>
              </div>
            ))}

            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex gap-2 items-center text-slate-400 text-xs italic">
                <div className="w-7 h-7 rounded-full bg-amber-500/10 flex items-center justify-center text-sm">
                  🤖
                </div>
                <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 rounded-bl-xs flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse delay-150"></span>
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse delay-300"></span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions Chips */}
          <div className="px-3.5 py-2 bg-slate-50/80 dark:bg-slate-850/60 border-t border-slate-200/60 dark:border-slate-800 overflow-x-auto scrollbar-none flex items-center gap-1.5 shrink-0">
            {currentSuggestions.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(item.query)}
                className="whitespace-nowrap px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 hover:border-amber-500 text-[11px] font-bold text-slate-700 dark:text-slate-200 shadow-2xs transition cursor-pointer hover:bg-amber-50/50 dark:hover:bg-slate-750"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask about rent, attendance, rooms, wifi..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500 border border-transparent dark:border-slate-750"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="w-9 h-9 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:hover:bg-amber-600 text-white flex items-center justify-center shadow-xs transition cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}

export default AssistantWidget;
