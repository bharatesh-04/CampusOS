"use client";

import { Mic, MicOff, Send, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type ChatMessage = {
  role: "assistant" | "user";
  text: string;
  audioUrl?: string;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: {
    results: ArrayLike<{
      0: { transcript: string };
    }>;
  }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  onerror: ((event: { error: string; message?: string }) => void) | null;
};

function assistantResponse(text: string) {
  const lower = text.toLowerCase();
  if (lower.includes("attendance")) {
    return "I can summarize attendance records, flag shortages, or open a student’s attendance timeline.";
  }
  if (lower.includes("booking") || lower.includes("room")) {
    return "You can search availability, view conflicts, or create a room booking. Which room or time should I check?";
  }
  if (lower.includes("student") || lower.includes("profile")) {
    return "I can help find students, open Student 360, or summarize academic progress.";
  }
  if (lower.includes("timetable") || lower.includes("schedule")) {
    return "I can open the timetable, identify clashes, or prepare an auto-generation request.";
  }
  if (lower.includes("help") || lower.includes("hello")) {
    return "Hi! I can help with students, attendance, grades, room bookings, timetables, facilities, and reports.";
  }
  return "I understand. I can help navigate CampusOS and summarize this task once the AI backend is connected.";
}

export function AiAssistant() {
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(true);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Hi! I’m your CampusOS assistant. Ask me about bookings, students, attendance, or timetables.",
    },
  ]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const startingRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesRef.current?.scrollTo({
      top: messagesRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  useEffect(() => {
    const speechWindow = window as typeof window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Recognition = speechWindow.SpeechRecognition
      || speechWindow.webkitSpeechRecognition;
    if (!Recognition) return;

    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onstart = () => {
      startingRef.current = false;
      setListening(true);
    };
    recognition.onresult = (event) => {
      const finalText: string[] = [];
      for (let index = 0; index < event.results.length; index++) {
        const result = event.results[index];
        if (result?.[0]?.transcript) finalText.push(result[0].transcript);
      }
      if (finalText.length > 0) setInput(finalText.join(" ").trim());
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = (event) => {
      startingRef.current = false;
      setListening(false);
      const messages: Record<string, string> = {
        "not-allowed": "Microphone permission was denied. Allow microphone access in browser settings and try again.",
        "service-not-allowed": "Voice recognition is blocked by this browser or network policy.",
        "audio-capture": "No microphone was found or it could not be opened.",
        "no-speech": "No speech was detected. Tap the microphone and speak again.",
        network: "Voice recognition lost its network connection. Check the internet and try again.",
      };
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: event.error === "network"
            ? "Speech transcription is unavailable. I switched to local recording mode."
            : messages[event.error] || "Voice recognition stopped unexpectedly. Please try again.",
        },
      ]);
      if (event.error === "network") {
        void startLocalRecording();
      }
    };
    recognitionRef.current = recognition;

    return () => recognition.stop();
  }, []);

  function speak(text: string) {
    if (!speaking || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  }

  async function startLocalRecording() {
    if (!navigator.mediaDevices?.getUserMedia || !("MediaRecorder" in window)) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: "This browser cannot record microphone audio.",
        },
      ]);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recordingStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const audioUrl = URL.createObjectURL(blob);
        recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
        recordingStreamRef.current = null;
        mediaRecorderRef.current = null;
        setListening(false);
        setMessages((current) => [
          ...current,
          {
            role: "user",
            text: "Voice recording",
            audioUrl,
          },
          {
            role: "assistant",
            text: "Recording saved locally. Speech transcription can be enabled through a backend voice service.",
          },
        ]);
      };
      recorder.start();
      setListening(true);
    } catch {
      setListening(false);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: "Microphone permission was denied or unavailable.",
        },
      ]);
    }
  }

  function send(text = input) {
    const clean = text.trim();
    if (!clean) return;
    const response = assistantResponse(clean);
    setMessages((current) => [
      ...current,
      { role: "user", text: clean },
      { role: "assistant", text: response },
    ]);
    setInput("");
    speak(response);
  }

  async function toggleListening() {
    if (!recognitionRef.current) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: "Voice input is not supported by this browser. You can still type your request.",
        },
      ]);
      return;
    }
    if (listening) {
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
        setListening(false);
        return;
      }
      try {
        recognitionRef.current.stop();
      } catch {
        // The recognition session may already have ended.
      }
      setListening(false);
      return;
    }
    if (startingRef.current) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: "Microphone access requires a supported browser and a secure connection.",
        },
      ]);
      return;
    }

    try {
      startingRef.current = true;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      recognitionRef.current.start();
    } catch (error) {
      startingRef.current = false;
      setListening(false);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: "Microphone permission was denied or unavailable. Allow microphone access and try again.",
        },
      ]);
    }
  }

  return (
    <>
      {open && (
        <section className="ai-panel" role="dialog" aria-label="CampusOS AI assistant">
          <header className="ai-header">
            <div className="ai-title">
              <span className="ai-logo"><Sparkles size={17} /></span>
              <div>
                <strong>CampusOS AI</strong>
                <span>Assistant</span>
              </div>
            </div>
            <button className="icon-button" type="button" aria-label="Close AI assistant" onClick={() => setOpen(false)}>
              <X size={17} />
            </button>
          </header>
          <div className="ai-messages" ref={messagesRef} aria-live="polite">
            {messages.map((message, index) => (
              <div className={`ai-message ${message.role}`} key={`${message.role}-${index}`}>
                {message.text}
                {message.audioUrl && (
                  <audio className="ai-recording" controls src={message.audioUrl} />
                )}
              </div>
            ))}
          </div>
          <div className="ai-suggestions">
            <button type="button" onClick={() => send("Check room availability")}>Check rooms</button>
            <button type="button" onClick={() => send("Show timetable conflicts")}>Timetable clashes</button>
          </div>
          <form className="ai-compose" onSubmit={(event) => {
            event.preventDefault();
            send();
          }}>
            <button
              className={listening ? "ai-mic listening" : "ai-mic"}
              type="button"
              aria-label={listening ? "Stop voice input" : "Start voice input"}
              onClick={toggleListening}
            >
              {listening ? <MicOff size={17} /> : <Mic size={17} />}
            </button>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={listening ? "Listening…" : "Ask CampusOS…"}
              aria-label="Message CampusOS AI"
            />
            <button className="ai-send" type="submit" aria-label="Send message" disabled={!input.trim()}>
              <Send size={16} />
            </button>
          </form>
          <button
            className="ai-speech-toggle"
            type="button"
            aria-pressed={speaking}
            onClick={() => setSpeaking((value) => !value)}
          >
            Voice replies: {speaking ? "on" : "off"}
          </button>
        </section>
      )}
      <button
        className={open ? "ai-fab open" : "ai-fab"}
        type="button"
        aria-label={open ? "Close CampusOS AI" : "Open CampusOS AI"}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X size={21} /> : <Sparkles size={21} />}
      </button>
    </>
  );
}
