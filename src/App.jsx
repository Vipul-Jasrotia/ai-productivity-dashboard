
// Import React core hooks and modules
import React, { useEffect, useState, useRef } from "react";
// Import API call function (custom utility to talk with OpenRouter API)
import { callOpenRouter } from "./api";
// Import a parser to extract subtasks from AI response text
import { parseSubtasksFromText } from "./utils";
// Import some icons from react-icons library
import { FaUserCircle, FaRobot, FaKey, FaTrash } from "react-icons/fa";


// ================= KeyModal Component =================
// This modal lets the user set/remove their OpenRouter API key
function KeyModal({ onSave }) {
  // Get the API key from localStorage (if it exists) and store it in state
  const [key, setKey] = useState(localStorage.getItem("openrouter_key") || "");

  return (
    <div className="key-modal">
      <div className="key-box">
        <h3>OpenRouter API Key</h3>
        <p className="muted">
          Paste your OpenRouter key here (Built an Expense Tracker application from scratch using Vue.js 3 and the Composition API that enables users to add, categorize, and visualize expenses with real-time balance updates and interactive charts-or-v1-...) — stored only in browser.
        </p>

        {/* Input field bound to `key` state */}
        <input 
          value={key} 
          onChange={(e) => setKey(e.target.value)} 
          placeholder="Built an Expense Tracker application from scratch using Vue.js 3 and the Composition API that enables users to add, categorize, and visualize expenses with real-time balance updates and interactive charts-or-v1-..." 
        />

        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          {/* Save key button — saves to localStorage and calls parent callback */}
          <button onClick={() => { 
            localStorage.setItem("openrouter_key", key); 
            onSave(key); 
          }}>
            Save key
          </button>

          {/* Remove key button — clears from state + storage */}
          <button onClick={() => { 
            setKey(""); 
            localStorage.removeItem("openrouter_key"); 
            onSave(""); 
          }} className="danger">
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}


// ================= TopBar Component =================
// Header bar with title and API key status
function TopBar({ onOpenKeyModal, keyPresent }) {
  return (
    <div className="topbar">
      <h1>AI Productivity Dashboard</h1>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        {/* Button opens modal for API key */}
        <button onClick={onOpenKeyModal} className="icon-btn">
          <FaKey /> {keyPresent ? "Key set" : "Set API Key"}
        </button>
      </div>
    </div>
  );
}


// ================= TaskItem Component =================
// Displays a single task with its subtasks + actions
function TaskItem({ task, onBreakdown, onRemove }) {
  return (
    <div className="task-item">
      <div style={{display:"flex", alignItems:"center", gap:8}}>
        {/* Checkbox (not wired to toggle yet) */}
        <input 
          type="checkbox" 
          checked={task.done} 
          onChange={() => { /* optional toggle */ }} 
        />
        <div>
          {/* Task title */}
          <div className="task-title">{task.title}</div>
          {/* If subtasks exist, display as list */}
          {task.subtasks?.length ? (
            <ul className="subtasks">
              {task.subtasks.map((s,i) => <li key={i}>{s}</li>)}
            </ul>
          ) : null}
        </div>
      </div>

      {/* Buttons for AI breakdown + delete task */}
      <div className="task-actions">
        <button onClick={() => onBreakdown(task)}>AI Break down</button>
        <button className="danger" onClick={() => onRemove(task)} aria-label="Remove task">
          <FaTrash/>
        </button>
      </div>
    </div>
  );
}


// ================= Main App Component =================
export default function App() {
  // Modal visibility
  const [showKeyModal, setShowKeyModal] = useState(false);
  // Whether API key is present
  const [keyPresent, setKeyPresent] = useState(Boolean(localStorage.getItem("openrouter_key")));
  // Task list, loaded from localStorage
  const [tasks, setTasks] = useState(() => {
    try { 
      return JSON.parse(localStorage.getItem("tasks") || "[]"); 
    } catch(e){ 
      return []; 
    }
  });
  // State for task input field
  const [taskInput, setTaskInput] = useState("");
  // State for text summarizer input/output
  const [summaryInput, setSummaryInput] = useState("");
  const [summaryOutput, setSummaryOutput] = useState("");
  // Loading spinner state
  const [loading, setLoading] = useState(false);
  // Motivational quote & its saved date
  const [quote, setQuote] = useState(() => localStorage.getItem("daily_quote") || "");
  const [quoteDate, setQuoteDate] = useState(() => localStorage.getItem("daily_quote_date") || "");
  // Ref to scroll bottom (not heavily used here)
  const bottomRef = useRef();

  // Persist tasks to localStorage whenever tasks change
  useEffect(() => {
    localStorage.setItem("tasks", JSON.stringify(tasks));
  }, [tasks]);

  // On first load, check if stored quote is outdated
  useEffect(() => {
    const today = new Date().toISOString().slice(0,10);
    if (quoteDate !== today) {
      setQuote("");
      localStorage.removeItem("daily_quote");
      localStorage.removeItem("daily_quote_date");
    }
  }, []);

  // Handle API key changes from modal
  const saveKeyChange = (k) => {
    setKeyPresent(Boolean(k));
    setShowKeyModal(false);
  };

  // Add new task
  const addTask = () => {
    if (!taskInput.trim()) return;  // ignore empty input
    const t = { id: Date.now(), title: taskInput.trim(), done: false, subtasks: [] };
    setTasks(prev => [t, ...prev]); // prepend to list
    setTaskInput(""); // clear input
  };

  // Remove a task
  const removeTask = (task) => {
    setTasks(prev => prev.filter(t => t.id !== task.id));
  };

  // Ask AI to break down a task into subtasks
  const aiBreakdown = async (task) => {
    setLoading(true);
    // Prompt for OpenRouter API
    const prompt = [
      { role: "system", content: `You are an assistant that converts a single task into a short list of clear actionable subtasks.` },
      { role: "user", content: `Break this task into 6 short actionable subtasks with concise phrasing.\n\nTask: ${task.title}` }
    ];
    const { data, error } = await callOpenRouter({ messages: prompt });

    if (error) {
      alert("Error from API: " + JSON.stringify(error));
      setLoading(false);
      return;
    }

    // Extract AI response text
    const content = data?.choices?.[0]?.message?.content || JSON.stringify(data);
    // Parse into subtasks array
    const parsed = parseSubtasksFromText(content);
    // Update this task with subtasks
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, subtasks: parsed } : t));
    setLoading(false);
  };

  // Summarize input text using AI
  const summarizeText = async () => {
    if (!summaryInput.trim()) return;
    setLoading(true);
    const prompt = [
      { role: "system", content: `You are a concise summarization assistant.` },
      { role: "user", content: `Summarize the following text into 5 concise bullets and a 1-sentence TL;DR.\n\nText:\n${summaryInput}` }
    ];
    const { data, error } = await callOpenRouter({ messages: prompt });
    setLoading(false);

    if (error) {
      setSummaryOutput("Error: " + JSON.stringify(error));
      return;
    }

    // Save AI response to summaryOutput
    const content = data?.choices?.[0]?.message?.content || "No summary.";
    setSummaryOutput(content);
  };

  // Generate a motivational quote (1 per day)
  const generateQuote = async () => {
    const today = new Date().toISOString().slice(0,10);

    // If already generated today, use saved one
    if (localStorage.getItem("daily_quote_date") === today && localStorage.getItem("daily_quote")) {
      setQuote(localStorage.getItem("daily_quote"));
      setQuoteDate(today);
      return;
    }

    setLoading(true);
    const prompt = [
      { role: "system", content: `You are a creativity assistant that writes short (one-line) motivational quotes.` },
      { role: "user", content: `Give a short motivational quote (1 sentence) about focus and steady progress. No hashtags.` }
    ];
    const { data, error } = await callOpenRouter({ messages: prompt });
    setLoading(false);

    if (error) {
      alert("Error generating quote: " + JSON.stringify(error));
      return;
    }

    // Store and display quote
    const content = data?.choices?.[0]?.message?.content?.trim() || "";
    setQuote(content);
    const d = new Date().toISOString().slice(0,10);
    setQuoteDate(d);
    localStorage.setItem("daily_quote", content);
    localStorage.setItem("daily_quote_date", d);
  };

  // On first load, auto-generate quote if missing
  useEffect(() => {
    if (!quote) generateQuote();
  }, []);


  // ================= JSX (UI Layout) =================
  return (
    <div className="app">
      {/* TopBar with title and API key button */}
      <TopBar onOpenKeyModal={() => setShowKeyModal(true)} keyPresent={keyPresent} />

      <div className="container">
        {/* LEFT side (tasks + summarizer) */}
        <div className="left">

          {/* Card: Task Manager */}
          <div className="card">
            <div className="card-header">
              <h3>Daily Tasks</h3>
              <div className="muted">Quickly add tasks and let AI break them down.</div>
            </div>
            <div className="card-body">
              {/* Input row for adding new task */}
              <div className="add-row">
                <input 
                  placeholder="Add a task..." 
                  value={taskInput} 
                  onChange={e=>setTaskInput(e.target.value)} 
                  onKeyDown={(e)=> e.key === 'Enter' && addTask() } 
                />
                <button onClick={addTask}>Add</button>
              </div>

              {/* Task list */}
              <div className="task-list">
                {tasks.length 
                  ? tasks.map(t => (
                      <TaskItem key={t.id} task={t} onBreakdown={aiBreakdown} onRemove={removeTask}/>
                    )) 
                  : <div className="muted">No tasks yet — add one above.</div>}
              </div>
            </div>
          </div>

          {/* Card: Summarizer */}
          <div className="card">
            <div className="card-header">
              <h3>Summarize Text / Email</h3>
            </div>
            <div className="card-body">
              <textarea 
                placeholder="Paste email or text here..." 
                value={summaryInput} 
                onChange={e=>setSummaryInput(e.target.value)} 
              />
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button onClick={summarizeText}>Summarize</button>
                <button onClick={() => { setSummaryInput(""); setSummaryOutput(""); }} className="danger">
                  Clear
                </button>
              </div>
              <div className="result">
                <pre>{summaryOutput}</pre>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT side (Daily Quote) */}
        <div className="right">
          <div className="card">
            <div className="card-header">
              <h3>Daily Motivational Quote</h3>
            </div>
            <div className="card-body center">
              {quote 
                ? <blockquote className="quote">“{quote}”</blockquote> 
                : <div className="muted">Generating...</div>}
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button onClick={generateQuote}>Regenerate</button>
                <button onClick={() => { 
                  setQuote(""); 
                  localStorage.removeItem("daily_quote"); 
                  localStorage.removeItem("daily_quote_date"); 
                }} className="danger">
                  Clear
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* API Key modal (conditionally rendered) */}
      {showKeyModal && <KeyModal onSave={saveKeyChange} />}

      {/* Footer */}
      <footer className="footer">
        <div>Built with DeepSeek R1 0528 via OpenRouter • Single page React demo</div>
      </footer>

      {/* Overlay spinner while waiting for AI */}
      {loading && <div className="loading-overlay">Working…</div>}
    </div>
  );
}
