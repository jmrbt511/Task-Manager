"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { Trash2, CheckCircle, Circle, Plus, LogOut } from "lucide-react";
import { User } from "@supabase/supabase-js";

interface Task {
  id: string;
  title: string;
  is_completed: boolean;
}

export default function TaskApp() {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTask, setNewTask] = useState("");
  const [loading, setLoading] = useState(false);

  // 1. READ tasks (Moved ABOVE useEffect and wrapped in useCallback)
  const fetchTasks = useCallback(async () => {
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && data) setTasks(data);
  }, []);

  // 2. Check active session on load
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) fetchTasks();
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) fetchTasks();
      else setTasks([]);
    });

    return () => subscription.unsubscribe();
  }, [fetchTasks]);

  // Auth Handler
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = isSignUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    if (error) alert(error.message);
    else if (isSignUp) alert("Check your email for the confirmation link!");
    setLoading(false);
  };

  // CREATE task + trigger email
  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim() || !user) return;

    const { data, error } = await supabase
      .from("tasks")
      .insert([{ title: newTask, user_id: user.id }])
      .select()
      .single();

    if (error) {
      alert("Database error: " + error.message);
      return;
    }

    if (data) {
      const updatedTasks = [data, ...tasks];
      setTasks(updatedTasks);
      setNewTask("");

      const pendingTasks = updatedTasks.filter((t) => !t.is_completed);

      // Trigger pending tasks email notification
      const res = await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, pendingTasks }),
      });

      if (!res.ok) {
        const errData = await res.json();
        alert("Email notification failed: " + errData.error);
      }
    }
  };

  // UPDATE task
  const toggleTask = async (task: Task) => {
    const { error } = await supabase
      .from("tasks")
      .update({ is_completed: !task.is_completed })
      .eq("id", task.id);

    if (!error) {
      setTasks(
        tasks.map((t) =>
          t.id === task.id ? { ...t, is_completed: !t.is_completed } : t,
        ),
      );
    }
  };

  // DELETE task
  const deleteTask = async (id: string) => {
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (!error) {
      setTasks(tasks.filter((t) => t.id !== id));
    }
  };

  // Login / Register View
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <form
          onSubmit={handleAuth}
          className="w-full max-w-sm bg-white p-6 rounded-xl shadow-md space-y-4"
        >
          <h1 className="text-2xl font-bold text-center text-gray-800">
            {isSignUp ? "Create Account" : "Welcome Back"}
          </h1>
          <input
            type="email"
            placeholder="Email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-3 border rounded-lg text-black"
          />
          <input
            type="password"
            placeholder="Password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 border rounded-lg text-black"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white p-3 rounded-lg font-medium hover:bg-blue-700"
          >
            {loading ? "Processing..." : isSignUp ? "Sign Up" : "Log In"}
          </button>
          <p className="text-center text-sm text-gray-600">
            {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
            <button
              type="button"
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-blue-600 font-semibold"
            >
              {isSignUp ? "Log In" : "Sign Up"}
            </button>
          </p>
        </form>
      </div>
    );
  }

  // Main Task Dashboard View
  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-8">
      <div className="max-w-xl mx-auto bg-white rounded-xl shadow-md p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Daily Tasks</h1>
          <button
            onClick={() => supabase.auth.signOut()}
            className="flex items-center gap-1 text-sm text-gray-500 hover:text-red-600"
          >
            <LogOut size={16} /> Logout
          </button>
        </div>

        <form onSubmit={addTask} className="flex gap-2 mb-6">
          <input
            type="text"
            placeholder="Add a new task..."
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            className="flex-1 p-3 border rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            className="bg-blue-600 text-white px-4 py-3 rounded-lg hover:bg-blue-700 flex items-center"
          >
            <Plus size={20} />
          </button>
        </form>

        <ul className="space-y-3">
          {tasks.map((task) => (
            <li
              key={task.id}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border"
            >
              <button
                onClick={() => toggleTask(task)}
                className="flex items-center gap-3 text-left flex-1"
              >
                {task.is_completed ? (
                  <CheckCircle className="text-green-500 shrink-0" size={22} />
                ) : (
                  <Circle className="text-gray-400 shrink-0" size={22} />
                )}
                <span
                  className={`text-gray-800 ${task.is_completed ? "line-through text-gray-400" : ""}`}
                >
                  {task.title}
                </span>
              </button>
              <button
                onClick={() => deleteTask(task.id)}
                className="text-gray-400 hover:text-red-500 p-1"
              >
                <Trash2 size={18} />
              </button>
            </li>
          ))}
          {tasks.length === 0 && (
            <p className="text-center text-gray-400 py-4">
              No tasks yet. Add one above!
            </p>
          )}
        </ul>
      </div>
    </div>
  );
}
