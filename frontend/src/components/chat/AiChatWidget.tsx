import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MessageCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { ApiError } from '../../api/tv2';
import { AiChatMessage, sendAiChat } from '../../api/ai';

type DisplayMessage = AiChatMessage & { id: number; suggestions?: string[]; includeInHistory?: boolean; action?: 'tournaments' | null };

const QUICK_QUESTIONS = [
  'Giá sân & sân trống?',
  'HLV nào còn trống?',
  'Chi nhánh & giờ mở cửa?',
  'Bảng giá thuê vợt Pickleball?',
  'Quy định đặt sân & giữ chỗ?',
  'Giải đấu đang mở?',
];

export const AiChatWidget: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    if (open && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [open, messages, sending]);

  useEffect(() => {
    if (open && !sending && window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus();
  }, [open, sending]);

  const submit = async (value: string) => {
    const message = value.trim();
    if (!message || sending || message.length > 1000) return;
    const history = messages.filter(item => item.includeInHistory !== false).slice(-20)
      .map(({ role, content }) => ({ role, content: content.slice(0, 2000) }));
    setMessages(current => [...current, { id: nextId.current++, role: 'user', content: message }]);
    setDraft('');
    setSending(true);
    try {
      const response = await sendAiChat(message, history);
      setMessages(current => [...current, {
        id: nextId.current++, role: 'assistant', content: response.reply, action: response.action, suggestions: response.suggestions,
      }]);
    } catch (error) {
      setMessages(current => [...current, {
        id: nextId.current++, role: 'assistant',
        content: error instanceof ApiError && error.status === 429
          ? 'Bạn chờ khoảng một phút rồi gửi lại nhé.'
          : 'Mình chưa kết nối được. Bạn thử gửi lại nhé.',
        includeInHistory: false, suggestions: [message],
      }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-[60]">
      {open && (
        <section
          aria-label="Trợ lý AI CourtLine"
          className="mb-3 flex h-[min(calc(100dvh-110px),560px)] w-[min(calc(100vw-24px),380px)] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-elevated"
        >
          <header className="flex items-center justify-between bg-[#0B4F3A] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15">
                <Sparkles size={19} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold">CourtLine Assistant</h2>
                <p className="text-xs text-white/75">Tư vấn sân & lịch chơi</p>
              </div>
            </div>
            {!!messages.length && <button type="button" disabled={sending} aria-label="Trò chuyện mới" title="Trò chuyện mới"
              onClick={() => {setMessages([]); setDraft(''); inputRef.current?.focus();}}
              className="ml-auto rounded-full p-2 hover:bg-white/15 disabled:opacity-50"><RotateCcw size={16}/></button>}
            <button type="button" onClick={() => setOpen(false)} aria-label="Đóng chat"
              className="rounded-full p-2 hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-white">
              <X size={18} />
            </button>
          </header>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-[#F7FAF8] p-3.5" aria-live="polite">
            {!messages.length && (
              <>
                <div className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white p-3 text-sm text-ink shadow-sm">
                  Bạn muốn chơi ở đâu, lúc mấy giờ? Mình có thể xem sân trống, giá và lịch HLV giúp bạn.
                </div>
                <div className="space-y-2 pt-1">
                  {QUICK_QUESTIONS.map(question => (
                    <button key={question} type="button" onClick={() => void submit(question)}
                      className="block w-full rounded-xl border border-[#D5E5DC] bg-white px-3 py-2 text-left text-xs font-medium text-[#0B4F3A] hover:bg-[#EAF3EE] focus:outline-none focus:ring-2 focus:ring-[#0B4F3A]">
                      {question}
                    </button>
                  ))}
                </div>
              </>
            )}
            {messages.map((item, index) => (
              <div key={item.id} className={item.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={item.role === 'user'
                  ? 'max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-[#0B4F3A] px-3 py-2.5 text-sm text-white'
                  : 'max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-white px-3 py-2.5 text-sm text-ink shadow-sm'}>
                  <span className="break-words">{item.content}</span>
                  {item.action === 'tournaments' && <Link to="/tournaments" onClick={() => setOpen(false)}
                    className="mt-2 flex items-center gap-1 font-semibold text-brand hover:underline">
                    Xem giải đấu <ArrowUpRight size={15}/>
                  </Link>}
                  {index === messages.length - 1 && item.role === 'assistant' && !!item.suggestions?.length && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.suggestions.map(suggestion => (
                        <button key={suggestion} type="button" onClick={() => void submit(suggestion)}
                          className="rounded-full border border-[#D5E5DC] px-2.5 py-1 text-[11px] text-[#0B4F3A] hover:bg-[#EAF3EE]">
                          {item.includeInHistory === false ? 'Gửi lại' : suggestion}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <p role="status" className="text-xs text-ink-secondary">Đang trả lời...</p>
            )}
          </div>

          <form onSubmit={event => { event.preventDefault(); void submit(draft); }}
            className="flex items-center gap-2 border-t border-line bg-white p-3">
            <label htmlFor="courtline-ai-message" className="sr-only">Tin nhắn cho trợ lý AI</label>
            <input ref={inputRef} id="courtline-ai-message" value={draft} onChange={event => setDraft(event.target.value)}
              maxLength={1000} placeholder="Nhập câu hỏi của bạn..." disabled={sending}
              className="min-w-0 flex-1 rounded-full border border-line bg-[#F7FAF8] px-4 py-2.5 text-sm outline-none focus:border-[#0B4F3A] focus:ring-1 focus:ring-[#0B4F3A]" />
            <button type="submit" disabled={!draft.trim() || sending}
              aria-label="Gửi tin nhắn"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#0B4F3A] text-white hover:bg-[#083D2D] disabled:cursor-not-allowed disabled:opacity-50">
              <Send size={17} />
            </button>
          </form>
        </section>
      )}
      <button type="button" onClick={() => setOpen(value => !value)}
        aria-label={open ? 'Đóng trợ lý AI CourtLine' : 'Mở trợ lý AI CourtLine'}
        aria-expanded={open}
        className="ml-auto grid h-14 w-14 place-items-center rounded-full bg-[#0B4F3A] text-white shadow-elevated transition hover:scale-105 hover:bg-[#083D2D] focus:outline-none focus:ring-4 focus:ring-[#0B4F3A]/25">
        {open ? <X size={23} /> : <MessageCircle size={24} />}
      </button>
    </div>
  );
};
